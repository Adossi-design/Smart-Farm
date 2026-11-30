import { Router } from 'express';
import { z } from 'zod';
import { REPORT_REASONS, REPORT_TARGETS } from '../constants.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import { Product, Report, User } from '../models/index.js';
import { idSchema } from './helpers.js';

const router = Router();

const reportSchema = z.object({
  targetType: z.enum(REPORT_TARGETS),
  targetId: idSchema,
  reason: z.enum(REPORT_REASONS, { errorMap: () => ({ message: 'Choose a reason' }) }),
  details: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => v || null)
});

router.post('/', requireAuth, writeLimiter, async (req, res) => {
  const input = reportSchema.parse(req.body);

  const target =
    input.targetType === 'user' ? await User.findByPk(input.targetId) : await Product.findByPk(input.targetId);
  if (!target) throw new HttpError(404, 'The item you are reporting no longer exists');

  const ownerId = input.targetType === 'user' ? target.id : target.sellerId;
  if (ownerId === req.user.id) throw new HttpError(400, 'You cannot report yourself');

  const duplicate = await Report.findOne({
    where: { reporterId: req.user.id, targetType: input.targetType, targetId: input.targetId, status: 'open' }
  });
  if (duplicate) throw new HttpError(409, 'You have already submitted a report about this. An administrator will review it.');

  const report = await Report.create({ ...input, reporterId: req.user.id });
  res.status(201).json({ report });
});

export default router;
