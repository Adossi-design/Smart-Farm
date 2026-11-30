import { Router } from 'express';
import { fn, col, Op } from 'sequelize';
import { z } from 'zod';
import { ORDER_STATUSES, ORDER_TRANSITIONS } from '../constants.js';
import { isPostgres, sequelize } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import { Order, OrderItem, Product, Review, User } from '../models/index.js';
import { emitToUsers } from '../services/realtime.js';
import { idSchema, pagination, paginated } from './helpers.js';

const router = Router();
router.use(requireAuth);

const placeOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: idSchema,
        quantity: z.coerce.number().int('Quantity must be a whole number').min(1).max(100_000)
      })
    )
    .min(1, 'Your cart is empty')
    .max(50),
  deliveryAddress: z.string().trim().min(5, 'Enter a delivery address').max(300),
  contactPhone: z.string().trim().min(6, 'Enter a telephone number at which the seller can reach you').max(30),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || null)
});

const statusSchema = z.object({ status: z.enum(ORDER_STATUSES) });

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Choose a rating from 1 to 5').max(5),
  comment: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => v || null)
});

const listSchema = z.object({
  as: z.enum(['buyer', 'seller']).catch('buyer'),
  status: z.enum(ORDER_STATUSES).optional().catch(undefined),
  // Orders between me and this user, in either direction (used next to a conversation).
  with: idSchema.optional().catch(undefined)
});

// Column that records when an order entered each status.
const STATUS_TIMESTAMP = { confirmed: 'confirmedAt', ready: 'readyAt', delivered: 'deliveredAt', cancelled: 'cancelledAt' };

const orderIncludes = [
  {
    model: OrderItem,
    as: 'items',
    include: [{ model: Product, as: 'product', attributes: ['id', 'imageUrl', 'category', 'status'] }]
  },
  { model: User, as: 'buyer', attributes: ['id', 'name', 'avatarUrl'] },
  { model: User, as: 'seller', attributes: ['id', 'name', 'avatarUrl', 'phone', 'location'] },
  { model: Review, as: 'review' }
];

const loadOrder = (id, options = {}) => Order.findByPk(id, { include: orderIncludes, ...options });

const partyRole = (order, user) => {
  if (order.buyerId === user.id) return 'buyer';
  if (order.sellerId === user.id) return 'seller';
  return null;
};

const notifyOrderChange = (order, event) => {
  emitToUsers([order.buyerId, order.sellerId], event, {
    orderId: order.id,
    status: order.status,
    buyerId: order.buyerId,
    sellerId: order.sellerId
  });
};

// Places one order per seller. Prices and names come from the database, never the client.
router.post('/', writeLimiter, async (req, res) => {
  if (req.user.role === 'admin') throw new HttpError(403, 'Admin accounts cannot place orders');
  const input = placeOrderSchema.parse(req.body);

  const quantities = new Map();
  for (const { productId, quantity } of input.items) {
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
  }

  const orderIds = await sequelize.transaction(async (transaction) => {
    const products = await Product.findAll({
      where: { id: [...quantities.keys()] },
      include: [{ model: User, as: 'seller', attributes: ['id', 'status'] }],
      transaction
    });
    const byId = new Map(products.map((p) => [p.id, p]));

    const groups = new Map();
    for (const [productId, quantity] of quantities) {
      const product = byId.get(productId);
      if (!product || product.status !== 'active' || product.seller?.status !== 'active') {
        throw new HttpError(409, `One of the items in your cart is no longer available`, { productId });
      }
      if (product.sellerId === req.user.id) {
        throw new HttpError(400, `You cannot order your own listing "${product.name}"`, { productId });
      }
      if (!groups.has(product.sellerId)) groups.set(product.sellerId, []);
      groups.get(product.sellerId).push({ product, quantity });
    }

    const ids = [];
    for (const [sellerId, lines] of groups) {
      for (const { product, quantity } of lines) {
        // Conditional decrement: fails if another order took the stock first.
        const [affected] = await Product.update(
          { stock: sequelize.literal(`${isPostgres ? '"stock"' : 'stock'} - ${quantity}`) },
          { where: { id: product.id, status: 'active', stock: { [Op.gte]: quantity } }, transaction }
        );
        if (affected === 0) {
          throw new HttpError(
            409,
            `Only ${product.stock} ${product.unit} of "${product.name}" left in stock`,
            { productId: product.id, available: product.stock }
          );
        }
      }

      const items = lines.map(({ product, quantity }) => ({
        productId: product.id,
        productName: product.name,
        unitPrice: product.price,
        unit: product.unit,
        quantity,
        lineTotal: product.price * quantity
      }));

      const order = await Order.create(
        {
          buyerId: req.user.id,
          sellerId,
          status: 'pending',
          total: items.reduce((sum, item) => sum + item.lineTotal, 0),
          paymentMethod: 'cash_on_delivery',
          deliveryAddress: input.deliveryAddress,
          contactPhone: input.contactPhone,
          note: input.note
        },
        { transaction }
      );
      await OrderItem.bulkCreate(
        items.map((item) => ({ ...item, orderId: order.id })),
        { transaction }
      );
      ids.push(order.id);
    }
    return ids;
  });

  const orders = await Order.findAll({ where: { id: orderIds }, include: orderIncludes, order: [['id', 'ASC']] });
  for (const order of orders) notifyOrderChange(order, 'order:new');
  res.status(201).json({ orders });
});

