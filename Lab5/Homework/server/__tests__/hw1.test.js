import mongoose from 'mongoose';
import request from 'supertest';
import { CASE_TIMELINE } from '../data/caseTimeline.js';
import { compareBanTimeline } from '../lib/banTimeline.js';
import { summarizeTelemetry } from '../lib/telemetryStats.js';
import { hashVoter } from '../lib/voterHash.js';
import { AppealSignature } from '../models/AppealSignature.js';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { ReelTelemetry } from '../models/ReelTelemetry.js';
import { seedAll } from '../seed.js';
import { as, startStack, VOTER_SECRET } from './helpers/stack.js';

let stack;
beforeAll(async () => {
  stack = await startStack();
});
afterAll(() => stack?.stop());
beforeEach(() => seedAll());

const api = () => request(stack.app);
const firstReel = () => EvidenceReel.findOne().sort({ recordedAt: 1 }).lean();

describe('HW1 data model', () => {
  it('EvidenceReel has zone, matchId and recordedAt', () => {
    expect(EvidenceReel.schema.path('zone').enumValues).toEqual(['SEA', 'KR', 'EU', 'NA']);
    expect(EvidenceReel.schema.path('matchId').isRequired).toBe(true);
    expect(EvidenceReel.schema.path('recordedAt').instance).toBe('Date');
  });

  it('AppealSignature declares the compound unique index { reelId, voterHash }', () => {
    expect(AppealSignature.schema.indexes()).toContainEqual([{ reelId: 1, voterHash: 1 }, expect.objectContaining({ unique: true })]);
  });

  it('every seeded reel has 60 telemetry samples at 250 ms', async () => {
    const [reels, telemetry] = await Promise.all([EvidenceReel.countDocuments(), ReelTelemetry.find().lean()]);
    expect(telemetry).toHaveLength(reels);
    expect(telemetry.every((t) => t.samples.length === 60 && t.sampleIntervalMs === 250)).toBe(true);
  });
});

describe('voter hash', () => {
  it('is a keyed HMAC of the uid: stable per user, never the raw uid or the IP', () => {
    const a = hashVoter('uid-1', VOTER_SECRET);
    expect(a).toMatch(/^[a-f\d]{64}$/);
    expect(hashVoter('uid-1', VOTER_SECRET)).toBe(a);
    expect(hashVoter('uid-2', VOTER_SECRET)).not.toBe(a);
    expect(hashVoter('uid-1', 'other-secret')).not.toBe(a);
  });

  it('refuses to work without a secret', () => {
    expect(() => hashVoter('uid-1', '')).toThrow('VOTER_HASH_SECRET');
  });
});

describe('GET /api/v2/reels (filters + pagination)', () => {
  it('returns { items, total, page, limit }', async () => {
    const res = await api().get('/api/v2/reels?limit=5&page=2').expect(200);
    expect(res.body).toMatchObject({ total: 14, page: 2, limit: 5 });
    expect(res.body.items).toHaveLength(5);
    expect(typeof res.body.items[0]._id).toBe('string');
  });

  it('filters by player, stage and zone on the server', async () => {
    const res = await api().get('/api/v2/reels?player=tanvuu&zone=SEA').expect(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items.every((r) => r.tag === 'tanvuu' && r.zone === 'SEA')).toBe(true);
  });

  it('400 for unknown filter values or limit > 100', async () => {
    await api().get('/api/v2/reels?zone=MARS').expect(400);
    await api().get('/api/v2/reels?limit=500').expect(400);
    await api().get('/api/v2/reels?page=0').expect(400);
  });
});

describe('telemetry summary (pure)', () => {
  const samples = [
    { tMs: 0, fps: 60, recoilDeg: 14, desyncMs: 0 },
    { tMs: 250, fps: 59.5, recoilDeg: 14.4, desyncMs: 2 },
    { tMs: 500, fps: 56, recoilDeg: 13.6, desyncMs: 1 },
    { tMs: 750, fps: 60, recoilDeg: 14, desyncMs: 0 },
  ];

  it('computes mean, min, deviation, stability, recoil, desync and frame-delta p95', () => {
    const s = summarizeTelemetry(samples);
    expect(s).toMatchObject({ sampleCount: 4, fpsMean: 58.88, fpsMin: 56, stabilityPct: 75, recoilMeanDeg: 14, recoilMaxDeg: 14.4, desyncMaxMs: 2, badge: 'MARGINAL' });
    expect(s.fpsStdDev).toBeCloseTo(1.67, 2);
    expect(s.frameDeltaP95Ms).toBeCloseTo(1000 / 56, 2);
  });

  it('empty input → null summary instead of NaN', () => {
    expect(summarizeTelemetry([])).toBeNull();
  });
});

describe('ban timeline comparison (pure)', () => {
  const reel = { _id: 'r1', matchId: 'M1', recordedAt: new Date('2026-09-14T10:00:00Z') };
  const telemetry = { sampleIntervalMs: 250, samples: Array.from({ length: 60 }, (_, i) => ({ tMs: i * 250, fps: 60, recoilDeg: 14 + i / 100, desyncMs: 0 })) };

  it('handcam-covers-flag with the sample at the flagged moment', () => {
    const flags = [{ matchId: 'M1', at: '2026-09-14T10:00:06.300Z' }];
    const c = compareBanTimeline(reel, telemetry, flags);
    expect(c).toMatchObject({ verdict: 'handcam-covers-flag', offsetMs: 6300, recordingMs: 15000 });
    expect(c.sampleAtFlag).toMatchObject({ tMs: 6250, fps: 60, badge: 'NOMINAL' });
  });

  it('flag-outside-recording when the flag is before or after the clip', () => {
    expect(compareBanTimeline(reel, telemetry, [{ matchId: 'M1', at: '2026-09-14T10:00:40Z' }]).verdict).toBe('flag-outside-recording');
    expect(compareBanTimeline(reel, telemetry, [{ matchId: 'M1', at: '2026-09-14T09:59:59Z' }]).verdict).toBe('flag-outside-recording');
  });

  it('no-flag-for-match when the ban log has nothing for this match', () => {
    const c = compareBanTimeline(reel, telemetry, [{ matchId: 'OTHER', at: '2026-09-14T10:00:01Z' }]);
    expect(c).toMatchObject({ verdict: 'no-flag-for-match', flaggedAt: null, sampleAtFlag: null });
  });
});

