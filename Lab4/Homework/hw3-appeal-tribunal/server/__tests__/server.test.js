import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { validateAppeal } from '../../../shared/appealRules.js';
import { createApp } from '../app.js';
import { connectDb } from '../db.js';
import { Appeal } from '../models/Appeal.js';
import { Dossier } from '../models/Dossier.js';
import { seedDossiers } from '../seed.js';

const DAY = 86_400_000;
let mongo;
let app;
let clock;

const VALID = {
  playerID: 'himass',
  contactEmail: 'himass.appeals@example.com',
  reason: 'The chat messages were quoted without context; the referee report confirms no warning was issued.',
  evidenceUrl: 'https://evidence.example.org/himass/full-chat-log',
  requestedOutcome: 'reduce',
  proposedDurationDays: 7,
  agreeTerms: true,
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
  app = createApp({ clientOrigin: 'http://localhost:5175', now: () => clock });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  clock = Date.parse('2026-11-26T10:00:00.000Z');
  await seedDossiers(clock);
});

describe('connectDb env guard', () => {
  it('throws a clear error when MONGODB_URI is missing', async () => {
    await expect(connectDb(undefined)).rejects.toThrow('MONGODB_URI missing');
  });
});

describe('GET /api/dossiers', () => {
  it('returns both seeded dossiers without Mongo internals', async () => {
    const res = await request(app).get('/api/dossiers').expect(200);
    expect(res.body.map((d) => d.playerID)).toEqual(['himass', 'tanvuu']);
    expect(res.body[0]).not.toHaveProperty('_id');
    expect(res.body[0].violations[0]).not.toHaveProperty('_id');
    expect(res.body[0]).toMatchObject({ displayName: 'Himass', sanction: { durationDays: 30 } });
  });

  it('allows only the configured client origin (CORS)', async () => {
    const res = await request(app).get('/api/dossiers').set('Origin', 'http://localhost:5175');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5175');
  });
});

describe('GET /api/dossiers/:playerID', () => {
  it('200 for a known player', async () => {
    const res = await request(app).get('/api/dossiers/tanvuu').expect(200);
    expect(res.body.violations).toHaveLength(3);
  });

  it('404 for an unknown player', async () => {
    const res = await request(app).get('/api/dossiers/nobody').expect(404);
    expect(res.body.error).toMatch(/not found/i);
  });
});

describe('GET /api/time', () => {
  it('returns the server clock as ISO 8601', async () => {
    const res = await request(app).get('/api/time').expect(200);
    expect(res.body).toEqual({ now: '2026-11-26T10:00:00.000Z' });
  });
});

describe('POST /api/appeals', () => {
  it('201 stores a valid appeal (contract fields only)', async () => {
    const res = await request(app).post('/api/appeals').send({ ...VALID, isAdmin: true }).expect(201);
    expect(res.body).toMatchObject({ id: expect.any(String), status: 'received', proposedDurationDays: 7 });
    const stored = await Appeal.findOne().lean();
    expect(stored).not.toHaveProperty('isAdmin');
  });

  it('400 returns the same field errors as the shared client rules (validation parity)', async () => {
    const bad = { ...VALID, contactEmail: 'nope', reason: 'too short', proposedDurationDays: 45, agreeTerms: 'true' };
    const res = await request(app).post('/api/appeals').send(bad).expect(400);
    expect(res.body.errors).toEqual(validateAppeal(bad, { sanctionDays: 30 }));
    expect(Object.keys(res.body.errors).sort()).toEqual(['agreeTerms', 'contactEmail', 'proposedDurationDays', 'reason']);
    expect(await Appeal.countDocuments()).toBe(0);
  });

  it('404 for an unknown player', async () => {
    await request(app).post('/api/appeals').send({ ...VALID, playerID: 'ghost' }).expect(404);
  });

  it('409 once the appeal deadline has passed (server enforces the SLA)', async () => {
    await request(app).post('/api/appeals').send({ ...VALID, playerID: 'tanvuu', proposedDurationDays: 3 }).expect(409);
    clock += 4 * DAY; // Himass's window (3 days) is now closed too
    const res = await request(app).post('/api/appeals').send(VALID).expect(409);
    expect(res.body.error).toMatch(/appeal window for himass closed/i);
  });

  it('400 for malformed JSON and 413 for a body over 10kb', async () => {
    await request(app).post('/api/appeals').set('Content-Type', 'application/json').send('{"playerID":').expect(400);
    await request(app)
      .post('/api/appeals')
      .send({ ...VALID, reason: 'x'.repeat(12_000) })
      .expect(413);
  });
});

describe('seed', () => {
  it('is idempotent and dates deadlines from the seed time', async () => {
    await seedDossiers(clock);
    expect(await Dossier.countDocuments()).toBe(2);
    const himass = await Dossier.findOne({ playerID: 'himass' }).lean();
    expect(himass.appealDeadline.getTime()).toBe(clock + 3 * DAY);
  });
});
