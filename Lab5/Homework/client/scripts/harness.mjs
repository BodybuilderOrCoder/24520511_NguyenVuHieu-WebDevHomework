// Shared process harness for verify-hw.mjs, verify-prod.mjs and evidence-hw.mjs.
// Starts: Firebase Auth Emulator (demo-lab5, no real keys) · API on an in-memory replica set · vite preview
// (or, in production mode, the API serving client/dist itself).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const homeworkDir = path.resolve(clientDir, '..');
export const serverDir = path.join(homeworkDir, 'server');
export const docsDir = path.join(homeworkDir, 'docs');

export const APP = 'http://localhost:5173';
export const API = 'http://localhost:3001';
export const EMULATOR = 'http://127.0.0.1:9099';

const PUPPETEER_BUNDLE =
  process.env.PUPPETEER_BUNDLE ??
  'C:/Users/hieu0/AppData/Local/npm-cache/_npx/15c61037b1978c83/node_modules/chrome-devtools-mcp/build/src/third_party/index.js';
export const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
if (!existsSync(PUPPETEER_BUNDLE)) throw new Error(`Puppeteer bundle not found: ${PUPPETEER_BUNDLE}`);
export const { puppeteer, lighthouseNavigation, generateReport } = await import(pathToFileURL(PUPPETEER_BUNDLE).href);

// `firebase` CLI: set FIREBASE_BIN to a local install, otherwise npx downloads firebase-tools.
const FIREBASE = process.env.FIREBASE_BIN ? `"${process.env.FIREBASE_BIN}"` : 'npx --yes firebase-tools@15';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function start(command, cwd, readyText, env = {}) {
  const child = spawn(command, { cwd, shell: true, env: { ...process.env, ...env } });
  let output = '';
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout: ${command}\n${output}`)), 180_000);
    const onData = (chunk) => {
      output += chunk;
      if (output.includes(readyText)) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
  });
  return { child, ready, log: () => output };
}

const kill = (child) => {
  if (child && child.exitCode === null) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
};

/** Builds the client. `sameOrigin` = production build (empty VITE_API_URL, the API serves it). */
export function buildClient({ sameOrigin = false } = {}) {
  const env = { ...process.env, ...(sameOrigin && { VITE_API_URL: '' }) };
  const res = spawnSync('npx vite build', { cwd: clientDir, shell: true, env, encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`vite build failed\n${res.stdout}\n${res.stderr}`);
}

/**
 * Starts every process and resolves when all report ready.
 * @param {{ production?: boolean, apiEnv?: Record<string, string> }} [options]
 *   production: no vite preview; the API serves client/dist on :3001 with helmet's CSP (HW3 deploy mode).
 */
export async function startStack({ production = false, apiEnv = {} } = {}) {
  const env = {
    FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    FIREBASE_PROJECT_ID: 'demo-lab5',
    ...(production && { SERVE_CLIENT: '1', NODE_ENV: 'production', VITE_API_URL: '' }),
    ...apiEnv,
  };
  const procs = {
    emulator: start(`${FIREBASE} emulators:start --only auth --project demo-lab5`, homeworkDir, 'All emulators ready'),
    api: start('node --env-file-if-exists=../.env scripts/dev-memory.mjs', serverDir, 'API listening', env),
    ...(!production && { web: start('npx vite preview', clientDir, '5173') }),
  };
  await Promise.all(Object.values(procs).map((p) => p.ready));
  return {
    procs,
    stop: () => Object.values(procs).forEach((p) => kill(p.child)),
  };
}

/** Creates a Google-provider user in the Auth Emulator and returns its ID token (REST, no browser). */
let tokenCounter = 0;
export async function emulatorIdToken(name = 'Burst Bot') {
  tokenCounter += 1;
  const sub = `burst-${Date.now()}-${tokenCounter}`;
  const res = await fetch(`${EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestUri: 'http://localhost',
      returnSecureToken: true,
      postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub, email: `${sub}@example.com`, name, email_verified: true }))}&providerId=google.com`,
    }),
  });
  const body = await res.json();
  if (!body.idToken) throw new Error(`Emulator sign-in failed: ${JSON.stringify(body)}`);
  return body.idToken;
}

/**
 * Completes signInWithPopup against the Auth Emulator's fake Google account chooser.
 * @param {import('puppeteer').Browser} browser
 */
export async function signInThroughEmulatorPopup(browser, page, displayName = 'Lab5 Viewer') {
  const popupTarget = browser.waitForTarget((t) => t.opener() === page.target(), { timeout: 15_000 });
  await page.click('.app-header .auth-bar button');
  const popup = await (await popupTarget).page();
  // The widget's Material buttons ignore Puppeteer's coordinate clicks, so click through the DOM.
  const domClick = (selector) => popup.$eval(selector, (el) => el.click());
  await popup.waitForSelector('#add-account-button', { visible: true, timeout: 15_000 });
  // The button is visible before the widget script binds its handler: retry until the form opens.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await domClick('#add-account-button');
    const opened = await popup.$eval('#autogen-button', (el) => el.offsetHeight > 0);
    if (opened) break;
    await sleep(500);
  }
  await popup.waitForSelector('#autogen-button', { visible: true, timeout: 5_000 });
  await domClick('#autogen-button');
  await popup.evaluate((name) => {
    const field = document.querySelector('#display-name-input input, input#display-name-input');
    field.value = name;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }, displayName);
  await domClick('#sign-in');
}
