// Offline dev stack without MongoDB, R2 or Pusher accounts: in-memory single-node REPLICA SET (Change
// Streams need one) + local SigV4-verifying object store + seeded posts + the API.
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { storageConfigFromEnv } from '../src/config.ts';
import { connectDb } from '../src/db.ts';
import { seedPosts } from '../src/seed.ts';
import { startServer } from '../src/server.ts';
import { startObjectStoreEmulator } from '../src/storage/emulator.ts';
import { createObjectStorage } from '../src/storage/objectStorage.ts';

const config = storageConfigFromEnv();
const emulator = await startObjectStoreEmulator({
  port: Number(process.env.STORAGE_EMULATOR_PORT ?? 9000),
  bucket: config.bucket,
  credentials: config.credentials,
  allowedOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
});
console.info(`Object storage emulator at ${emulator.endpoint}/${config.bucket} (SigV4 presigned PUT required)`);

const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
process.env.MONGODB_URI = replSet.getUri('lab6');
await connectDb();
console.info(`In-memory replica set — seeded ${await seedPosts(createObjectStorage(config))} posts`);

const server = await startServer();

const stop = async () => {
  await server.close();
  await emulator.close();
  await replSet.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
