const { env, assertEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const app = require('./app');

async function start() {
  assertEnv();
  await connectDB(env.MONGO_URI);
  console.log(`MongoDB connected${env.MONGO_URI === 'memory' ? ' (in-memory)' : ''}`);

  const server = app.listen(env.PORT, () => {
    console.log(`PennyWise API listening on port ${env.PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
