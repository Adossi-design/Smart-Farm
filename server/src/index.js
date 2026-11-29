import http from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { sequelize } from './db.js';
import { migrate } from './migrate.js';
import { seedDemoData } from './seed/demo.js';
import { attachRealtime } from './services/realtime.js';

const applied = await migrate();
if (applied.length) console.log(`Applied migrations: ${applied.join(', ')}`);

// Optional demo data for test deployments. Only adds what is missing, so testers' changes are kept.
if (config.demoData.enabled) {
  if (config.demoData.password.length < 12) {
    console.warn('SEED_DEMO_DATA is on, but SEED_PASSWORD is missing or shorter than 12 characters; skipping demo data.');
  } else {
    const summary = await seedDemoData({ password: config.demoData.password });
    console.log(`Demo data ready: ${summary.listings} listings${summary.addedHistory ? ', history added' : ''}.`);
  }
}

const server = http.createServer(createApp());
attachRealtime(server);

server.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port} (${config.env}, ${sequelize.getDialect()})`);
  if (!config.gemini.apiKey) console.log('GEMINI_API_KEY is not set; the assistant will use catalog search only.');
});

const shutdown = () => {
  server.close(() => sequelize.close().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
