require('dotenv').config({ path: require('path').resolve(__dirname, '..', '..', '.env') });
const required = ['JWT_SECRET'];
for (const k of required) if (!process.env[k]) throw new Error(`Missing env var ${k}`);
module.exports = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/workflow_hub',
  useMemoryDb: process.env.USE_MEMORY_DB === 'true',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // On Render, RENDER_EXTERNAL_URL is the app's public URL.
  clientOrigins: (process.env.CLIENT_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').split(',').map((s) => s.trim()),
  storageDriver: process.env.STORAGE_DRIVER || (process.env.NODE_ENV === 'production' ? 'gridfs' : 'local'),
  // True when running as a Vercel serverless function (no long-lived process, no websockets).
  serverless: !!process.env.VERCEL,
  cronSecret: process.env.CRON_SECRET,
  seedOnStart: process.env.SEED_ON_START === 'true',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || (process.env.VERCEL ? 4 : 15),
};
