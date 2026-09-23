import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { signToken } from '../src/middleware/auth.js';
import { migrate } from '../src/migrate.js';
import { User } from '../src/models/index.js';

await migrate();

export const app = createApp();
export const api = () => request(app);

let counter = 0;

/** Creates a user directly in the database and returns it with a ready-to-use auth header. */
export async function makeUser(overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: `User ${counter}`,
    // The pid keeps emails unique when several test files share one Postgres database.
    email: `user${counter}-${process.pid}@test.local`,
    passwordHash: await bcrypt.hash('password123', 4),
    role: 'buyer',
    ...overrides
  });
  return { user, auth: { Authorization: `Bearer ${signToken(user)}` } };
}

export async function makeListing(seller, overrides = {}) {
  const res = await api()
    .post('/api/products')
    .set(seller.auth)
    .send({ name: 'Tomatoes', category: 'vegetables', price: 500, unit: 'kg', stock: 10, ...overrides });
  if (res.status !== 201) throw new Error(`Listing creation failed: ${JSON.stringify(res.body)}`);
  return res.body.product;
}

// A valid 1×1 PNG, for upload tests.
export const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

export const orderBody = (items) => ({
  items,
  deliveryAddress: 'Avenue Charles de Gaulle, N’Djamena',
  contactPhone: '+235 60 00 00 00'
});
