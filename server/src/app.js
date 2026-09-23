import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/errors.js';
import adminRoutes from './routes/admin.js';
import assistantRoutes from './routes/assistant.js';
import authRoutes from './routes/auth.js';
import conversationRoutes from './routes/conversations.js';
import orderRoutes from './routes/orders.js';
import productRoutes from './routes/products.js';
import reportRoutes from './routes/reports.js';
import { meRouter, usersRouter } from './routes/users.js';

// What the web app may load when this server hosts it. Images can come from cloud storage (https:)
// and from in-browser previews (blob:); fonts come from Google Fonts.
const contentSecurityPolicy = {
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
    imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
    connectSrc: ["'self'", 'ws:', 'wss:'],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
    // Hosts like Render already redirect to HTTPS; upgrading would break plain-HTTP local runs.
    upgradeInsecureRequests: null
  }
};

export function createApp() {
  const app = express();
  const clientIndex = path.join(config.clientDist, 'index.html');
  const hostClient = !config.isTest && fs.existsSync(clientIndex);

  // Render, Railway and similar hosts sit behind one proxy hop; needed for correct client IPs in rate limits.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Images are loaded cross-origin by the client when it is hosted elsewhere, so allow that.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy }));
  app.use(cors({ origin: config.clientOrigins }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', index: false }));
  app.use('/seed-images', express.static(config.seedImageDir, { maxAge: '30d', immutable: true, index: false }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/me', meRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/products', productRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/conversations', conversationRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/assistant', assistantRoutes);

  if (hostClient) {
    // Hashed build assets never change, so they can be cached for a long time.
    app.use(
      express.static(config.clientDist, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      })
    );
    // Every other page path is handled by the web app's router.
    app.get(/^\/(?!api\/|uploads\/|seed-images\/|socket\.io\/).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(clientIndex);
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
