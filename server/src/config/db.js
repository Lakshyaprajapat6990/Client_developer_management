const mongoose = require('mongoose');
const env = require('./env');
let memServer;
async function connectDb() {
  let uri = env.mongoUri;
  if (env.useMemoryDb) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memServer = await MongoMemoryServer.create();
    uri = memServer.getUri('workflow_hub');
    console.log('[db] using in-memory MongoDB');
  }
  await mongoose.connect(uri, env.serverless ? { maxPoolSize: 5, serverSelectionTimeoutMS: 10000 } : {});
  console.log('[db] connected');
}
// Serverless: reuse one connection across warm invocations.
let ready;
const ensureDb = () => {
  if (!ready) ready = connectDb().catch((e) => { ready = undefined; throw e; });
  return ready;
};
async function closeDb() {
  await mongoose.disconnect();
  if (memServer) await memServer.stop();
}
module.exports = { connectDb, closeDb, ensureDb };
