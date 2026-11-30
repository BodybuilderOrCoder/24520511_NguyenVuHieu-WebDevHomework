import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDb } from './db.js';
import { createBroadcaster } from './realtime/broadcaster.js';
import { startMessageStream } from './realtime/changeStream.js';

const port = Number(process.env.PORT || 3001);

await connectDb();
const broadcaster = await createBroadcaster();
const stream = startMessageStream(broadcaster);
const app = createApp({ stats: broadcaster.stats });

const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port} · realtime: ${broadcaster.mode}`);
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
