// Local demo without installing MongoDB: start an in-memory MongoDB, seed it, then run server.js
// with MONGODB_URI pointing at it. The env guard in db.js is unchanged — this script just provides the URI.
// Data is lost when the process stops.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { connectDb } from '../db.js';
import { seedDossiers } from '../seed.js';

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri('hw3');
await connectDb(uri);
console.log(`In-memory MongoDB at ${uri} — seeded ${await seedDossiers()} dossiers`);
await mongoose.disconnect();

const serverPath = fileURLToPath(new URL('../server.js', import.meta.url));
const child = spawn(process.execPath, [serverPath], {
  stdio: 'inherit',
  env: { ...process.env, MONGODB_URI: uri },
});

const stop = async () => {
  child.kill();
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', stop);
