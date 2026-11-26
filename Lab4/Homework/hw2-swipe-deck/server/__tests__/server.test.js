import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDb } from '../db.js';
import { Profile } from '../models/Profile.js';
import { Swipe } from '../models/Swipe.js';
import { seedProfiles, PROFILES } from '../seed.js';

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
  app = createApp({ clientOrigin: 'http://localhost:5174' });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await Swipe.deleteMany({});
  await seedProfiles();
});

describe('connectDb env guard', () => {
  it('throws a clear error when MONGODB_URI is missing', async () => {
    await expect(connectDb(undefined)).rejects.toThrow('MONGODB_URI missing');
    await expect(connectDb('')).rejects.toThrow('MONGODB_URI missing');
  });
});

describe('seed', () => {
  it('is idempotent: running twice still leaves exactly the seed profiles', async () => {
    await seedProfiles();
    expect(await Profile.countDocuments()).toBe(PROFILES.length);
    expect(PROFILES.length).toBeGreaterThanOrEqual(10);
  });
});

describe('GET /api/profiles', () => {
  it('returns 200 with plain profile objects exposing `id`', async () => {
    const res = await request(app).get('/api/profiles').expect(200);
    expect(res.body).toHaveLength(PROFILES.length);
    const [first] = res.body;
    expect(first).toEqual({
      id: expect.stringMatching(/^[a-f0-9]{24}$/),
      name: expect.any(String),
      age: expect.any(Number),
      bio: expect.any(String),
      photoUrl: expect.stringMatching(/^\/avatars\/.+\.webp$/),
      tags: expect.any(Array),
    });
  });

  it('sends the CORS header for the configured client origin only', async () => {
    const ok = await request(app).get('/api/profiles').set('Origin', 'http://localhost:5174');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5174');
  });
});

describe('POST /api/swipe', () => {
  const firstProfileId = async () => (await Profile.findOne().lean())._id.toString();

  it('201 creates a swipe for an existing profile', async () => {
    const profileId = await firstProfileId();
    const res = await request(app).post('/api/swipe').send({ profileId, direction: 'right' }).expect(201);
    expect(res.body).toEqual({
      id: expect.stringMatching(/^[a-f0-9]{24}$/),
      profileId,
      direction: 'right',
      createdAt: expect.any(String),
    });
    expect(await Swipe.countDocuments()).toBe(1);
  });

  it.each([
    [{}, /profileId/],
    [{ direction: 'left' }, /profileId/],
    [{ profileId: 'not-an-id', direction: 'left' }, /profileId/],
  ])('400 for a missing or malformed profileId %o', async (body, message) => {
    const res = await request(app).post('/api/swipe').send(body).expect(400);
    expect(res.body.error).toMatch(message);
  });

  it('400 for a direction outside the enum', async () => {
    const profileId = await firstProfileId();
    const res = await request(app).post('/api/swipe').send({ profileId, direction: 'down' }).expect(400);
    expect(res.body.error).toMatch(/direction/);
  });

  it('404 when the profile does not exist', async () => {
    const profileId = new mongoose.Types.ObjectId().toString();
    await request(app).post('/api/swipe').send({ profileId, direction: 'up' }).expect(404);
  });

  it('400 (not 500) for a malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/swipe')
      .set('Content-Type', 'application/json')
      .send('{"profileId": ')
      .expect(400);
    expect(res.body.error).toMatch(/json/i);
  });

  it('ignores extra fields instead of storing them', async () => {
    const profileId = await firstProfileId();
    await request(app).post('/api/swipe').send({ profileId, direction: 'left', isAdmin: true }).expect(201);
    const stored = await Swipe.findOne().lean();
    expect(stored).not.toHaveProperty('isAdmin');
  });
});

describe('DELETE /api/swipe/:id (undo)', () => {
  it('204 removes the swipe, then 404 on a second delete', async () => {
    const profileId = (await Profile.findOne().lean())._id.toString();
    const { body } = await request(app).post('/api/swipe').send({ profileId, direction: 'right' }).expect(201);
    await request(app).delete(`/api/swipe/${body.id}`).expect(204);
    expect(await Swipe.countDocuments()).toBe(0);
    await request(app).delete(`/api/swipe/${body.id}`).expect(404);
  });

  it('404 for a malformed id', async () => {
    await request(app).delete('/api/swipe/xyz').expect(404);
  });
});

describe('GET /api/swipes', () => {
  it('lists stored swipes oldest first', async () => {
    const ids = (await Profile.find().limit(2).lean()).map((p) => p._id.toString());
    await request(app).post('/api/swipe').send({ profileId: ids[0], direction: 'left' });
    await request(app).post('/api/swipe').send({ profileId: ids[1], direction: 'up' });
    const res = await request(app).get('/api/swipes').expect(200);
    expect(res.body.map((s) => s.direction)).toEqual(['left', 'up']);
  });
});

describe('unknown routes', () => {
  it('404 JSON for an unknown API route', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});
