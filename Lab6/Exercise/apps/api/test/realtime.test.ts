import { once } from 'node:events';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import WebSocket from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDb } from '../src/db.ts';
import { Post } from '../src/models/Post.ts';
import { createPusherRelay, type PusherRelay } from '../src/realtime/pusherRelay.ts';
import { startPostStream } from '../src/realtime/postStream.ts';

let replSet: MongoMemoryReplSet;
let relay: PusherRelay;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDb(replSet.getUri());
  relay = await createPusherRelay({ port: 0, key: 'k' });
});
afterAll(async () => {
  await relay.close();
  await mongoose.disconnect();
  await replSet.stop();
});

async function subscriber(channel: string) {
  const ws = new WebSocket(`ws://127.0.0.1:${relay.port}/app/k?protocol=7`);
  const events: { event: string; channel?: string; data?: string }[] = [];
  ws.on('message', (raw) => events.push(JSON.parse(String(raw))));
  await once(ws, 'open');
  ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel } }));
  const until = async (pred: () => boolean) => {
    const end = Date.now() + 5000;
    while (!pred()) {
      if (Date.now() > end) throw new Error('timeout');
      await new Promise((r) => setTimeout(r, 20));
    }
  };
  await until(() => events.some((e) => e.event === 'pusher_internal:subscription_succeeded'));
  return { ws, events, until };
}

describe('Change Stream → Pusher delta (Ex 0.2 / Sprint 1 server half)', () => {
  it('broadcasts each inserted post once on posts/inserted with the REST wire format', async () => {
    const stream = startPostStream(relay);
    await stream.ready;
    const sub = await subscriber('posts');
    const doc = await Post.create({ authorUid: 'u', username: 'U', caption: 'live', mediaUrl: 'http://cdn/x.png' });
    await sub.until(() => sub.events.some((e) => e.event === 'inserted'));

    const inserted = sub.events.filter((e) => e.event === 'inserted');
    expect(inserted).toHaveLength(1);
    expect(inserted[0]?.channel).toBe('posts');
    expect(JSON.parse(inserted[0]?.data ?? '{}')).toEqual({
      _id: String(doc._id),
      authorUid: 'u',
      username: 'U',
      caption: 'live',
      mediaUrl: 'http://cdn/x.png',
      createdAt: doc.createdAt.toISOString(),
    });

    // Updates are not re-broadcast (insert-only stream).
    await Post.updateOne({ _id: doc._id }, { caption: 'edited' });
    await new Promise((r) => setTimeout(r, 300));
    expect(sub.events.filter((e) => e.event === 'inserted')).toHaveLength(1);
    sub.ws.close();
    await stream.close();
  });

  it('rejects a socket with the wrong app key', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${relay.port}/app/wrong?protocol=7`);
    const [code] = (await once(ws, 'close')) as [number];
    expect(code).toBe(4001);
  });
});
