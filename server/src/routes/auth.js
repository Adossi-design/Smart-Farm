import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { SELF_SERVICE_ROLES } from '../constants.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { User } from '../models/index.js';

const router = Router();

export const BCRYPT_ROUNDS = 12;

// Compared against when the email is unknown so both failure paths take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(160);
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  // Admin accounts can only be created with the create-admin script.
  role: z.enum(SELF_SERVICE_ROLES).default('buyer'),
  phone: optionalText(30),
  location: optionalText(80)
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password').max(128)
});

router.post('/register', authLimiter, async (req, res) => {
  const data = registerSchema.parse(req.body);

  if (await User.findOne({ where: { email: data.email } })) {
    throw new HttpError(409, 'An account with this email already exists');
  }

  const user = await User.create({
    name: data.name,
    email: data.email,
    passwordHash: await bcrypt.hash(data.password, BCRYPT_ROUNDS),
    role: data.role,
    phone: data.phone,
    location: data.location
  });

  res.status(201).json({ token: signToken(user), user });
});

router.post('/login', authLimiter, async (req, res) => {
  const { email: address, password } = loginSchema.parse(req.body);
  const user = await User.findOne({ where: { email: address } });
  const matches = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);

  if (!user || !matches) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  if (user.status === 'suspended') {
    throw new HttpError(403, 'This account has been suspended');
  }

  res.json({ token: signToken(user), user });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
