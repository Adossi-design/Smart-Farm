import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const env = process.env;
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const nodeEnv = env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const jwtSecret = env.JWT_SECRET || (isTest ? 'test-secret-that-is-long-enough-for-tests' : '');
if (!jwtSecret) {
  throw new Error('JWT_SECRET is not set. Copy server/.env.example to server/.env and fill it in.');
}
if (isProd && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.');
}

const databaseUrl = env.DATABASE_URL || null;
if (isProd && !databaseUrl) {
  throw new Error('DATABASE_URL (Postgres) is required in production.');
}

const resolveFromServer = (p) => (path.isAbsolute(p) ? p : path.join(serverRoot, p));

export const config = {
  env: nodeEnv,
  isProd,
  isTest,
  port: Number(env.PORT) || 5000,
  jwtSecret,
  jwtExpiresIn: '7d',
  databaseUrl,
  databaseSsl: env.DATABASE_SSL === 'true',
  sqlitePath: isTest ? ':memory:' : resolveFromServer(env.SQLITE_PATH || 'data/dev.sqlite'),
  // Origins allowed to call the API from a browser. RENDER_EXTERNAL_URL is set automatically on Render.
  clientOrigins: [...(env.CLIENT_URL || 'http://localhost:5173').split(','), env.RENDER_EXTERNAL_URL || '']
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  uploadDir: resolveFromServer(env.UPLOAD_DIR || 'uploads'),
  maxUploadBytes: 5 * 1024 * 1024,
  // Demo product photos that ship with the code, served at /seed-images.
  seedImageDir: path.join(serverRoot, 'seed-data', 'images'),
  // The built web app; when present, the server hosts it too (one service for site + API).
  clientDist: resolveFromServer(env.CLIENT_DIST || '../client/dist'),
  demoData: {
    enabled: env.SEED_DEMO_DATA === 'true',
    password: env.SEED_PASSWORD || ''
  },
  supabase: {
    url: (env.SUPABASE_URL || '').replace(/\/+$/, ''),
    serviceKey: env.SUPABASE_SERVICE_ROLE_KEY || '',
    bucket: env.SUPABASE_STORAGE_BUCKET || 'uploads'
  },
  gemini: {
    apiKey: env.GEMINI_API_KEY || '',
    // Tried in order: the main model, then fallbacks for when it is overloaded, out of quota or retired.
    models: [
      ...new Set(
        [env.GEMINI_MODEL || 'gemini-3.6-flash', ...(env.GEMINI_FALLBACK_MODELS ?? 'gemini-3.5-flash,gemini-3.5-flash-lite').split(',')]
          .map((model) => model.trim())
          .filter(Boolean)
      )
    ]
  }
};
