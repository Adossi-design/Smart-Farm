// Loaded before any test module so config.js sees the test environment.
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'toumai-test-uploads');
process.env.GEMINI_API_KEY = '';
process.env.GEMINI_MODEL = 'gemini-test-main';
process.env.GEMINI_FALLBACK_MODELS = 'gemini-test-backup';
process.env.SUPABASE_URL = '';
