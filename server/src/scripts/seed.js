// npm run seed: adds or refreshes the demo data in src/seed/demo.js; accounts people create are never touched.
// The demo password is SEED_PASSWORD, or "demo-password" outside production.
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
