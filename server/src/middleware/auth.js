import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/index.js';
import { HttpError } from './errors.js';

export const signToken = (user) => jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

// Resolves a token to an active user, or throws an HttpError explaining why not.
export async function userFromToken(token) {
  if (!token) throw new HttpError(401, 'Please sign in to continue');

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }

  const user = await User.findByPk(payload.sub);
  if (!user) throw new HttpError(401, 'Your session has expired. Please sign in again.');
  if (user.status === 'suspended') throw new HttpError(403, 'This account has been suspended');
  return user;
}

const bearerToken = (req) => {
  const header = req.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
};

export async function requireAuth(req, _res, next) {
  req.user = await userFromToken(bearerToken(req));
  next();
}

// Attaches req.user when a valid token is present, but never rejects the request.
export async function optionalAuth(req, _res, next) {
  const token = bearerToken(req);
  if (token) {
    try {
      req.user = await userFromToken(token);
    } catch {
      req.user = null;
    }
  }
  next();
}

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, 'You do not have permission to do that');
    }
    next();
  };
