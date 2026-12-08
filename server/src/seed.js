const { User, Project } = require('./models');
async function seedIfEmpty() {
  if (await User.countDocuments()) return false;
  const e = process.env;
  if (process.env.NODE_ENV === 'production' && !(e.SEED_DEV_EMAIL && e.SEED_DEV_PASSWORD && e.SEED_CLIENT_EMAIL && e.SEED_CLIENT_PASSWORD)) {
    console.warn('[seed] skipped: set SEED_DEV_EMAIL, SEED_DEV_PASSWORD, SEED_CLIENT_EMAIL and SEED_CLIENT_PASSWORD to create the first accounts');
    return false;
  }
  const dev = await User.create({ name: e.SEED_DEV_NAME || 'Developer', email: (e.SEED_DEV_EMAIL || 'dev@workflowhub.local').toLowerCase(), role: 'developer', passwordHash: await User.hashPassword(e.SEED_DEV_PASSWORD || 'Developer@123') });
  const client = await User.create({ name: e.SEED_CLIENT_NAME || 'Client', email: (e.SEED_CLIENT_EMAIL || 'client@workflowhub.local').toLowerCase(), role: 'client', company: 'Client Co.', passwordHash: await User.hashPassword(e.SEED_CLIENT_PASSWORD || 'Client@123') });
  await Project.create({ name: 'Main Website', description: 'Primary project', client: client._id });
  console.log(`[seed] created developer ${dev.email} and client ${client.email}`);
  return true;
}
module.exports = { seedIfEmpty };
if (require.main === module) {
  require('./config/env');
  const { connectDb, closeDb } = require('./config/db');
  connectDb().then(seedIfEmpty).then((did) => { if (!did) console.log('[seed] users already exist, nothing to do'); }).finally(closeDb);
}
