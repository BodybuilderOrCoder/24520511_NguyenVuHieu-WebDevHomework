import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { buildCsp, loadConfig } from '../config.js';
import { Message } from '../models/Message.js';
import { startMessageStream } from '../realtime/changeStream.js';
import { as, startStack, verifyIdToken, VOTER_SECRET } from './helpers/stack.js';

let stack;
beforeAll(async () => {
  stack = await startStack();
});
afterAll(() => stack?.stop());
beforeEach(() => Message.deleteMany({}));

const waitFor = async (fn, ms = 5000) => {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error('waitFor timeout');
    await new Promise((r) => setTimeout(r, 25));
  }
};

describe('chat text sanitising (server side)', () => {
  it('removes zero-width / bidi characters before insert', async () => {
    const res = await request(stack.app)
      .post('/api/v2/rooms/appeal-hub/messages')
      .set(as('alice'))
      .send({ text: 'frame​ 1204 ‮ok‬' })
      .expect(201);
    expect(res.body.text).toBe('frame 1204 ok');
  });

  it('text that is only invisible characters is rejected', async () => {
    await request(stack.app).post('/api/v2/rooms/appeal-hub/messages').set(as('alice')).send({ text: '​‮﻿' }).expect(400);
    expect(await Message.countDocuments()).toBe(0);
  });
});

describe('scoped Change Stream', () => {
  it('broadcasts allowed rooms only and never ships senderUid', async () => {
    const trigger = vi.fn().mockResolvedValue(undefined);
    const stream = startMessageStream({ trigger }, { log: () => {} });
    await stream.ready;
    // Written straight to the collection, bypassing Mongoose validation (as another service could).
    await Message.collection.insertOne({ roomId: 'admin-backroom', senderUid: 'x', senderName: 'x', text: 'leak?', createdAt: new Date() });
    await Message.create({ roomId: 'hen-ho', senderUid: 'secret-uid', senderName: 'Khiem', text: 'tactical call' });
    await waitFor(() => trigger.mock.calls.length >= 1);
    await new Promise((r) => setTimeout(r, 300));
    expect(trigger).toHaveBeenCalledTimes(1);
    const [channel, event, payload] = trigger.mock.calls[0];
    expect([channel, event]).toEqual(['room-hen-ho', 'chat-message']);
    expect(payload).not.toHaveProperty('senderUid');
    expect(Object.keys(payload).sort()).toEqual(['_id', 'createdAt', 'role', 'roomId', 'senderName', 'text']);
    await stream.close();
  });
});

describe('production configuration', () => {
  const base = { MONGODB_URI: 'mongodb://x', VOTER_HASH_SECRET: 's', VITE_FIREBASE_AUTH_DOMAIN: 'demo-lab5.firebaseapp.com', VITE_PUSHER_CLUSTER: 'ap1' };

  it('refuses to start without MONGODB_URI or VOTER_HASH_SECRET', () => {
    expect(() => loadConfig({ ...base, MONGODB_URI: '' })).toThrow('MONGODB_URI');
    expect(() => loadConfig({ ...base, VOTER_HASH_SECRET: '' })).toThrow('VOTER_HASH_SECRET');
  });

  it('reads port, trust proxy and the static client folder from env', () => {
    const cfg = loadConfig({ ...base, PORT: '8080', TRUST_PROXY: '1', SERVE_CLIENT: '1' });
    expect(cfg).toMatchObject({ port: 8080, trustProxy: 1 });
    expect(cfg.staticDir).toMatch(/client[\\/]dist$/);
    expect(loadConfig(base).staticDir).toBeNull();
  });

  it('CSP allows Firebase and real Pusher by default, and the local relay / emulator only when configured', () => {
    const cloud = buildCsp(base);
    expect(cloud.connectSrc).toEqual(expect.arrayContaining(["'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', 'wss://ws-ap1.pusher.com']));
    expect(cloud.frameSrc).toEqual(['https://demo-lab5.firebaseapp.com']);
    expect(cloud.connectSrc.join(' ')).not.toMatch(/localhost|127\.0\.0\.1/);
    const local = buildCsp({ ...base, VITE_PUSHER_HOST: 'localhost', VITE_PUSHER_PORT: '6001', VITE_FIREBASE_AUTH_EMULATOR: 'http://127.0.0.1:9099' });
    expect(local.connectSrc).toEqual(expect.arrayContaining(['ws://localhost:6001', 'http://127.0.0.1:9099']));
  });
});

describe('production server: helmet + built client', () => {
  let app;
  beforeAll(async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'lab5hw-dist-'));
    mkdirSync(path.join(dir, 'assets'));
    writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>hw</title><div id="root"></div>');
    writeFileSync(path.join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
    const { createApp } = await import('../app.js');
    app = createApp({ verifyIdToken, voterSecret: VOTER_SECRET, staticDir: dir, csp: buildCsp({ VITE_FIREBASE_AUTH_DOMAIN: 'demo-lab5.firebaseapp.com', VITE_PUSHER_CLUSTER: 'ap1' }) });
  });

  it('serves index.html for client routes, with a CSP and no-cache', async () => {
    for (const route of ['/', '/case', '/?tab=chat']) {
      const res = await request(app).get(route).expect(200);
      expect(res.text).toContain('<div id="root">');
      expect(res.headers['cache-control']).toMatch(/no-cache/);
    }
    const res = await request(app).get('/');
    expect(res.headers['content-security-policy']).toMatch(/default-src 'self'/);
    expect(res.headers['content-security-policy']).toMatch(/frame-ancestors 'none'/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('keeps window.opener for the Firebase sign-in popup (COOP same-origin-allow-popups)', async () => {
    const res = await request(app).get('/');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
  });

  it('hashed assets are immutable; unknown API routes stay JSON 404', async () => {
    const asset = await request(app).get('/assets/app-abc123.js').expect(200);
    expect(asset.headers['cache-control']).toMatch(/immutable/);
    await request(app).get('/api/v2/nope').expect(404, { error: 'Not found' });
  });
});
