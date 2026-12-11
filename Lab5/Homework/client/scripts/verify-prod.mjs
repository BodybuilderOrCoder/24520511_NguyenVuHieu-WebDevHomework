// HW3 deploy readiness: the same build a host like Render would run. The API serves client/dist itself
// (same origin, empty VITE_API_URL) with helmet's CSP, then headless Chrome signs in, chats and reads.
// Run from client/: `npm run verify:prod`. Writes ../docs/verification-prod.json.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { API, buildClient, CHROME, clientDir, docsDir, puppeteer, serverDir, signInThroughEmulatorPopup, sleep, startStack } from './harness.mjs';

const report = { generatedAt: new Date().toISOString(), mode: 'production (API serves client/dist)', checks: [], console: [], cspViolations: [] };
const check = (id, name, passed, details = {}) => {
  report.checks.push({ id, name, passed: Boolean(passed), ...details });
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${id} ${name}${Object.keys(details).length ? `  ${JSON.stringify(details)}` : ''}`);
};

// P-0: the production server refuses to start without its secrets (no silent insecure default).
const refuse = spawnSync(process.execPath, ['server.js'], { cwd: serverDir, env: { PATH: process.env.PATH, MONGODB_URI: 'mongodb://127.0.0.1:1/x' }, encoding: 'utf8' });
check('P-0', 'server exits with a clear error when VOTER_HASH_SECRET is missing', refuse.status !== 0 && refuse.stderr.includes('VOTER_HASH_SECRET missing'), { exitCode: refuse.status });

buildClient({ sameOrigin: true });
const bundle = readdirSync(path.join(clientDir, 'dist', 'assets'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => readFileSync(path.join(clientDir, 'dist', 'assets', f), 'utf8'))
  .join('\n');
check('P-1', 'production bundle calls the API on its own origin (no localhost:3001) and holds no server secret', !bundle.includes('localhost:3001') && !bundle.includes('local-dev-only-change-me'));

const stack = await startStack({ production: true });
let browser;
try {
  const home = await fetch(`${API}/`);
  const asset = (await home.clone().text()).match(/\/assets\/index-[\w-]+\.js/)?.[0];
  const assetRes = await fetch(`${API}${asset}`);
  const headers = {
    csp: home.headers.get('content-security-policy'),
    coop: home.headers.get('cross-origin-opener-policy'),
    nosniff: home.headers.get('x-content-type-options'),
    indexCache: home.headers.get('cache-control'),
    assetCache: assetRes.headers.get('cache-control'),
  };
  check('P-2', 'API serves index.html with CSP, COOP same-origin-allow-popups, nosniff; hashed assets immutable', home.status === 200 && headers.csp.includes("default-src 'self'") && headers.csp.includes("frame-ancestors 'none'") && headers.coop === 'same-origin-allow-popups' && headers.nosniff === 'nosniff' && /no-cache/.test(headers.indexCache) && /immutable/.test(headers.assetCache), headers);

  const deep = await fetch(`${API}/some/client/route?tab=case`);
  const llms = await fetch(`${API}/llms.txt`);
  const apiMiss = await fetch(`${API}/api/v2/nope`);
  check('P-3', 'SPA fallback for client routes, static llms.txt, JSON 404 for unknown API routes', deep.status === 200 && (await deep.text()).includes('id="root"') && llms.status === 200 && apiMiss.status === 404 && (await apiMiss.json()).error === 'Not found');

  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument(() => {
    window.cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) => window.cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  page.on('console', (msg) => ['error', 'warn', 'warning'].includes(msg.type()) && report.console.push(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', (err) => report.console.push(`[pageerror] ${err.message}`));

  for (const tab of ['evidence', 'reels', 'case']) {
    await page.goto(`${API}/?tab=${tab}`, { waitUntil: 'networkidle0' });
    await sleep(300);
  }
  const reelCards = await page.evaluate(() => document.querySelectorAll('.reel-card, .case-card').length);
  await page.goto(`${API}/?tab=chat`, { waitUntil: 'networkidle0' });
  await signInThroughEmulatorPopup(browser, page, 'Prod Viewer');
  await page.waitForFunction(() => document.querySelector('.app-header .auth-bar')?.textContent.includes('Signed in as Prod Viewer'), { timeout: 15_000, polling: 100 });
  check('P-4', 'Firebase signInWithPopup works under the CSP and COOP of the production server', true, { panelsRendered: reelCards });

  await page.waitForSelector('.composer textarea:not([disabled])');
  await page.type('.composer textarea', 'Production build: message through the Change Stream');
  await page.click('.chat-send-btn');
  await page.waitForFunction(() => [...document.querySelectorAll('.chat-bubble')].some((b) => b.textContent === 'Production build: message through the Change Stream'), { timeout: 10_000, polling: 100 });
  check('P-5', 'same-origin POST + WebSocket push work in production mode', true);

  report.cspViolations = await page.evaluate(() => window.cspViolations);
  check('P-6', 'zero CSP violations and zero console errors/warnings across all 4 tabs', report.cspViolations.length === 0 && report.console.length === 0, { cspViolations: report.cspViolations, console: report.console });
} finally {
  await browser?.close();
  stack.stop();
}

writeFileSync(path.join(docsDir, 'verification-prod.json'), JSON.stringify(report, null, 2));
const failed = report.checks.filter((c) => !c.passed);
console.log(`\n${report.checks.length - failed.length}/${report.checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
