import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDb } from '../db.js';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { seedReels } from '../seed.js';

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
  app = createApp({ clientOrigin: 'http://localhost:5173', voterSecret: 'test-voter-secret' });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await seedReels();
});

describe('connectDb', () => {
  it('throws a clear error when MONGODB_URI is missing', async () => {
    await expect(connectDb(undefined)).rejects.toThrow('MONGODB_URI missing');
  });
});

describe('EvidenceReel schema', () => {
  it('endorsements is a Number with default 0 and min 0 (legacy likes: String removed)', () => {
    const path = EvidenceReel.schema.path('endorsements');
    expect(path.instance).toBe('Number');
    expect(path.defaultValue).toBe(0);
    expect(EvidenceReel.schema.path('likes')).toBeUndefined();
    const err = new EvidenceReel({ title: 't', videoUrl: '/v', tag: 'himass', stage: 's', verticalRecoilDeg: 1, endorsements: -1 }).validateSync();
    expect(err.errors.endorsements.kind).toBe('min');
  });

  it('declares the { createdAt: -1, endorsements: -1 } index and timestamps', () => {
    expect(EvidenceReel.schema.indexes()).toContainEqual([{ createdAt: -1, endorsements: -1 }, expect.anything()]);
    expect(EvidenceReel.schema.options.timestamps).toBe(true);
  });
});

describe('GET /api/v2/reels', () => {
  it('returns the seeded clips with string _id and numeric counters', async () => {
    const res = await request(app).get('/api/v2/reels').expect(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(12);
    expect(typeof res.body.items[0]._id).toBe('string');
    expect(res.body.items[0]).toMatchObject({ fps: expect.any(Number), endorsements: expect.any(Number) });
    expect(res.body.items[0]).not.toHaveProperty('__v');
  });

  it('allows only the configured client origin (CORS)', async () => {
    const res = await request(app).get('/api/v2/reels').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});

// Signing / endorsing moved behind the token guard and into a transaction: see hw1.test.js.

describe('source hygiene (top-5 hallucination patterns)', () => {
  const files = ['app.js', 'db.js', 'seed.js', ...['routes', 'services', 'lib'].flatMap((dir) => readdirSync(resolve(dir)).map((f) => `${dir}/${f}`))];
  const src = files.map((f) => readFileSync(resolve(f), 'utf8')).join('\n');

  it('no Mongoose callbacks or removed connection flags', () => {
    expect(src).not.toMatch(/useNewUrlParser|useUnifiedTopology/);
    expect(src).not.toMatch(/\.(find|findById|findOne|save)\([^)]*\(err/);
  });

  it('no read-modify-write counter (findById → ++ → save)', () => {
    expect(src).not.toMatch(/endorsements\s*(\+\+|\+=)/);
  });
});
