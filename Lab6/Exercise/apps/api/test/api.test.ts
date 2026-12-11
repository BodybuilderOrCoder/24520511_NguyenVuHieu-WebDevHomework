import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { connectDb } from '../src/db.ts';
import { makePng } from '../src/lib/png.ts';
import type { VerifiedUser } from '../src/middleware/verifyFirebaseToken.ts';
import { Post } from '../src/models/Post.ts';
import { startObjectStoreEmulator, type ObjectStoreEmulator } from '../src/storage/emulator.ts';
import { createObjectStorage, type ObjectStorage } from '../src/storage/objectStorage.ts';

const credentials = { accessKeyId: 'test-access', secretAccessKey: 'test-secret' };
const MB = 1024 * 1024;
let replSet: MongoMemoryReplSet;
let emulator: ObjectStoreEmulator;
let storage: ObjectStorage;
let app: ReturnType<typeof createApp>;

const users: Record<string, VerifiedUser> = {
  'token-alice': { uid: 'alice-uid', name: 'Alice Moderator', email: 'alice@example.com' },
  'token-bob': { uid: 'bob-uid', email: 'bob@example.com' },
};
const verifyIdToken = async (token: string) => {
  const user = users[token];
  if (!user) throw new Error('Firebase ID token has invalid signature');
  return user;
};
const alice = { Authorization: 'Bearer token-alice' };
const PNG = makePng(4, 4, [200, 30, 30]);

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDb(replSet.getUri());
  await Post.init();
  emulator = await startObjectStoreEmulator({ port: 0, bucket: 'evidence', credentials, allowedOrigin: 'http://localhost:5173' });
  storage = createObjectStorage({ endpoint: emulator.endpoint, bucket: 'evidence', cdnBaseUrl: `${emulator.endpoint}/evidence`, credentials });
  app = createApp({ clientOrigin: 'http://localhost:5173', verifyIdToken, storage });
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
  await emulator?.close();
});

beforeEach(async () => {
  await Post.deleteMany({});
});

describe('Post model (Ex 1.2 robust schema)', () => {
  it('requires authorUid, username, caption, mediaUrl and has timestamps', () => {
    const err = new Post({}).validateSync();
    expect(Object.keys(err?.errors ?? {}).sort()).toEqual(['authorUid', 'caption', 'mediaUrl', 'username']);
    expect(Post.schema.get('timestamps')).toBe(true);
  });

  it('declares the descending createdAt index used by the feed sort and an authorUid index', async () => {
    const indexes = await Post.collection.indexes();
    expect(indexes.map((i) => i.key)).toEqual(expect.arrayContaining([{ createdAt: -1 }, { authorUid: 1 }]));
  });
});

describe('POST /api/v2/media/sign (Sprint 2)', () => {
  it('401 Missing token without a Bearer header, 401 Unauthorized for a forged token', async () => {
    const body = { mimeType: 'image/png', size: 1000 };
    expect((await request(app).post('/api/v2/media/sign').send(body)).status).toBe(401);
    const forged = await request(app).post('/api/v2/media/sign').set('Authorization', 'Bearer forged').send(body);
    expect(forged.status).toBe(401);
    expect(forged.body).toEqual({ error: 'Unauthorized' });
  });

  it('400 for a MIME type outside jpeg/png/webp (svg, executable)', async () => {
    for (const mimeType of ['image/svg+xml', 'application/x-msdownload', 'image/gif']) {
      const res = await request(app).post('/api/v2/media/sign').set(alice).send({ mimeType, size: 1000 });
      expect(res.status).toBe(400);
    }
  });

  it('400 for size > 5 MB, zero, negative or non-integer', async () => {
    for (const size of [5 * MB + 1, 0, -1, 1.5, '100']) {
      const res = await request(app).post('/api/v2/media/sign').set(alice).send({ mimeType: 'image/png', size });
      expect(res.status, `size=${String(size)}`).toBe(400);
    }
  });

  it('200 with a 120 s URL scoped to evidence/<verified uid>/ and the CDN URL', async () => {
    const res = await request(app).post('/api/v2/media/sign').set(alice).send({ mimeType: 'image/webp', size: 5 * MB });
    expect(res.status).toBe(200);
    expect(res.body.expiresIn).toBe(120);
    expect(res.body.key).toMatch(/^evidence\/alice-uid\/[0-9a-f-]{36}\.webp$/);
    expect(res.body.publicUrl).toBe(storage.publicUrl(res.body.key));
    expect(new URL(res.body.uploadUrl).searchParams.get('X-Amz-Expires')).toBe('120');
    expect(JSON.stringify(res.body)).not.toContain('test-secret');
  });
});

async function uploadAs(token: keyof typeof users, body: Buffer, mimeType = 'image/png') {
  const sign = await request(app).post('/api/v2/media/sign').set('Authorization', `Bearer ${token}`).send({ mimeType, size: body.length });
  const put = await fetch(sign.body.uploadUrl, { method: 'PUT', headers: { 'Content-Type': mimeType }, body });
  expect(put.status).toBe(200);
  return sign.body.publicUrl as string;
}

