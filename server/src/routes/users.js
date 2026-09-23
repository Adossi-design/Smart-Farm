import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { col, fn, literal, Op } from 'sequelize';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { imageUpload } from '../middleware/upload.js';
import { Order, Product, PUBLIC_USER_FIELDS, Review, User } from '../models/index.js';
import { deleteImage, saveImage } from '../services/storage.js';
import { BCRYPT_ROUNDS } from './auth.js';
import { idSchema, pagination, paginated } from './helpers.js';

// Mounted at /api/me — the signed-in user's own account.
export const meRouter = Router();
meRouter.use(requireAuth);

const nullableText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const profileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    phone: nullableText(30),
    location: nullableText(80),
    bio: nullableText(500)
  })
  .partial();

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128)
});

meRouter.get('/', (req, res) => {
  res.json({ user: req.user });
});

meRouter.patch('/', async (req, res) => {
  const changes = profileSchema.parse(req.body);
  await req.user.update(changes);
  res.json({ user: req.user });
});

meRouter.put('/avatar', imageUpload, async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose an image to upload');
  const previous = req.user.avatarUrl;
  req.user.avatarUrl = await saveImage(req.file, 'avatars');
  await req.user.save();
  await deleteImage(previous);
  res.json({ user: req.user });
});

meRouter.put('/password', async (req, res) => {
  const { currentPassword, newPassword } = passwordSchema.parse(req.body);
  if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) {
    throw new HttpError(400, 'Current password is incorrect');
  }
  req.user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await req.user.save();
  res.json({ message: 'Password updated' });
});

meRouter.get('/seller-stats', requireRole('seller'), async (req, res) => {
  const sellerId = req.user.id;
  const [activeListings, lowStockListings, pendingOrders, openOrders, deliveredRevenue] = await Promise.all([
    Product.count({ where: { sellerId, status: 'active' } }),
    Product.count({ where: { sellerId, status: 'active', stock: { [Op.lte]: 5 } } }),
    Order.count({ where: { sellerId, status: 'pending' } }),
    Order.count({ where: { sellerId, status: ['confirmed', 'ready'] } }),
    Order.sum('total', { where: { sellerId, status: 'delivered' } })
  ]);

  res.json({
    activeListings,
    lowStockListings,
    pendingOrders,
    openOrders,
    deliveredRevenue: deliveredRevenue || 0,
    ratingAvg: req.user.ratingAvg,
    ratingCount: req.user.ratingCount,
    series: await deliveredSeries(sellerId, 30)
  });
});

const dayKey = (date) => new Date(date).toISOString().slice(0, 10);

/** Delivered revenue and order count per UTC day for the last `days` days, oldest first. */
async function deliveredSeries(sellerId, days) {
  const today = new Date();
  const since = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (days - 1)));
  const series = Array.from({ length: days }, (_, i) => ({
    date: dayKey(since.getTime() + i * 86_400_000),
    revenue: 0,
    orders: 0
  }));
  const byDay = new Map(series.map((point) => [point.date, point]));

  const delivered = await Order.findAll({
    where: {
      sellerId,
      status: 'delivered',
      // Orders delivered before timestamps were recorded fall back to their last update.
      [Op.or]: [{ deliveredAt: { [Op.gte]: since } }, { deliveredAt: null, updatedAt: { [Op.gte]: since } }]
    },
    attributes: ['total', 'deliveredAt', 'updatedAt']
  });
  for (const order of delivered) {
    const point = byDay.get(dayKey(order.deliveredAt || order.updatedAt));
    if (point) {
      point.revenue += order.total;
      point.orders += 1;
    }
  }
  return series;
}

// Mounted at /api/users — public profiles.
export const usersRouter = Router();

const sellersQuery = z.object({
  sort: z.enum(['rating', 'newest']).catch('rating'),
  limit: z.coerce.number().int().min(1).max(24).catch(8)
});

// Active sellers that have at least one live listing, with a few listing photos for previews.
usersRouter.get('/', async (req, res) => {
  const { sort, limit } = sellersQuery.parse(req.query);
  const sellers = await User.findAll({
    where: {
      role: 'seller',
      status: 'active',
      [Op.and]: literal(`EXISTS (SELECT 1 FROM products AS p WHERE p."sellerId" = "User"."id" AND p.status = 'active')`)
    },
    attributes: PUBLIC_USER_FIELDS,
    order:
      sort === 'rating'
        ? [
            ['ratingAvg', 'DESC'],
            ['ratingCount', 'DESC'],
            ['id', 'ASC']
          ]
        : [['createdAt', 'DESC']],
    limit
  });

  const listings = sellers.length
    ? await Product.findAll({
        where: { sellerId: sellers.map((s) => s.id), status: 'active' },
        attributes: ['sellerId', 'imageUrl'],
        order: [['createdAt', 'DESC']]
      })
    : [];

  res.json({
    items: sellers.map((seller) => {
      const own = listings.filter((p) => p.sellerId === seller.id);
      return {
        ...seller.toJSON(),
        activeListings: own.length,
        previews: own
          .map((p) => p.imageUrl)
          .filter(Boolean)
          .slice(0, 3)
      };
    })
  });
});

const findPublicUser = async (rawId) => {
  const user = await User.findOne({
    where: { id: idSchema.parse(rawId), status: 'active', role: { [Op.ne]: 'admin' } },
    attributes: PUBLIC_USER_FIELDS
  });
  if (!user) throw new HttpError(404, 'User not found');
  return user;
};

usersRouter.get('/:id', async (req, res) => {
  const user = await findPublicUser(req.params.id);
  const [activeListings, deliveredOrders] = await Promise.all([
    Product.count({ where: { sellerId: user.id, status: 'active' } }),
    Order.count({ where: { sellerId: user.id, status: 'delivered' } })
  ]);
  res.json({ user: { ...user.toJSON(), activeListings, deliveredOrders } });
});

usersRouter.get('/:id/reviews', async (req, res) => {
  const user = await findPublicUser(req.params.id);
  const { page, pageSize, offset } = pagination(req.query, { pageSize: 10 });
  const [{ rows, count }, byRating] = await Promise.all([
    Review.findAndCountAll({
      where: { sellerId: user.id },
      include: [{ model: User, as: 'buyer', attributes: ['id', 'name', 'avatarUrl'] }],
      order: [['createdAt', 'DESC']],
      limit: pageSize,
      offset
    }),
    Review.findAll({
      where: { sellerId: user.id },
      attributes: ['rating', [fn('COUNT', col('id')), 'count']],
      group: ['rating'],
      raw: true
    })
  ]);

  // How many reviews gave each star rating, for the rating breakdown bars.
  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of byRating) breakdown[row.rating] = Number(row.count);

  res.json({ ...paginated(rows, count, page, pageSize), breakdown });
});
