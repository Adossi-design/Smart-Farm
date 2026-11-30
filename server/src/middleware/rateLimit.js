import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

const limiter = (windowMinutes, limit, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { message }
  });

export const authLimiter = limiter(15, 20, 'Too many sign-in attempts. Please wait a few minutes and try again.');
export const assistantLimiter = limiter(1, 12, 'The assistant is busy. Please wait a moment before asking another question.');
export const writeLimiter = limiter(1, 60, 'Too many requests. Please wait a moment and try again.');
