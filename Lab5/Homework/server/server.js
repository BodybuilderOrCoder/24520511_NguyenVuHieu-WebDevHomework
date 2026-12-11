import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDb } from './db.js';
import { createBroadcaster } from './realtime/broadcaster.js';
import { startMessageStream } from './realtime/changeStream.js';

const config = loadConfig(); // exits with a clear message when MONGODB_URI / VOTER_HASH_SECRET are missing

await connectDb(config.mongoUri);
const broadcaster = await createBroadcaster();
const stream = startMessageStream(broadcaster);
const app = createApp({ ...config, stats: broadcaster.stats });

const server = app.listen(config.port, () => {
  const client = config.staticDir ? ' · serving client/dist' : '';
  console.log(`API listening on http://localhost:${config.port} · realtime: ${broadcaster.mode}${client}`);
});

async function shutdown() {
  server.close();
  await stream.close();
  await broadcaster.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
