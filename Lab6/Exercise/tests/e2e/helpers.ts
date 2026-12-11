import { crc32, deflateSync } from 'node:zlib';
import type { Page } from '@playwright/test';

export const API = 'http://localhost:3001';
export const EMULATOR = 'http://127.0.0.1:9099';

/** Small valid RGB PNG generated in memory (no binary fixtures in Git). */
export function pngBuffer(width = 64, height = 40, rgb: [number, number, number] = [30, 110, 200]): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) raw.set(rgb, y * (width * 3 + 1) + 1 + x * 3);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Creates an email/password user in the Auth Emulator over REST and returns its ID token. */
export async function emulatorUser(displayName = 'E2E Bot') {
  const email = `e2e-${Date.now()}-${Math.round(Math.random() * 1e6)}@uit.test`;
  // mcp-audit-allow: Firebase Auth Emulator test account, never a real credential
  const password = 'correct-horse-battery';
  const signUp = await fetch(`${EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, displayName, returnSecureToken: true }),
  });
  const body = (await signUp.json()) as { idToken?: string; error?: unknown };
  if (!body.idToken) throw new Error(`Emulator sign-up failed: ${JSON.stringify(body)}`);
  return { email, password, idToken: body.idToken };
}

/** Records console errors / warnings and uncaught page errors (zero-warning contract). */
export function watchConsole(page: Page) {
  const messages: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') messages.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => messages.push(`pageerror: ${err.message}`));
  return messages;
}

export async function registerThroughDialog(page: Page, name: string) {
  const email = `ui-${Date.now()}-${Math.round(Math.random() * 1e6)}@uit.test`;
  await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /create an account/i }).click();
  await dialog.getByLabel('Display name').fill(name);
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill('correct-horse-battery');
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await page.getByText(`Signed in as ${name}`).waitFor();
  return email;
}
