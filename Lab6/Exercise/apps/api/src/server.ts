import mongoose from 'mongoose';
import { createApp } from './app.ts';
import { storageConfigFromEnv } from './config.ts';
import { connectDb } from './db.ts';
import { createBroadcaster } from './realtime/broadcaster.ts';
import { startPostStream } from './realtime/postStream.ts';
import { createObjectStorage } from './storage/objectStorage.ts';

export async function startServer(port = Number(process.env.PORT ?? 3001)) {
  await connectDb();
  const broadcaster = await createBroadcaster();
  const stream = startPostStream(broadcaster);
  const storage = createObjectStorage(storageConfigFromEnv());
  const app = createApp({ storage, stats: broadcaster.stats });
  const server = app.listen(port, () => {
    console.info(`API listening on http://localhost:${port} · realtime: ${broadcaster.mode}`);
  });
  return {
    async close() {
      server.close();
      await stream.close();
      await broadcaster.close();
      await mongoose.disconnect();
    },
  };
}

if (import.meta.main) {
  const running = await startServer();
  const shutdown = async () => {
    await running.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
