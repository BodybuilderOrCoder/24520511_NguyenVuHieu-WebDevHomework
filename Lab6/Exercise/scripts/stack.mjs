// Shared process launcher for `npm run dev`, the Playwright webServer and the evidence scripts.
// Offline stack: Firebase Auth Emulator (demo-lab6, no real keys) · API on an in-memory replica set with
// the local object store + Pusher relay · the web app (vite dev, or vite preview of the built bundle).
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const exerciseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const URLS = { web: 'http://localhost:5173', api: 'http://localhost:3001', emulator: 'http://127.0.0.1:9099', storage: 'http://127.0.0.1:9000' };

// `firebase` CLI: FIREBASE_BIN for a local install, otherwise npx downloads firebase-tools.
const FIREBASE = process.env.FIREBASE_BIN ? `"${process.env.FIREBASE_BIN}"` : 'npx --yes firebase-tools@15';

function start(name, command, cwd, readyText, env = {}) {
  const child = spawn(command, { cwd, shell: true, env: { ...process.env, ...env } });
  let output = '';
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout starting ${name}\n${output}`)), 240_000);
    const onData = (chunk) => {
      output += chunk;
      if (process.env.STACK_VERBOSE) process.stdout.write(`[${name}] ${chunk}`);
      if (output.includes(readyText)) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', (code) => reject(new Error(`${name} exited with ${code}\n${output}`)));
  });
  return { name, child, ready, log: () => output };
}

const kill = (child) => {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  else child.kill('SIGTERM');
};

/** @param {{ web?: 'dev' | 'preview' }} options */
export async function startStack({ web = 'dev' } = {}) {
  const apiEnv = { FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099', FIREBASE_PROJECT_ID: 'demo-lab6' };
  const procs = [
    start('auth-emulator', `${FIREBASE} emulators:start --only auth --project demo-lab6`, exerciseDir, 'All emulators ready'),
    start('api', 'node --env-file-if-exists=../../.env scripts/dev-memory.ts', path.join(exerciseDir, 'apps/api'), 'API listening', apiEnv),
  ];
  try {
    await Promise.all(procs.map((p) => p.ready));
    // The web server starts last, so "web answers on :5173" implies the whole stack is ready
    // (Playwright's webServer only waits for one URL).
    const webProc = start('web', web === 'preview' ? 'npx vite preview' : 'npx vite', path.join(exerciseDir, 'apps/web'), '5173');
    procs.push(webProc);
    await webProc.ready;
  } catch (err) {
    procs.forEach((p) => kill(p.child));
    throw err;
  }
  return { procs, stop: () => procs.forEach((p) => kill(p.child)) };
}
