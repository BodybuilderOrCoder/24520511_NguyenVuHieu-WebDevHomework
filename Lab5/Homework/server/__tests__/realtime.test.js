import { once } from 'node:events';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import WebSocket from 'ws';
import { createApp } from '../app.js';
import { connectDb } from '../db.js';
import { createVerifyFirebaseToken } from '../middleware/verifyFirebaseToken.js';
import { Message } from '../models/Message.js';
import { startMessageStream } from '../realtime/changeStream.js';
import { createPusherRelay } from '../realtime/pusherRelay.js';

let replSet;
let app;
const verifyIdToken = async (token) => {
  if (token === 'good-token') return { uid: 'uid-123', name: 'Test Viewer', email: 'viewer@example.com' };
  throw new Error('Firebase ID token has invalid signature');
};
const auth = { Authorization: 'Bearer good-token' };
const waitFor = async (fn, ms = 5000) => {
  const end = Date.now() + ms;
  for (;;) {
    if (fn()) return;
    if (Date.now() > end) throw new Error('waitFor timeout');
    await new Promise((r) => setTimeout(r, 25));
  }
};

beforeAll(async () => {
  // Change Streams only work on a replica set.
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDb(replSet.getUri());
  app = createApp({ clientOrigin: 'http://localhost:5173', verifyIdToken, voterSecret: 'test-voter-secret' });
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
});

beforeEach(async () => {
  await Message.deleteMany({});
});

describe('Message schema', () => {
  it('requires roomId, senderUid, senderName, text and has timestamps', () => {
    const err = new Message({}).validateSync();
    expect(Object.keys(err.errors).sort()).toEqual(['roomId', 'senderName', 'senderUid', 'text']);
    expect(Message.schema.options.timestamps).toBe(true);
  });

  it('only accepts the two lab rooms and caps text at 500 characters', () => {
    const base = { senderUid: 'u', senderName: 'n', text: 'x' };
    expect(new Message({ ...base, roomId: 'random' }).validateSync().errors.roomId.kind).toBe('enum');
    expect(new Message({ ...base, roomId: 'hen-ho', text: 'a'.repeat(501) }).validateSync().errors.text.kind).toBe('maxlength');
  });
});