describe('/api/v2/posts (Ex 1.1 step 3 — lightweight metadata persistence)', () => {
  it('POST 401 without a token and writes nothing', async () => {
    const res = await request(app).post('/api/v2/posts').send({ caption: 'x', mediaUrl: 'http://cdn/x.png' });
    expect(res.status).toBe(401);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('POST 201 stores the CDN URL with authorUid/username from the verified token (not the body)', async () => {
    const mediaUrl = await uploadAs('token-alice', PNG);
    const res = await request(app)
      .post('/api/v2/posts')
      .set(alice)
      .send({ caption: '  Round 3 recoil clip  ', mediaUrl, authorUid: 'spoofed', username: 'spoofed' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ authorUid: 'alice-uid', username: 'Alice Moderator', caption: 'Round 3 recoil clip', mediaUrl });
    expect(typeof res.body._id).toBe('string');
    expect(new Date(res.body.createdAt).toISOString()).toBe(res.body.createdAt);
  });

  it('falls back to the email local part when the token has no display name', async () => {
    const mediaUrl = await uploadAs('token-bob', PNG);
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer token-bob').send({ caption: 'c', mediaUrl });
    expect(res.body.username).toBe('bob');
  });

  it('400 for a URL outside CDN_BASE_URL, outside the caller’s own prefix, or never uploaded', async () => {
    const bobUrl = await uploadAs('token-bob', PNG);
    const cases = [
      'https://evil.example/evidence/alice-uid/x.png',
      ['https://lab6', 'herokuapp', 'com/x.png'].join('.'), // planted dead Heroku URL, built at runtime
      bobUrl,
      storage.publicUrl('evidence/alice-uid/never-uploaded.png'),
    ];
    for (const mediaUrl of cases) {
      const res = await request(app).post('/api/v2/posts').set(alice).send({ caption: 'c', mediaUrl });
      expect(res.status, mediaUrl).toBe(400);
    }
    expect(await Post.countDocuments()).toBe(0);
  });

  it('400 when the stored object’s magic bytes are not an image (presigned as PNG, body is HTML)', async () => {
    const html = Buffer.from('<html><script>alert(1)</script></html>');
    const mediaUrl = await uploadAs('token-alice', html, 'image/png');
    const res = await request(app).post('/api/v2/posts').set(alice).send({ caption: 'c', mediaUrl });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/not a valid image/i);
  });

  it('400 for an empty or > 500 character caption and for malformed JSON', async () => {
    const mediaUrl = await uploadAs('token-alice', PNG);
    expect((await request(app).post('/api/v2/posts').set(alice).send({ caption: '   ', mediaUrl })).status).toBe(400);
    expect((await request(app).post('/api/v2/posts').set(alice).send({ caption: 'a'.repeat(501), mediaUrl })).status).toBe(400);
    const bad = await request(app).post('/api/v2/posts').set(alice).set('Content-Type', 'application/json').send('{"caption":');
    expect(bad.status).toBe(400);
  });

  it('GET returns the newest 20 posts first with string ids, without leaking __v', async () => {
    const base = Date.parse('2026-12-01T00:00:00Z');
    await Post.insertMany(
      Array.from({ length: 25 }, (_, i) => ({
        authorUid: 'a',
        username: 'A',
        caption: `post ${i}`,
        mediaUrl: storage.publicUrl(`evidence/a/${i}.png`),
        createdAt: new Date(base + i * 1000),
      })),
    );
    const res = await request(app).get('/api/v2/posts');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(20);
    expect(res.body[0].caption).toBe('post 24');
    expect(res.body[19].caption).toBe('post 5');
    expect(res.body[0]).not.toHaveProperty('__v');
    expect(typeof res.body[0]._id).toBe('string');
  });
});

describe('POST /api/v2/users/me/avatar (Ex 1.2 Multer ≥ 2.3.0 guard)', () => {
  it('401 before Multer parses anything', async () => {
    const res = await request(app).post('/api/v2/users/me/avatar').attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(401);
  });

  it('400 for a file larger than 5 MB (LIMIT_FILE_SIZE)', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(5 * MB)]);
    const res = await request(app).post('/api/v2/users/me/avatar').set(alice).attach('avatar', big, { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/5 MB/);
  });

  it('400 for a disallowed MIME type (synchronous fileFilter)', async () => {
    const res = await request(app)
      .post('/api/v2/users/me/avatar')
      .set(alice)
      .attach('avatar', Buffer.from('<svg/>'), { filename: 'a.svg', contentType: 'image/svg+xml' });
    expect(res.status).toBe(400);
  });

  it('400 for an executable renamed to .png (magic bytes do not match)', async () => {
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64)]);
    const res = await request(app).post('/api/v2/users/me/avatar').set(alice).attach('avatar', exe, { filename: 'cat.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/does not match/i);
  });

  it('400 for a second file or an unexpected field', async () => {
    const res = await request(app)
      .post('/api/v2/users/me/avatar')
      .set(alice)
      .attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' })
      .attach('avatar', PNG, { filename: 'b.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    const other = await request(app).post('/api/v2/users/me/avatar').set(alice).attach('payload', PNG, { filename: 'a.png', contentType: 'image/png' });
    expect(other.status).toBe(400);
  });

  it('201 stores a real PNG under avatars/<uid> and returns its CDN URL', async () => {
    const res = await request(app).post('/api/v2/users/me/avatar').set(alice).attach('avatar', PNG, { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body.avatarUrl).toMatch(/\/avatars\/alice-uid\.png\?v=\d+$/);
    expect(await storage.readPrefix('avatars/alice-uid.png', 8)).toEqual(PNG.subarray(0, 8));
  });
});

describe('GET /api/v2/stories', () => {
  it('returns the incident log strip', async () => {
    const res = await request(app).get('/api/v2/stories');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(3);
    expect(res.body[0]).toEqual(expect.objectContaining({ _id: expect.any(String), player: expect.any(String), severity: expect.any(String) }));
  });
});

describe('Express 5 hardening', () => {
  it('unknown route → 404 JSON; CORS allows only the web origin; no x-powered-by', async () => {
    const res = await request(app).get('/api/v2/nope').set('Origin', 'https://evil.example');
    expect(res.status).toBe(404);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});
