import { expect, test } from '@playwright/test';
import { pngBuffer, registerThroughDialog, watchConsole } from './helpers';

test.describe('Sprint 2 — signed direct media upload', () => {
  test('auth dialog: Zod errors, then register with Firebase (emulator) through the native dialog', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
    const dialog = page.getByRole('dialog', { name: 'Sign in' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Email').fill('not-an-email');
    await dialog.getByLabel('Password').fill('short');
    await dialog.getByRole('button', { name: 'Sign in' }).click();
    await expect(dialog.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.getByText('Enter a valid email address')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await registerThroughDialog(page, 'Dialog Tester');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('upload: sign → direct PUT to storage with progress → POST /posts; second tab receives the delta once', async ({ page, browser }) => {
    const consoleMessages = watchConsole(page);
    // Observer tab (anonymous) — must get the post over Pusher without refetching /posts.
    const observer = await (await browser.newContext()).newPage();
    const observerGets: string[] = [];
    observer.on('request', (r) => {
      if (r.method() === 'GET' && r.url().endsWith('/api/v2/posts')) observerGets.push(r.url());
    });
    await observer.goto('/');
    await expect(observer.getByRole('region', { name: 'Evidence feed' }).getByRole('article').first()).toBeVisible();

    await page.goto('/');
    await registerThroughDialog(page, 'Upload Tester');

    const caption = `E2E clip ${Date.now()}`;
    const signReq = page.waitForRequest((r) => r.url().endsWith('/api/v2/media/sign'));
    const putReq = page.waitForRequest((r) => r.method() === 'PUT' && r.url().startsWith('http://127.0.0.1:9000/'));
    const postRes = page.waitForResponse((r) => r.url().endsWith('/api/v2/posts') && r.request().method() === 'POST');

    await page.getByLabel('Caption').fill(caption);
    await page.getByLabel('Evidence image').setInputFiles({ name: 'round7.png', mimeType: 'image/png', buffer: pngBuffer(320, 200) });
    await expect(page.getByRole('img', { name: 'Preview of round7.png' })).toBeVisible();
    await page.getByRole('button', { name: 'Post evidence' }).click();

    const sign = await signReq;
    expect(sign.headers().authorization).toMatch(/^Bearer ey/);
    const put = await putReq;
    expect(put.headers()['content-type']).toBe('image/png');
    expect(put.headers().authorization).toBeUndefined(); // the bucket only trusts the signed URL
    expect(new URL(put.url()).searchParams.get('X-Amz-Expires')).toBe('120');
    expect((await postRes).status()).toBe(201);

    await expect(page.getByRole('status').filter({ hasText: 'Evidence posted.' })).toBeVisible();
    const myFeed = page.getByRole('region', { name: 'Evidence feed' });
    await expect(myFeed.getByRole('article').first()).toContainText(caption);
    await page.waitForTimeout(800); // allow the Pusher echo of our own post to arrive
    await expect(myFeed.getByText(caption)).toHaveCount(1);

    const theirFeed = observer.getByRole('region', { name: 'Evidence feed' });
    await expect(theirFeed.getByRole('article').first()).toContainText(caption);
    await expect(theirFeed.getByText(caption)).toHaveCount(1);
    await expect(observer.getByText('1 new post arrived live')).toBeVisible();
    expect(observerGets).toHaveLength(1);
    expect(consoleMessages).toEqual([]);
  });

  test('client tier rejects a > 5 MB file before any signature request', async ({ page }) => {
    const signRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().endsWith('/api/v2/media/sign')) signRequests.push(r.url());
    });
    await page.goto('/');
    await registerThroughDialog(page, 'Size Tester');
    await page.getByLabel('Caption').fill('too big');
    await page.getByLabel('Evidence image').setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.concat([pngBuffer(), Buffer.alloc(5 * 1024 * 1024)]) });
    await page.getByRole('button', { name: 'Post evidence' }).click();
    await expect(page.getByText('Image must be 5 MB or smaller')).toBeVisible();
    expect(signRequests).toEqual([]);
  });

  test('avatar upload sends the browser-built multipart FormData to the Multer route', async ({ page }) => {
    await page.goto('/');
    await registerThroughDialog(page, 'Avatar Tester');
    const avatarReq = page.waitForRequest((r) => r.url().endsWith('/api/v2/users/me/avatar'));
    await page.getByLabel('Profile avatar').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: pngBuffer(48, 48, [200, 60, 40]) });
    await page.getByRole('button', { name: 'Upload avatar' }).click();
    const req = await avatarReq;
    expect(req.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/);
    await expect(page.getByRole('img', { name: 'Your avatar' })).toBeVisible();
    await expect(page.getByText('Avatar updated.')).toBeVisible();
  });
});