describe('verifyFirebaseToken middleware', () => {
  const run = async (header) => {
    const mw = createVerifyFirebaseToken(verifyIdToken);
    const req = { headers: header ? { authorization: header } : {} };
    const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
    const next = vi.fn();
    await mw(req, res, next);
    return { req, res, next };
  };

  it('401 Missing token without a Bearer header', async () => {
    const { res, next } = await run(undefined);
    expect(res).toMatchObject({ statusCode: 401, body: { error: 'Missing token' } });
    expect(next).not.toHaveBeenCalled();
  });

  it('401 Unauthorized for an invalid token', async () => {
    const { res, next } = await run('Bearer forged');
    expect(res).toMatchObject({ statusCode: 401, body: { error: 'Unauthorized' } });
    expect(next).not.toHaveBeenCalled();
  });

  it('attaches the decoded token and calls next for a valid token', async () => {
    const { req, next } = await run('Bearer good-token');
    expect(req.user.uid).toBe('uid-123');
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('Room messages API', () => {
  const url = '/api/v2/rooms/appeal-hub/messages';

  it('rejects writes without a valid token before touching MongoDB', async () => {
    await request(app).post(url).send({ text: 'hello' }).expect(401, { error: 'Missing token' });
    await request(app).post(url).set('Authorization', 'Bearer forged').send({ text: 'hello' }).expect(401);
    expect(await Message.countDocuments()).toBe(0);
  });

  it('takes sender identity from the verified token, never from the body', async () => {
    const res = await request(app)
      .post(url)
      .set(auth)
      .send({ text: '  Frame 1204 shows a 12 ms desync  ', senderUid: 'attacker', senderName: 'Admin', role: 'moderator' })
      .expect(201);
    expect(res.body).toMatchObject({ roomId: 'appeal-hub', senderUid: 'uid-123', senderName: 'Test Viewer', role: 'member', text: 'Frame 1204 shows a 12 ms desync' });
    expect(typeof res.body._id).toBe('string');
  });

  it('marks agent-drafted messages so humans can tell them apart', async () => {
    const res = await request(app).post(url).set(auth).send({ text: 'Drafted by my browser agent', via: 'agent' }).expect(201);
    expect(res.body.role).toBe('agent-assisted');
  });

  it('400 for empty/oversized text and 404 for unknown rooms', async () => {
    await request(app).post(url).set(auth).send({ text: '   ' }).expect(400);
    await request(app).post(url).set(auth).send({ text: 'a'.repeat(501) }).expect(400);
    await request(app).post(url).set(auth).send({ text: 42 }).expect(400);
    await request(app).post('/api/v2/rooms/nope/messages').set(auth).send({ text: 'hi' }).expect(404, { error: 'Unknown room' });
  });

  it('stores markup as plain text (rendering is escaped on the client)', async () => {
    const res = await request(app).post(url).set(auth).send({ text: '<img src=x onerror=alert(1)>' }).expect(201);
    expect(res.body.text).toBe('<img src=x onerror=alert(1)>');
  });

  it('GET returns only that room, oldest first', async () => {
    await request(app).post(url).set(auth).send({ text: 'first' });
    await request(app).post('/api/v2/rooms/hen-ho/messages').set(auth).send({ text: 'other room' });
    await request(app).post(url).set(auth).send({ text: 'second' });
    const res = await request(app).get(url).expect(200);
    expect(res.body.map((m) => m.text)).toEqual(['first', 'second']);
  });
});

describe('Change Stream → broadcaster', () => {
  it('broadcasts each inserted message once to room-<roomId> with a string _id', async () => {
    const trigger = vi.fn().mockResolvedValue(undefined);
    const stream = startMessageStream({ trigger }, { log: () => {} });
    await stream.ready;
    const doc = await Message.create({ roomId: 'hen-ho', senderUid: 'u', senderName: 'Khiem', text: 'tactical call' });
    await waitFor(() => trigger.mock.calls.length === 1);
    expect(trigger).toHaveBeenCalledWith('room-hen-ho', 'chat-message', expect.objectContaining({ _id: doc._id.toString(), text: 'tactical call', senderName: 'Khiem', roomId: 'hen-ho' }));
    await Message.updateOne({ _id: doc._id }, { text: 'edited' });
    await new Promise((r) => setTimeout(r, 300));
    expect(trigger).toHaveBeenCalledTimes(1); // updates are not re-broadcast
    await stream.close();
  });

  it('reopens the stream after an error instead of crashing', async () => {
    const trigger = vi.fn().mockResolvedValue(undefined);
    const log = vi.fn();
    const stream = startMessageStream({ trigger }, { log, retryMs: 50 });
    await stream.ready;
    stream.current().emit('error', new Error('simulated network blip'));
    await waitFor(() => stream.restarts === 1);
    await stream.ready;
    await Message.create({ roomId: 'appeal-hub', senderUid: 'u', senderName: 'n', text: 'after restart' });
    await waitFor(() => trigger.mock.calls.length === 1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('simulated network blip'));
    await stream.close();
  });
});

describe('Local Pusher-protocol relay', () => {
  it('speaks the pusher-js handshake, delivers to subscribers only and counts sockets', async () => {
    const relay = await createPusherRelay({ port: 0, key: 'test-key' });
    const ws = new WebSocket(`ws://127.0.0.1:${relay.port}/app/test-key?protocol=7&client=js&version=8`);
    const inbox = [];
    ws.on('message', (raw) => inbox.push(JSON.parse(raw)));
    await once(ws, 'open');
    await waitFor(() => inbox.length === 1);
    expect(inbox[0].event).toBe('pusher:connection_established');
    expect(JSON.parse(inbox[0].data)).toHaveProperty('socket_id');
    expect(relay.connectionCount()).toBe(1);

    ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel: 'room-hen-ho' } }));
    await waitFor(() => inbox.some((m) => m.event === 'pusher_internal:subscription_succeeded'));
    await relay.trigger('room-appeal-hub', 'chat-message', { text: 'not for me' });
    await relay.trigger('room-hen-ho', 'chat-message', { text: 'hello' });
    await waitFor(() => inbox.some((m) => m.event === 'chat-message'));
    const delivered = inbox.filter((m) => m.event === 'chat-message');
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({ channel: 'room-hen-ho' });
    expect(JSON.parse(delivered[0].data)).toEqual({ text: 'hello' });

    ws.send(JSON.stringify({ event: 'pusher:ping', data: {} }));
    await waitFor(() => inbox.some((m) => m.event === 'pusher:pong'));
    ws.close();
    await waitFor(() => relay.connectionCount() === 0);
    await relay.close();
  });

  it('rejects a connection with the wrong app key', async () => {
    const relay = await createPusherRelay({ port: 0, key: 'test-key' });
    const ws = new WebSocket(`ws://127.0.0.1:${relay.port}/app/wrong?protocol=7`);
    const [raw] = await once(ws, 'message');
    expect(JSON.parse(raw)).toMatchObject({ event: 'pusher:error' });
    await once(ws, 'close');
    await relay.close();
  });
});