router.get('/', async (req, res) => {
  const { as, status, with: counterpartId } = listSchema.parse(req.query);
  if (as === 'seller' && req.user.role !== 'seller' && !counterpartId) {
    throw new HttpError(403, 'Only sellers have incoming orders');
  }
  const { page, pageSize, offset } = pagination(req.query, { pageSize: 20 });

  const where = counterpartId
    ? {
        [Op.or]: [
          { buyerId: req.user.id, sellerId: counterpartId },
          { sellerId: req.user.id, buyerId: counterpartId }
        ]
      }
    : { [as === 'seller' ? 'sellerId' : 'buyerId']: req.user.id };
  if (status) where.status = status;

  const { rows, count } = await Order.findAndCountAll({
    where,
    include: orderIncludes,
    order: [['createdAt', 'DESC']],
    limit: pageSize,
    offset,
    distinct: true
  });
  res.json(paginated(rows, count, page, pageSize));
});

router.get('/:id', async (req, res) => {
  const order = await loadOrder(idSchema.parse(req.params.id));
  if (!order || (!partyRole(order, req.user) && req.user.role !== 'admin')) {
    throw new HttpError(404, 'Order not found');
  }
  res.json({ order });
});

router.patch('/:id/status', writeLimiter, async (req, res) => {
  const { status } = statusSchema.parse(req.body);
  const orderId = idSchema.parse(req.params.id);

  const order = await sequelize.transaction(async (transaction) => {
    // Lock only the order row: Postgres rejects FOR UPDATE on the nullable side of a join.
    const current = await Order.findByPk(orderId, {
      transaction,
      lock: isPostgres ? transaction.LOCK.UPDATE : undefined
    });
    const role = current && partyRole(current, req.user);
    if (!role) throw new HttpError(404, 'Order not found');

    const allowed = ORDER_TRANSITIONS[role][current.status] || [];
    if (!allowed.includes(status)) {
      throw new HttpError(409, `As the ${role}, you cannot change a ${current.status} order to ${status}`);
    }

    if (status === 'cancelled') {
      const items = await OrderItem.findAll({ where: { orderId: current.id }, transaction });
      for (const item of items) {
        await Product.increment('stock', { by: item.quantity, where: { id: item.productId }, transaction });
      }
      current.cancelledBy = role;
    }
    current.status = status;
    current[STATUS_TIMESTAMP[status]] = new Date();
    await current.save({ transaction });
    return current;
  });

  notifyOrderChange(order, 'order:updated');
  res.json({ order: await loadOrder(order.id) });
});

router.post('/:id/review', requireRole('buyer', 'seller'), writeLimiter, async (req, res) => {
  const { rating, comment } = reviewSchema.parse(req.body);
  const order = await Order.findByPk(idSchema.parse(req.params.id));

  if (!order || order.buyerId !== req.user.id) throw new HttpError(404, 'Order not found');
  if (order.status !== 'delivered') throw new HttpError(409, 'You can review an order once it has been delivered');
  if (await Review.findOne({ where: { orderId: order.id } })) {
    throw new HttpError(409, 'You have already reviewed this order');
  }

  const review = await sequelize.transaction(async (transaction) => {
    const created = await Review.create(
      { orderId: order.id, buyerId: req.user.id, sellerId: order.sellerId, rating, comment },
      { transaction }
    );
    const stats = await Review.findOne({
      where: { sellerId: order.sellerId },
      attributes: [
        [fn('AVG', col('rating')), 'avg'],
        [fn('COUNT', col('id')), 'count']
      ],
      raw: true,
      transaction
    });
    await User.update(
      { ratingAvg: Math.round(Number(stats.avg) * 10) / 10, ratingCount: Number(stats.count) },
      { where: { id: order.sellerId }, transaction }
    );
    return created;
  });

  res.status(201).json({ review });
});

export default router;
