const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Connects to MongoDB. Passing "memory" spins up a throwaway in-memory
 * MongoDB (dev/test only) so the app can run without Atlas.
 */
async function connectDB(uri) {
  let target = uri;
  if (uri === 'memory') {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    target = memoryServer.getUri('pennywise');
  }
  await mongoose.connect(target);
  // Make sure unique/compound indexes exist before we accept traffic.
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