describe('telemetry, ban comparison and case timeline endpoints', () => {
  it('GET /reels/:id/telemetry → samples + summary; 400 / 404', async () => {
    const reel = await firstReel();
    const res = await api().get(`/api/v2/reels/${reel._id}/telemetry`).expect(200);
    expect(res.body.samples).toHaveLength(60);
    expect(res.body.summary).toMatchObject({ sampleCount: 60, badge: expect.stringMatching(/NOMINAL|MARGINAL|DESYNC/) });
    await api().get('/api/v2/reels/nope/telemetry').expect(400);
    await api().get(`/api/v2/reels/${new mongoose.Types.ObjectId()}/telemetry`).expect(404);
  });

  it('GET /reels/:id/ban-comparison for the first sample match covers the flag', async () => {
    const reel = await firstReel();
    const res = await api().get(`/api/v2/reels/${reel._id}/ban-comparison`).expect(200);
    expect(res.body).toMatchObject({ reelId: String(reel._id), matchId: reel.matchId, verdict: 'handcam-covers-flag' });
  });

  it('GET /case/timeline is the sample 2026-09-23 ban timeline with a disclaimer', async () => {
    const res = await api().get('/api/v2/case/timeline').expect(200);
    expect(res.body.banIssuedAt).toBe(CASE_TIMELINE.banIssuedAt);
    expect(res.body.banIssuedAt.startsWith('2026-09-23')).toBe(true);
    expect(res.body.disclaimer).toMatch(/sample/i);
    expect(res.body.events.length).toBeGreaterThanOrEqual(4);
  });
});

describe('idempotent atomic signatures', () => {
  it('401 without or with a forged token, and nothing changes', async () => {
    const reel = await firstReel();
    await api().post(`/api/v2/reels/${reel._id}/signatures`).expect(401);
    await api().post(`/api/v2/reels/${reel._id}/signatures`).set('Authorization', 'Bearer forged').expect(401);
    expect((await EvidenceReel.findById(reel._id).lean()).endorsements).toBe(reel.endorsements);
  });

  it('first signature → 201 (+1); the same person again → 409 and the counter is unchanged', async () => {
    const reel = await firstReel();
    const first = await api().post(`/api/v2/reels/${reel._id}/signatures`).set(as('alice')).expect(201);
    expect(first.body.endorsements).toBe(reel.endorsements + 1);
    await api().post(`/api/v2/reels/${reel._id}/signatures`).set(as('alice')).expect(409, { error: 'Already signed' });
    await api().patch(`/api/v2/reels/${reel._id}/endorse`).set(as('alice')).expect(409);
    expect((await EvidenceReel.findById(reel._id).lean()).endorsements).toBe(reel.endorsements + 1);
    expect(await AppealSignature.countDocuments({ reelId: reel._id })).toBe(1);
  });

  it('PATCH /endorse is the same transaction and answers 200', async () => {
    const reel = await firstReel();
    const res = await api().patch(`/api/v2/reels/${reel._id}/endorse`).set(as('bob')).expect(200);
    expect(res.body.endorsements).toBe(reel.endorsements + 1);
  });

  it('400 bad id; 404 missing reel leaves no orphan signature', async () => {
    await api().post('/api/v2/reels/nope/signatures').set(as('alice')).expect(400);
    await api().post(`/api/v2/reels/${new mongoose.Types.ObjectId()}/signatures`).set(as('alice')).expect(404, { error: 'Reel not found' });
    expect(await AppealSignature.countDocuments()).toBe(0);
  });

  it('50 parallel signatures by ONE person → exactly 1 × 201, 49 × 409, counter +1', async () => {
    const reel = await firstReel();
    const res = await Promise.all(Array.from({ length: 50 }, () => api().post(`/api/v2/reels/${reel._id}/signatures`).set(as('racer'))));
    const statuses = res.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(49);
    expect((await EvidenceReel.findById(reel._id).lean()).endorsements).toBe(reel.endorsements + 1);
  });

  it('50 parallel signatures by 50 people → counter +50 exactly', async () => {
    const reel = await firstReel();
    const res = await Promise.all(Array.from({ length: 50 }, (_, i) => api().post(`/api/v2/reels/${reel._id}/signatures`).set(as(`fan-${i}`))));
    expect(res.every((r) => r.status === 201)).toBe(true);
    expect((await EvidenceReel.findById(reel._id).lean()).endorsements).toBe(reel.endorsements + 50);
    expect(await AppealSignature.countDocuments({ reelId: reel._id })).toBe(50);
  });

  it('GET /me/signatures lists the reels the caller signed (401 when signed out)', async () => {
    const reel = await firstReel();
    await api().post(`/api/v2/reels/${reel._id}/signatures`).set(as('carol')).expect(201);
    await api().get('/api/v2/me/signatures').expect(401);
    expect((await api().get('/api/v2/me/signatures').set(as('carol')).expect(200)).body).toEqual({ reelIds: [String(reel._id)] });
    expect((await api().get('/api/v2/me/signatures').set(as('dave')).expect(200)).body).toEqual({ reelIds: [] });
  });
});
