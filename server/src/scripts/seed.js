// Fills the database with demo sellers, listings, order history, reviews and chats (see src/seed/demo.js).
// Safe to re-run: demo accounts and listings are refreshed in place, and history is only added once.
// Accounts you create yourself are never touched.
// Usage: npm run seed
//   Locally the demo password is "demo-password" unless SEED_PASSWORD is set.
//   Against a production database, SEED_PASSWORD (12+ characters) is required.
import { config } from '../config.js';
import { sequelize } from '../db.js';
import { migrate } from '../migrate.js';
import { DEMO_EMAILS, seedDemoData } from '../seed/demo.js';

const password = process.env.SEED_PASSWORD || (config.isProd ? '' : 'demo-password');
if (config.isProd && password.length < 12) {
  console.error('To seed a production database, set SEED_PASSWORD to at least 12 characters.');
  process.exit(1);
}

await migrate();
const summary = await seedDemoData({ password, refresh: true });
console.log(`Seeded ${summary.accounts} demo accounts and ${summary.listings} listings (${summary.newListings} new).`);
console.log(summary.addedHistory ? 'Added order history, reviews and sample chats.' : 'Order history already present; left as is.');
console.log(`Sign in with: ${DEMO_EMAILS.join(', ')}`);
console.log(`Password: ${process.env.SEED_PASSWORD ? '(your SEED_PASSWORD)' : password} (only for accounts created by this run)`);
await sequelize.close();
