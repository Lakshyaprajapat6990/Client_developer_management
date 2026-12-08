const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const { requireAuth } = require('./middleware/auth');
const errorHandler = require('./middleware/error');
const app = express();
app.set('trust proxy', 1);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'same-site' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      frameSrc: ["'self'", 'blob:'],
      connectSrc: ["'self'", 'ws:', 'wss:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
}));
app.use(cors({ origin: env.clientOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
if (env.nodeEnv !== 'test') app.use(morgan('dev'));
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false }));
app.get('/api/health', (_req, res) => res.json({ ok: true }));
// Called by Vercel Cron (it sends "Authorization: Bearer <CRON_SECRET>").
app.get('/api/cron/reminders', async (req, res, next) => {
  if (!env.cronSecret || req.headers.authorization !== `Bearer ${env.cronSecret}`) return res.status(401).json({ message: 'Unauthorized' });
  try { await require('./jobs/reminders').runReminders(); res.json({ ok: true }); } catch (e) { next(e); }
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', requireAuth, require('./routes/users'));
app.use('/api/projects', requireAuth, require('./routes/projects'));
app.use('/api/tickets', requireAuth, require('./routes/tickets'));
app.use('/api/attachments', requireAuth, require('./routes/attachments'));
app.use('/api/notifications', requireAuth, require('./routes/notifications'));
app.use('/api/dashboard', requireAuth, require('./routes/dashboard'));
app.use('/api/activity', requireAuth, require('./routes/activity'));
app.use('/api/summary', requireAuth, require('./routes/summary'));
app.use('/api/settings', requireAuth, require('./routes/settings'));
app.use('/api/notes', requireAuth, require('./routes/notes'));
app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found' }));
// Serve the built frontend in production (single-server deployment)
const dist = path.resolve(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use(errorHandler);
module.exports = app;
