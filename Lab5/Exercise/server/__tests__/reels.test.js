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
  app = createApp({ clientOrigin: 'http://localhost:5173' });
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
    expect(res.body.length).toBeGreaterThanOrEqual(12);
    expect(typeof res.body[0]._id).toBe('string');
    expect(res.body[0]).toMatchObject({ fps: expect.any(Number), endorsements: expect.any(Number) });
    expect(res.body[0]).not.toHaveProperty('__v');
  });

  it('allows only the configured client origin (CORS)', async () => {
    const res = await request(app).get('/api/v2/reels').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});

describe('PATCH /api/v2/reels/:id/endorse', () => {
  it('increments by exactly 1 and returns the updated document', async () => {
    const reel = await EvidenceReel.findOne().lean();
    const res = await request(app).patch(`/api/v2/reels/${reel._id}/endorse`).expect(200);
    expect(res.body.endorsements).toBe(reel.endorsements + 1);
  });

  it('400 for an invalid ObjectId, 404 for a missing reel', async () => {
    await request(app).patch('/api/v2/reels/not-an-id/endorse').expect(400, { error: 'Invalid reel id' });
    await request(app).patch(`/api/v2/reels/${new mongoose.Types.ObjectId()}/endorse`).expect(404, { error: 'Reel not found' });
  });

  it('50 simultaneous endorsements increase the counter by exactly 50 (atomic $inc)', async () => {
    const reel = await EvidenceReel.findOne().lean();
    const results = await Promise.all(
      Array.from({ length: 50 }, () => request(app).patch(`/api/v2/reels/${reel._id}/endorse`)),
    );
    expect(results.every((r) => r.status === 200)).toBe(true);
    const after = await EvidenceReel.findById(reel._id).lean();
    expect(after.endorsements).toBe(reel.endorsements + 50);
  });
});

describe('source hygiene (top-5 hallucination patterns)', () => {
  const files = ['app.js', 'db.js', 'seed.js', ...readdirSync(resolve('routes')).map((f) => `routes/${f}`)];
  const src = files.map((f) => readFileSync(resolve(f), 'utf8')).join('\n');

  it('no Mongoose callbacks or removed connection flags', () => {
    expect(src).not.toMatch(/useNewUrlParser|useUnifiedTopology/);
    expect(src).not.toMatch(/\.(find|findById|findOne|save)\([^)]*\(err/);
  });

  it('no read-modify-write counter (findById → ++ → save)', () => {
    expect(src).not.toMatch(/endorsements\s*(\+\+|\+=)/);
  });
});
