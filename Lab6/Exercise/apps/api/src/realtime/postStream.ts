import type { mongo } from 'mongoose';
import { Post, type PostDoc, serializePost } from '../models/Post.ts';
import type { Broadcaster } from './broadcaster.ts';

export const POSTS_CHANNEL = 'posts';
export const POST_INSERTED_EVENT = 'inserted';

/**
 * MongoDB Change Stream → Pusher `posts` / `inserted` (Slide 23 hook contract). Only inserts are broadcast,
 * serialised exactly like the REST API so the client parses both with one Zod schema. On error the stream
 * reopens from the last resume token; a broadcast failure is logged, never fatal.
 */
export function startPostStream(broadcaster: Pick<Broadcaster, 'trigger'>, { log = console.warn, retryMs = 1000 } = {}) {
  let stream: mongo.ChangeStream<PostDoc, mongo.ChangeStreamDocument<PostDoc>> | undefined;
  let resumeAfter: mongo.ResumeToken | undefined;
  let closed = false;
  let timer: NodeJS.Timeout | undefined;

  const controller = {
    restarts: 0,
    ready: Promise.resolve(),
    async close() {
      closed = true;
      clearTimeout(timer);
      await stream?.close();
    },
  };

  const open = () => {
    const current = Post.watch<PostDoc, mongo.ChangeStreamDocument<PostDoc>>([{ $match: { operationType: 'insert' } }], resumeAfter ? { resumeAfter } : {});
    stream = current;
    controller.ready = new Promise<void>((resolve) => {
      current.once('resumeTokenChanged', () => resolve());
      setTimeout(resolve, 500);
    });

    current.on('change', (change) => {
      resumeAfter = change._id;
      if (change.operationType !== 'insert') return;
      broadcaster.trigger(POSTS_CHANNEL, POST_INSERTED_EVENT, serializePost(change.fullDocument)).catch((err: unknown) => {
        log(`[postStream] broadcast failed: ${err instanceof Error ? err.message : String(err)}`);
      });
    });

    current.on('error', (err) => {
      log(`[postStream] error, reopening in ${retryMs} ms: ${err.message}`);
      current.close().catch(() => {});
      if (closed) return;
      timer = setTimeout(() => {
        controller.restarts += 1;
        open();
      }, retryMs);
    });
  };

  open();
  return controller;
}
