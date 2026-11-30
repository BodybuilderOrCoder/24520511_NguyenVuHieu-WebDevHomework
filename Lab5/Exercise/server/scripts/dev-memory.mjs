// Local demo without installing MongoDB: starts an in-memory single-node REPLICA SET (Change Streams
// need one), seeds the sample reels, then runs server.js with MONGODB_URI pointing at it.
// Data is lost when the process stops.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { connectDb } from '../db.js';
import { seedReels } from '../seed.js';

const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const uri = replSet.getUri('lab5');
await connectDb(uri);
console.log(`In-memory replica set at ${uri} — seeded ${await seedReels()} reels`);
await mongoose.disconnect();

const serverPath = fileURLToPath(new URL('../server.js', import.meta.url));
const child = spawn(process.execPath, [serverPath], {
  stdio: 'inherit',
  env: { ...process.env, MONGODB_URI: uri },
});

const stop = async () => {
  child.kill();
  await replSet.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', stop);
