import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startObjectStoreEmulator, type ObjectStoreEmulator } from '../src/storage/emulator.ts';
import { createObjectStorage, type ObjectStorage } from '../src/storage/objectStorage.ts';

const credentials = { accessKeyId: 'test-access', secretAccessKey: 'test-secret' };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5, 6]);

let emulator: ObjectStoreEmulator;
let storage: ObjectStorage;

beforeAll(async () => {
  emulator = await startObjectStoreEmulator({ port: 0, bucket: 'evidence', credentials, allowedOrigin: 'http://localhost:5173' });
  storage = createObjectStorage({
    endpoint: emulator.endpoint,
    bucket: 'evidence',
    cdnBaseUrl: `${emulator.endpoint}/evidence`,
    credentials,
  });
});
afterAll(() => emulator.close());

const put = (url: string, body: Buffer, contentType: string) =>
  fetch(url, { method: 'PUT', headers: { 'Content-Type': contentType }, body });

describe('presigned PUT (Ex 1.1 direct binary transport)', () => {
  it('binds Content-Type, Content-Length and a 120 s expiry into the signed URL', async () => {
    const { uploadUrl, expiresIn } = await storage.presignPut({ key: 'evidence/u1/a.png', contentType: 'image/png', contentLength: PNG.length });
    const query = new URL(uploadUrl).searchParams;
    expect(expiresIn).toBe(120);
    expect(query.get('X-Amz-Expires')).toBe('120');
    expect(query.get('X-Amz-SignedHeaders')?.split(';')).toEqual(expect.arrayContaining(['content-type', 'host']));
    expect(uploadUrl).not.toContain('test-secret');
  });

  it('accepts the exact signed upload and serves it publicly (CDN role) with Range support', async () => {
    const key = 'evidence/u1/ok.png';
    const { uploadUrl } = await storage.presignPut({ key, contentType: 'image/png', contentLength: PNG.length });
    expect((await put(uploadUrl, PNG, 'image/png')).status).toBe(200);

    const res = await fetch(storage.publicUrl(key));
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(Buffer.from(await res.arrayBuffer())).toEqual(PNG);
    expect(await storage.readPrefix(key, 8)).toEqual(PNG.subarray(0, 8));
  });

  it('rejects a different Content-Type than the one signed (403)', async () => {
    const { uploadUrl } = await storage.presignPut({ key: 'evidence/u1/x.png', contentType: 'image/png', contentLength: PNG.length });
    const res = await put(uploadUrl, PNG, 'text/html');
    expect(res.status).toBe(403);
    expect(await res.text()).toContain('SignatureDoesNotMatch');
  });

  it('rejects a body larger than the signed Content-Length (403)', async () => {
    const { uploadUrl } = await storage.presignPut({ key: 'evidence/u1/big.png', contentType: 'image/png', contentLength: 4 });
    expect((await put(uploadUrl, PNG, 'image/png')).status).toBe(403);
  });

  it('rejects a tampered key or signature (403) and an unsigned PUT (403)', async () => {
    const { uploadUrl } = await storage.presignPut({ key: 'evidence/u1/a.png', contentType: 'image/png', contentLength: PNG.length });
    expect((await put(uploadUrl.replace('/u1/a.png', '/u2/a.png'), PNG, 'image/png')).status).toBe(403);
    expect((await put(uploadUrl.replace(/X-Amz-Signature=[0-9a-f]{4}/, 'X-Amz-Signature=0000'), PNG, 'image/png')).status).toBe(403);
    expect((await put(`${emulator.endpoint}/evidence/evidence/u1/free.png`, PNG, 'image/png')).status).toBe(403);
  });

  it('rejects an expired URL (403 Request has expired)', async () => {
    const { uploadUrl } = await storage.presignPut({ key: 'evidence/u1/old.png', contentType: 'image/png', contentLength: PNG.length });
    emulator.advanceClock(121_000);
    try {
      const res = await put(uploadUrl, PNG, 'image/png');
      expect(res.status).toBe(403);
      expect(await res.text()).toContain('Request has expired');
    } finally {
      emulator.advanceClock(-121_000);
    }
  });

  it('answers the browser CORS preflight only for the allowed web origin', async () => {
    const ok = await fetch(`${emulator.endpoint}/evidence/evidence/u1/a.png`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'content-type' },
    });
    expect(ok.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    const evil = await fetch(`${emulator.endpoint}/evidence/evidence/u1/a.png`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'PUT' },
    });
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('maps CDN URLs back to keys and refuses foreign URLs', () => {
    expect(storage.keyFromPublicUrl(storage.publicUrl('evidence/u1/a.png'))).toBe('evidence/u1/a.png');
    expect(storage.keyFromPublicUrl('https://evil.example/evidence/u1/a.png')).toBeNull();
    expect(storage.keyFromPublicUrl(`${storage.publicUrl('evidence/u1/')}../../x.png`)).toBeNull();
  });

  it('server-side putObject (avatar proxy) goes through the same signature check', async () => {
    await storage.putObject('avatars/u1.png', PNG, 'image/png');
    expect(await storage.readPrefix('avatars/u1.png', 4)).toEqual(PNG.subarray(0, 4));
  });
});
