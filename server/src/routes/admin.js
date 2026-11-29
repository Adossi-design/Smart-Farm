import { Router } from 'express';
import { fn, col, Op } from 'sequelize';
import { z } from 'zod';
import { ORDER_STATUSES, PRODUCT_STATUSES, REPORT_STATUSES, ROLES, USER_STATUSES } from '../constants.js';
import { containsInsensitive } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { Order, OrderItem, Product, Report, User } from '../models/index.js';
import { idSchema, pagination, paginated } from './helpers.js';
import { SELLER_SUMMARY_FIELDS } from './products.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const optionalEnum = (values) => z.enum(values).optional().catch(undefined);
const searchText = z.string().trim().max(100).optional();

const countBy = async (model, column, where = {}) => {
  const rows = await model.findAll({
    where,
    attributes: [column, [fn('COUNT', col('id')), 'count']],
    group: [column],
    raw: true
  });
  return Object.fromEntries(rows.map((row) => [row[column], Number(row.count)]));
};

router.get('/stats', async (_req, res) => {
  const [usersByRole, usersByStatus, productsByStatus, ordersByStatus, reportsByStatus, deliveredValue] =
    await Promise.all([
      countBy(User, 'role'),
      countBy(User, 'status'),
      countBy(Product, 'status'),
      countBy(Order, 'status'),
      countBy(Report, 'status'),
      Order.sum('total', { where: { status: 'delivered' } })
    ]);

  res.json({ usersByRole, usersByStatus, productsByStatus, ordersByStatus, reportsByStatus, deliveredValue: deliveredValue || 0 });
});

router.get('/users', async (req, res) => {
  const filters = z
    .object({ q: searchText, role: optionalEnum(ROLES), status: optionalEnum(USER_STATUSES) })
    .parse(req.query);
  const { page, pageSize, offset } = pagination(req.query);

  const where = {};
  if (filters.q) where[Op.or] = [{ name: containsInsensitive(filters.q) }, { email: containsInsensitive(filters.q) }];
  if (filters.role) where.role = filters.role;
  if (filters.status) where.status = filters.status;

  const { rows, count } = await User.findAndCountAll({ where, order: [['createdAt', 'DESC']], limit: pageSize, offset });
  res.json(paginated(rows, count, page, pageSize));
});

router.patch('/users/:id', async (req, res) => {
  const { status } = z.object({ status: z.enum(USER_STATUSES) }).parse(req.body);
  const user = await User.findByPk(idSchema.parse(req.params.id));
  if (!user) throw new HttpError(404, 'User not found');
  if (user.role === 'admin') throw new HttpError(400, 'Admin accounts cannot be suspended here');

  await user.update({ status });
  res.json({ user });
});

router.get('/products', async (req, res) => {
  const filters = z.object({ q: searchText, status: optionalEnum(PRODUCT_STATUSES) }).parse(req.query);
  const { page, pageSize, offset } = pagination(req.query);

  const where = {};
  if (filters.q) where.name = containsInsensitive(filters.q);
  if (filters.status) where.status = filters.status;

  const { rows, count } = await Product.findAndCountAll({
    where,
    include: [{ model: User, as: 'seller', attributes: SELLER_SUMMARY_FIELDS }],
    order: [['createdAt', 'DESC']],
    limit: pageSize,
    offset
  });
  res.json(paginated(rows, count, page, pageSize));
});

// Admins take listings down ("removed") or restore them; sellers cannot undo a removal.
router.patch('/products/:id', async (req, res) => {
  const { status } = z.object({ status: z.enum(['active', 'removed']) }).parse(req.body);
  const product = await Product.findByPk(idSchema.parse(req.params.id));
  if (!product) throw new HttpError(404, 'Listing not found');

  await product.update({ status });
  res.json({ product });
});

router.get('/orders', async (req, res) => {
  const { status } = z.object({ status: optionalEnum(ORDER_STATUSES) }).parse(req.query);
  const { page, pageSize, offset } = pagination(req.query);

  const { rows, count } = await Order.findAndCountAll({
    where: status ? { status } : {},
    include: [
      { model: OrderItem, as: 'items' },
      { model: User, as: 'buyer', attributes: ['id', 'name', 'email'] },
      { model: User, as: 'seller', attributes: ['id', 'name', 'email'] }
    ],
    order: [['createdAt', 'DESC']],
    limit: pageSize,
    offset,
    distinct: true
  });
  res.json(paginated(rows, count, page, pageSize));
});

router.get('/reports', async (req, res) => {
  const { status } = z.object({ status: optionalEnum(REPORT_STATUSES) }).parse(req.query);
  const { page, pageSize, offset } = pagination(req.query);

  const { rows, count } = await Report.findAndCountAll({
    where: status ? { status } : {},
    include: [{ model: User, as: 'reporter', attributes: ['id', 'name', 'email'] }],
    order: [['createdAt', 'DESC']],
    limit: pageSize,
    offset
  });

  // Attach a short summary of what each report is about.
  const userIds = rows.filter((r) => r.targetType === 'user').map((r) => r.targetId);
  const productIds = rows.filter((r) => r.targetType === 'product').map((r) => r.targetId);
  const [users, products] = await Promise.all([
    userIds.length ? User.findAll({ where: { id: userIds }, attributes: ['id', 'name', 'status'] }) : [],
    productIds.length
      ? Product.findAll({ where: { id: productIds }, attributes: ['id', 'name', 'status', 'sellerId'] })
      : []
  ]);
  const targets = {
    user: new Map(users.map((u) => [u.id, u])),
    product: new Map(products.map((p) => [p.id, p]))
  };

  const items = rows.map((report) => ({ ...report.toJSON(), target: targets[report.targetType].get(report.targetId) || null }));
  res.json(paginated(items, count, page, pageSize));
});

router.patch('/reports/:id', async (req, res) => {
  const input = z
    .object({
      status: z.enum(REPORT_STATUSES),
      adminNote: z
        .string()
        .trim()
        .max(1000)
        .optional()
        .transform((v) => v || null)
    })
    .parse(req.body);

  const report = await Report.findByPk(idSchema.parse(req.params.id));
  if (!report) throw new HttpError(404, 'Report not found');

  await report.update({
    status: input.status,
    adminNote: input.adminNote ?? report.adminNote,
    resolvedById: input.status === 'open' ? null : req.user.id
  });
  res.json({ report });
});

export default router;
