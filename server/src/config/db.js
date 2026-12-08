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
  await mongoose.connect(uri);
  console.log('[db] connected');
}
async function closeDb() {
  await mongoose.disconnect();
  if (memServer) await memServer.stop();
}
module.exports = { connectDb, closeDb };
