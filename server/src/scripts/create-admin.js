// Creates an admin account, or promotes an existing account to admin.
// Usage: ADMIN_PASSWORD=... npm run create-admin -w server -- admin@example.com "Admin Name"
import bcrypt from 'bcryptjs';
import { sequelize } from '../db.js';
import { migrate } from '../migrate.js';
import { User } from '../models/index.js';
import { BCRYPT_ROUNDS } from '../routes/auth.js';

const [email, name = 'Administrator'] = process.argv.slice(2);
const password = process.env.ADMIN_PASSWORD;

if (!email) {
  console.error('Usage: ADMIN_PASSWORD=<password> npm run create-admin -w server -- <email> [name]');
  process.exit(1);
}

await migrate();
const normalizedEmail = email.trim().toLowerCase();
const existing = await User.findOne({ where: { email: normalizedEmail } });

if (existing) {
  await existing.update({ role: 'admin', status: 'active' });
  console.log(`${normalizedEmail} is now an admin.`);
} else {
  if (!password || password.length < 12) {
    console.error('Set ADMIN_PASSWORD (at least 12 characters) to create a new admin account.');
    process.exit(1);
  }
  await User.create({
    name,
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    role: 'admin'
  });
  console.log(`Created admin ${normalizedEmail}.`);
}

await sequelize.close();
