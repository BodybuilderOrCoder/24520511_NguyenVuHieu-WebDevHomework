import { expect, test } from '@playwright/test';
import { API, emulatorUser, pngBuffer } from './helpers';

test.describe('Sprint 2 verification checklist against the running API + storage', () => {
  test('401 without / with a forged Firebase Bearer token', async ({ request }) => {
    const body = { mimeType: 'image/png', size: 1000 };
    expect((await request.post(`${API}/api/v2/media/sign`, { data: body })).status()).toBe(401);
    expect((await request.post(`${API}/api/v2/media/sign`, { data: body, headers: { Authorization: 'Bearer forged.token.value' } })).status()).toBe(401);
    expect((await request.post(`${API}/api/v2/posts`, { data: { caption: 'x', mediaUrl: 'http://x/y.png' } })).status()).toBe(401);
  });

  test('400 for > 5 MB or a MIME outside jpeg/png/webp; 200 with a 120 s URL otherwise', async ({ request }) => {
    const { idToken } = await emulatorUser();
    const headers = { Authorization: `Bearer ${idToken}` };
    expect((await request.post(`${API}/api/v2/media/sign`, { headers, data: { mimeType: 'image/png', size: 5 * 1024 * 1024 + 1 } })).status()).toBe(400);
    expect((await request.post(`${API}/api/v2/media/sign`, { headers, data: { mimeType: 'image/svg+xml', size: 100 } })).status()).toBe(400);
    const ok = await request.post(`${API}/api/v2/media/sign`, { headers, data: { mimeType: 'image/png', size: 100 } });
    expect(ok.status()).toBe(200);
    const { uploadUrl } = (await ok.json()) as { uploadUrl: string };
    expect(new URL(uploadUrl).searchParams.get('X-Amz-Expires')).toBe('120');
  });

  test('object store refuses a PUT whose Content-Type or body differs from what was signed', async ({ request }) => {
    const { idToken } = await emulatorUser();
    const png = pngBuffer();
    const sign = await request.post(`${API}/api/v2/media/sign`, { headers: { Authorization: `Bearer ${idToken}` }, data: { mimeType: 'image/png', size: png.length } });
    const { uploadUrl } = (await sign.json()) as { uploadUrl: string };
    const wrongType = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'text/html' }, body: new Uint8Array(png) });
    expect(wrongType.status).toBe(403);
    const bigger = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: new Uint8Array(Buffer.concat([png, png])) });
    expect(bigger.status).toBe(403);
    const exact = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: new Uint8Array(png) });
    expect(exact.status).toBe(200);
  });

  test('avatar route rejects an executable renamed to .png (magic bytes)', async ({ request }) => {
    const { idToken } = await emulatorUser();
    const res = await request.post(`${API}/api/v2/users/me/avatar`, {
      headers: { Authorization: `Bearer ${idToken}` },
      multipart: { avatar: { name: 'cat.png', mimeType: 'image/png', buffer: Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64)]) } },
    });
    expect(res.status()).toBe(400);
  });
});
