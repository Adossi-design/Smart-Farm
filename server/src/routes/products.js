import { Router } from 'express';
import { Op } from 'sequelize';
import { z } from 'zod';
import { CATEGORIES, UNITS } from '../constants.js';
import { containsInsensitive } from '../db.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import { imageUpload } from '../middleware/upload.js';
import { OrderItem, Product, User } from '../models/index.js';
import { deleteImage, saveImage } from '../services/storage.js';
import { idSchema, pagination, paginated } from './helpers.js';

const router = Router();

export const SELLER_SUMMARY_FIELDS = ['id', 'name', 'location', 'avatarUrl', 'ratingAvg', 'ratingCount', 'status'];

const productFields = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  description: z.string().trim().max(3000),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: 'Choose a category' }) }),
  price: z.coerce
    .number({ invalid_type_error: 'Price must be a number' })
    .int('Price must be a whole number of CFA')
    .min(1, 'Price must be at least 1 CFA')
    .max(100_000_000),
  unit: z.enum(UNITS, { errorMap: () => ({ message: 'Choose a unit' }) }),
  stock: z.coerce
    .number({ invalid_type_error: 'Stock must be a number' })
    .int('Stock must be a whole number')
    .min(0, 'Stock cannot be negative')
    .max(1_000_000),
  location: z
    .string()
    .trim()
    .max(80)
    .transform((v) => v || null)
};

const createSchema = z.object({
  ...productFields,
  description: productFields.description.optional().default(''),
  location: productFields.location.optional()
});

const updateSchema = z
  .object({
    ...productFields,
    status: z.enum(['active', 'archived']),
    removeImage: z.enum(['true', 'false']).transform((v) => v === 'true')
  })
  .partial();

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORIES).optional().catch(undefined),
  location: z.string().trim().max(80).optional(),
  sellerId: idSchema.optional().catch(undefined),
  minPrice: z.coerce.number().int().min(0).optional().catch(undefined),
  maxPrice: z.coerce.number().int().min(0).optional().catch(undefined),
  inStock: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional()
    .catch(undefined),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'top_rated']).catch('newest')
});

const SORTS = {
  newest: [['createdAt', 'DESC']],
  price_asc: [['price', 'ASC']],
  price_desc: [['price', 'DESC']],
  top_rated: [
    [{ model: User, as: 'seller' }, 'ratingAvg', 'DESC'],
    ['createdAt', 'DESC']
  ]
};

const withSeller = { model: User, as: 'seller', attributes: SELLER_SUMMARY_FIELDS };

const isPubliclyVisible = (product) => product.status === 'active' && product.seller?.status === 'active';

async function findOwnedProduct(req) {
  const product = await Product.findByPk(idSchema.parse(req.params.id));
  if (!product || product.status === 'removed') throw new HttpError(404, 'Listing not found');
  if (product.sellerId !== req.user.id) throw new HttpError(403, 'You can only change your own listings');
  return product;
}

router.get('/', async (req, res) => {
  const filters = listSchema.parse(req.query);
  const { page, pageSize, offset } = pagination(req.query, { pageSize: 12, maxPageSize: 48 });

  const where = { status: 'active' };
  if (filters.q) {
    where[Op.or] = ['name', 'description', 'category'].map((field) => ({ [field]: containsInsensitive(filters.q) }));
  }
  if (filters.category) where.category = filters.category;
  if (filters.location) where.location = containsInsensitive(filters.location);
  if (filters.sellerId) where.sellerId = filters.sellerId;
  if (filters.inStock) where.stock = { [Op.gt]: 0 };
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.price = {};
    if (filters.minPrice !== undefined) where.price[Op.gte] = filters.minPrice;
    if (filters.maxPrice !== undefined) where.price[Op.lte] = filters.maxPrice;
  }

  const { rows, count } = await Product.findAndCountAll({
    where,
    include: [{ ...withSeller, where: { status: 'active' }, required: true }],
    order: [...SORTS[filters.sort], ['id', 'DESC']],
    limit: pageSize,
    offset,
    distinct: true
  });

  res.json(paginated(rows, count, page, pageSize));
});

router.get('/mine', requireAuth, requireRole('seller'), async (req, res) => {
  const products = await Product.findAll({
    where: { sellerId: req.user.id },
    order: [['createdAt', 'DESC']]
  });
  res.json({ items: products });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const product = await Product.findByPk(idSchema.parse(req.params.id), { include: [withSeller] });
  const canSeeHidden = req.user && (req.user.id === product?.sellerId || req.user.role === 'admin');
  if (!product || (!isPubliclyVisible(product) && !canSeeHidden)) {
    throw new HttpError(404, 'Listing not found');
  }
  res.json({ product });
});

router.post('/', requireAuth, requireRole('seller'), writeLimiter, imageUpload, async (req, res) => {
  const data = createSchema.parse(req.body);
  const imageUrl = req.file ? await saveImage(req.file, 'products') : null;
  const product = await Product.create({
    ...data,
    location: data.location ?? req.user.location,
    imageUrl,
    sellerId: req.user.id
  });
  res.status(201).json({ product });
});

router.patch('/:id', requireAuth, requireRole('seller'), writeLimiter, imageUpload, async (req, res) => {
  const product = await findOwnedProduct(req);
  const { removeImage, ...changes } = updateSchema.parse(req.body);

  const previousImage = product.imageUrl;
  if (req.file) {
    changes.imageUrl = await saveImage(req.file, 'products');
  } else if (removeImage) {
    changes.imageUrl = null;
  }

  await product.update(changes);
  if (changes.imageUrl !== undefined && previousImage !== changes.imageUrl) {
    await deleteImage(previousImage);
  }
  res.json({ product });
});

// Listings that appear in past orders are archived instead of deleted so order history stays intact.
router.delete('/:id', requireAuth, requireRole('seller'), async (req, res) => {
  const product = await findOwnedProduct(req);
  const orderCount = await OrderItem.count({ where: { productId: product.id } });

  if (orderCount > 0) {
    await product.update({ status: 'archived' });
    return res.json({ deleted: false, archived: true, product });
  }

  await product.destroy();
  await deleteImage(product.imageUrl);
  res.json({ deleted: true, archived: false });
});

export default router;
