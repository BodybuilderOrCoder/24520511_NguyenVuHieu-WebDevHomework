import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../../app.js';
import { connectDb } from '../../db.js';

export const VOTER_SECRET = 'test-voter-secret';

/** Fake Firebase verifier: `Bearer user-<uid>` is valid, anything else is rejected. */
export async function verifyIdToken(token) {
  if (token.startsWith('user-')) {
    const uid = token.slice(5);
    return { uid, name: `Viewer ${uid}`, email: `${uid}@example.com` };
  }
  throw new Error('Firebase ID token has invalid signature');
}

export const as = (uid) => ({ Authorization: `Bearer user-${uid}` });

/** Replica set: transactions (signatures) and Change Streams (chat) both need one. */
export async function startStack(options = {}) {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDb(replSet.getUri());
  const app = createApp({ clientOrigin: 'http://localhost:5173', verifyIdToken, voterSecret: VOTER_SECRET, readLimit: 10_000, ...options });
  return {
    app,
    async stop() {
      await mongoose.disconnect();
      await replSet.stop();
    },
  };
}
