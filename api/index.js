// Vercel serverless entry: every /api/* request is routed here (see vercel.json).
const app = require('../server/src/app');
const env = require('../server/src/config/env');
const { ensureDb } = require('../server/src/config/db');
const { seedIfEmpty } = require('../server/src/seed');
let seeded;
module.exports = async (req, res) => {
  try {
    await ensureDb();
    if (env.seedOnStart && !seeded) seeded = seedIfEmpty().catch((e) => { seeded = undefined; console.error('[seed]', e); });
    await seeded;
  } catch (e) {
    console.error('[db]', e.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ message: 'Database is not reachable. Check MONGO_URI and Atlas network access.' }));
  }
  return app(req, res);
};
