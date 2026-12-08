const http = require('http');
const env = require('./config/env');
const { connectDb } = require('./config/db');
const app = require('./app');
const { initSocket } = require('./services/socket');
const { startScheduler } = require('./jobs/reminders');
const { seedIfEmpty } = require('./seed');
(async () => {
  await connectDb();
  if (env.useMemoryDb || env.seedOnStart) await seedIfEmpty();
  const server = http.createServer(app);
  initSocket(server);
  await startScheduler();
  server.listen(env.port, () => console.log(`[api] Workflow Hub listening on http://localhost:${env.port}`));
})().catch((e) => { console.error(e); process.exit(1); });
