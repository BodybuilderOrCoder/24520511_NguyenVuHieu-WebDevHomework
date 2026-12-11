/* global window, document -- callbacks passed to page.evaluate / addInitScript run in the browser */
// `npm run evidence` — captures every artefact used in the evidence report from the REAL offline stack
// (built bundle). Run `npm run build` first. Nothing here is typed in by hand: each JSON is measured.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { URLS, exerciseDir, startStack } from './stack.mjs';

const out = path.join(exerciseDir, 'docs/evidence');
const dirs = { core: 'ex0-core', feed: 'sprint1-feed', upload: 'sprint2-upload', agent: 'sprint3-agent' };
for (const d of Object.values(dirs)) mkdirSync(path.join(out, d), { recursive: true });
const file = (dir, name) => path.join(out, dir, name);
const json = (dir, name, data) => writeFileSync(file(dir, name), `${JSON.stringify(data, null, 2)}\n`);
const channel = process.env.PW_CHANNEL ?? 'chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function emulatorUser(displayName) {
  const email = `evidence-${Date.now()}-${Math.round(Math.random() * 1e6)}@uit.test`;
  const res = await fetch(`${URLS.emulator}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // mcp-audit-allow: Firebase Auth Emulator test account, never a real credential
    body: JSON.stringify({ email, password: 'correct-horse-battery', displayName, returnSecureToken: true }),
  });
  return (await res.json()).idToken;
}

async function register(page, name) {
  await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /create an account/i }).click();
  await dialog.getByLabel('Display name').fill(name);
  await dialog.getByLabel('Email').fill(`ui-${Date.now()}@uit.test`);
  await dialog.getByLabel('Password').fill('correct-horse-battery');
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await page.getByText(`Signed in as ${name}`).waitFor();
}

const { makePng } = await import(pathToFileURL(path.join(exerciseDir, 'apps/api/src/lib/png.ts')).href);
const evidencePng = makePng(640, 400, (x, y) => [20 + Math.round((x / 640) * 120), 60 + Math.round((y / 400) * 80), 160 + ((x + y) % 48 === 0 ? 80 : 0)]);

const stack = await startStack({ web: 'preview' });
const browser = await chromium.launch(channel ? { channel } : {});
const summary = { generatedAt: new Date().toISOString() };
try {
  // ---------- Ex 0.1 / Sprint 1: feed, dialog, mobile ----------
  const consoleMessages = [];
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  desktop.on('console', (m) => ['error', 'warning'].includes(m.type()) && consoleMessages.push(`${m.type()}: ${m.text()}`));
  const sockets = [];
  desktop.on('websocket', (ws) => sockets.push(ws.url()));
  // Field-style Core Web Vitals from the page itself (Lighthouse in this harness does not report LCP).
  await desktop.addInitScript(() => {
    window.__vitals = { lcp: 0, cls: 0 };
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__vitals.lcp = Math.round(e.startTime);
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.__vitals.cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await desktop.goto(URLS.web);
  await desktop.getByRole('region', { name: 'Evidence feed' }).getByRole('article').first().waitFor();
  await sleep(1500);
  const vitals = await desktop.evaluate(() => ({ lcpMs: window.__vitals.lcp, cls: Number(window.__vitals.cls.toFixed(3)) }));
  await desktop.screenshot({ path: file(dirs.feed, 'feed-desktop-1440px.png'), fullPage: true });

  const like = desktop.getByRole('button', { name: /^Like evidence from/ }).first();
  await like.click();
  await desktop.getByRole('button', { name: /^Verify evidence from/ }).first().click();
  await like.scrollIntoViewIfNeeded();
  await desktop.getByRole('region', { name: 'Evidence feed' }).getByRole('article').first().screenshot({ path: file(dirs.feed, 'post-card-pressed.png') });

  await desktop.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
  const dialog = desktop.getByRole('dialog');
  await dialog.getByLabel('Email').fill('not-an-email');
  await dialog.getByLabel('Password').fill('short');
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await sleep(300);
  await desktop.screenshot({ path: file(dirs.core, 'auth-dialog-zod-errors.png') });
  const describedBy = await dialog.getByLabel('Email').evaluate((el) => ({ invalid: el.getAttribute('aria-invalid'), describedby: el.getAttribute('aria-describedby'), labelFor: document.querySelector(`label[for="${el.id}"]`)?.textContent }));
  await desktop.keyboard.press('Escape');

  const mobile = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await mobile.goto(URLS.web);
  await mobile.getByRole('region', { name: 'Evidence feed' }).getByRole('article').first().waitFor();
  await sleep(600);
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await mobile.screenshot({ path: file(dirs.feed, 'feed-mobile-375px.png'), fullPage: false });
  const minTarget = await mobile.evaluate(() =>
    Math.min(...[...document.querySelectorAll('button, a, input, textarea')].filter((el) => el.getBoundingClientRect().width > 0).map((el) => Math.min(el.getBoundingClientRect().width, el.getBoundingClientRect().height))),
  );
  await mobile.close();

  // ---------- Sprint 2: signed direct upload + live delta in a second context ----------
  const observer = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const observerPostGets = [];
  observer.on('request', (r) => r.method() === 'GET' && r.url().endsWith('/api/v2/posts') && observerPostGets.push(r.url()));
  await observer.goto(URLS.web);
  await observer.getByRole('region', { name: 'Evidence feed' }).getByRole('article').first().waitFor();

  const uploader = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  await uploader.goto(URLS.web);
  await register(uploader, 'Evidence Moderator');
  const network = [];
  uploader.on('requestfinished', async (req) => {
    const url = req.url();
    if (!/media\/sign|\/api\/v2\/posts|127\.0\.0\.1:9000/.test(url) || req.method() === 'OPTIONS') return;
    const res = await req.response();
    const u = new URL(url);
    network.push({
      method: req.method(),
      url: `${u.origin}${u.pathname}`,
      status: res?.status(),
      contentType: req.headers()['content-type'] ?? null,
      bearer: (req.headers().authorization ?? '').startsWith('Bearer '),
      signedQuery: u.searchParams.has('X-Amz-Signature') ? { expires: u.searchParams.get('X-Amz-Expires'), signedHeaders: u.searchParams.get('X-Amz-SignedHeaders') } : undefined,
    });
  });
  const caption = 'Round 9 spray pattern — uploaded straight to object storage with a 120 s signed URL.';
  await uploader.getByLabel('Caption').fill(caption);
  await uploader.getByLabel('Evidence image').setInputFiles({ name: 'round9.png', mimeType: 'image/png', buffer: evidencePng });
  await uploader.getByRole('img', { name: 'Preview of round9.png' }).waitFor();
  await uploader.getByRole('button', { name: 'Post evidence' }).click();
  await uploader.getByText('Evidence posted.').waitFor();
  await sleep(1200);
  await uploader.screenshot({ path: file(dirs.upload, 'upload-posted.png') });
  await observer.getByText('1 new post arrived live').waitFor();
  await observer.screenshot({ path: file(dirs.feed, 'live-delta-second-tab.png') });
  const uploaderCount = await uploader.getByText(caption).count();
  const observerCount = await observer.getByText(caption).count();

  const avatarReq = uploader.waitForRequest((r) => r.url().endsWith('/api/v2/users/me/avatar'));
  await uploader.getByLabel('Profile avatar').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: makePng(96, 96, [200, 70, 40]) });
  await uploader.getByRole('button', { name: 'Upload avatar' }).click();
  const avatarContentType = (await avatarReq).headers()['content-type'];
  await uploader.getByText('Avatar updated.').waitFor();
  await uploader.getByRole('region', { name: 'Your profile' }).screenshot({ path: file(dirs.upload, 'avatar-formdata.png') });

  json(dirs.upload, 'upload-network.json', { network, avatarContentType });
  json(dirs.feed, 'feed-checks.json', {
    consoleErrorsOrWarnings: consoleMessages,
    webVitalsDesktop: vitals,
    websocketsOpened: sockets.length,
    websocketUrls: sockets,
    mobileHorizontalOverflowPx: overflow,
    smallestInteractiveTargetPx: Math.round(minTarget),
    liveDelta: { uploaderCopies: uploaderCount, observerCopies: observerCount, observerGetPostsRequests: observerPostGets.length },
    authDialog: describedBy,
  });

  // ---------- Sprint 2 verification checklist against the running API / storage ----------
  const token = await emulatorUser('Guard Tester');
  const api = (p, init = {}) => fetch(`${URLS.api}${p}`, init);
  const sign = (body, t = token) => api('/api/v2/media/sign', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(body) });
  const png = makePng(8, 8, [1, 2, 3]);
  const okSignRes = await sign({ mimeType: 'image/png', size: png.length });
  const okSign = await okSignRes.json();
  const put = (body, type) => fetch(okSign.uploadUrl, { method: 'PUT', headers: { 'Content-Type': type }, body: new Uint8Array(body) });
  const avatarForm = new FormData();
  avatarForm.append('avatar', new Blob([Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64)])], { type: 'image/png' }), 'cat.png');
  const guards = [
    ['POST /media/sign without token', (await sign({ mimeType: 'image/png', size: 100 }, null)).status, 401],
    ['POST /media/sign forged token', (await sign({ mimeType: 'image/png', size: 100 }, 'forged.token')).status, 401],
    ['POST /media/sign size 5 MB + 1', (await sign({ mimeType: 'image/png', size: 5 * 1024 * 1024 + 1 })).status, 400],
    ['POST /media/sign image/svg+xml', (await sign({ mimeType: 'image/svg+xml', size: 100 })).status, 400],
    ['POST /media/sign valid png', okSignRes.status, 200],
    ['PUT signed URL with Content-Type text/html', (await put(png, 'text/html')).status, 403],
    ['PUT signed URL with a larger body', (await put(Buffer.concat([png, png]), 'image/png')).status, 403],
    ['PUT signed URL exactly as signed', (await put(png, 'image/png')).status, 200],
    ['POST /posts without token', (await api('/api/v2/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401],
    ['POST /posts foreign mediaUrl', (await api('/api/v2/posts', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ caption: 'x', mediaUrl: 'https://evil.example/x.png' }) })).status, 400],
    ['POST /users/me/avatar executable renamed .png', (await api('/api/v2/users/me/avatar', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: avatarForm })).status, 400],
  ].map(([check, actual, expected]) => ({ check, expected, actual, pass: actual === expected }));
  json(dirs.upload, 'api-guards.json', { signedUrlExpiresIn: okSign.expiresIn, signedHeaders: new URL(okSign.uploadUrl).searchParams.get('X-Amz-SignedHeaders'), guards });

  // ---------- Sprint 3: Playwright MCP snapshot of the live feed ----------
  const { playwrightMcpSnapshot } = await import(pathToFileURL(path.join(exerciseDir, 'packages/qa-agent/src/playwrightMcpAudit.ts')).href);
  const snap = await playwrightMcpSnapshot(URLS.web);
  writeFileSync(file(dirs.agent, 'playwright-mcp-snapshot.yml'), snap.snapshot);
  json(dirs.agent, 'playwright-mcp-report.json', { url: URLS.web, toolsExposed: snap.toolNames.length, toolsUsed: ['browser_navigate', 'browser_wait_for', 'browser_snapshot'], report: snap.report });

  // ---------- Sprint 3: custom MCP server tools on the real repo and on planted defects ----------
  const { connectAuditServer } = await import(pathToFileURL(path.join(exerciseDir, 'packages/qa-agent/src/mcpTools.ts')).href);
  const { makeFixtureRoot } = await import(pathToFileURL(path.join(exerciseDir, 'packages/mcp-audit-server/test/planted.ts')).href);
  const callAll = async (root, calls) => {
    const client = await connectAuditServer(root);
    try {
      const results = [];
      for (const [name, dir] of calls) {
        const r = await client.callTool({ name, arguments: { dir } });
        results.push({ tool: name, dir, isError: r.isError === true, text: r.content?.[0]?.text, structuredContent: r.structuredContent ?? null });
      }
      return results;
    } finally {
      await client.close();
    }
  };
  const repoRuns = await callAll(exerciseDir, [
    ['check_env_leaks', '.'],
    ['check_env_leaks', 'apps/web/dist'],
    ['audit_wcag_buttons', 'apps/web/src'],
  ]);
  const plantedRoot = await makeFixtureRoot();
  const plantedRuns = await callAll(plantedRoot, [
    ['check_env_leaks', 'planted'],
    ['audit_wcag_buttons', 'planted'],
    ['check_env_leaks', '../../..'],
  ]);
  rmSync(plantedRoot, { recursive: true, force: true });
  json(dirs.agent, 'mcp-tool-results.json', { repository: repoRuns, plantedDefects: plantedRuns });

  const { startHttpServer } = await import(pathToFileURL(path.join(exerciseDir, 'packages/mcp-audit-server/src/http.ts')).href);
  const http = await startHttpServer({ port: 0, root: exerciseDir });
  const mcpUrl = `http://127.0.0.1:${http.address.port}/mcp`;
  const rpc = (origin) =>
    fetch(mcpUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(origin ? { Origin: origin } : {}) }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' });
  const httpChecks = { boundAddress: http.address.address, foreignOrigin: (await rpc('https://evil.example')).status, localhostOrigin: (await rpc('http://localhost:5173')).status };
  await http.close();
  json(dirs.agent, 'mcp-http-security.json', httpChecks);

  // ---------- Sprint 3: bounded, approval-gated QA agent (offline scripted model) ----------
  for (const mode of ['deny', 'approve']) {
    const r = spawnSync(process.execPath, ['--env-file-if-exists=../../.env', 'src/run.ts', `--${mode}`, '--evidence', `docs/evidence/${dirs.agent}/qa-agent-${mode === 'deny' ? 'denied' : 'approved'}.json`], {
      cwd: path.join(exerciseDir, 'packages/qa-agent'),
      encoding: 'utf8',
    });
    writeFileSync(file(dirs.agent, `qa-agent-${mode === 'deny' ? 'denied' : 'approved'}.log`), r.stdout + r.stderr);
  }

  // ---------- Lighthouse (DevTools awareness tier) via the chrome-devtools-mcp bundle, when present ----------
  const bundle =
    process.env.PUPPETEER_BUNDLE ?? 'C:/Users/hieu0/AppData/Local/npm-cache/_npx/15c61037b1978c83/node_modules/chrome-devtools-mcp/build/src/third_party/index.js';
  if (existsSync(bundle)) {
    const { puppeteer, lighthouseNavigation, generateReport } = await import(pathToFileURL(bundle).href);
    const pb = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
    try {
      const rows = [];
      for (const formFactor of ['desktop', 'mobile']) {
        const lhPage = await pb.newPage();
        const { lhr } = await lighthouseNavigation(lhPage, URLS.web, {
          onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
          formFactor,
          screenEmulation: formFactor === 'desktop' ? { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false } : { mobile: true, width: 375, height: 812, deviceScaleFactor: 2, disabled: false },
          throttlingMethod: 'provided',
        });
        await lhPage.close();
        const score = (k) => Math.round((lhr.categories[k]?.score ?? 0) * 100);
        rows.push({
          formFactor,
          performance: score('performance'),
          accessibility: score('accessibility'),
          bestPractices: score('best-practices'),
          seo: score('seo'),
          lcpMs: lhr.audits['largest-contentful-paint']?.numericValue ? Math.round(lhr.audits['largest-contentful-paint'].numericValue) : null,
          cls: Number((lhr.audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(3)),
          tbtMs: Math.round(lhr.audits['total-blocking-time']?.numericValue ?? 0),
          failedAudits: Object.values(lhr.audits).filter((a) => a.score === 0).map((a) => a.id),
        });
        if (formFactor === 'desktop') {
          const htmlPath = path.join(tmpdir(), 'lab6-lighthouse.html');
          writeFileSync(htmlPath, await generateReport(lhr, 'html'));
          const reportPage = await pb.newPage();
          await reportPage.setViewport({ width: 1280, height: 960 });
          await reportPage.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle0' });
          await reportPage.screenshot({ path: file(dirs.feed, 'lighthouse-desktop.png') });
          await reportPage.close();
        }
      }
      json(dirs.feed, 'lighthouse-summary.json', { url: URLS.web, throttling: 'provided (local, unthrottled)', rows });
      summary.lighthouse = rows.map(({ failedAudits: _f, ...r }) => r);
    } finally {
      await pb.close();
    }
  } else {
    summary.lighthouse = 'not run: chrome-devtools-mcp bundle not found (set PUPPETEER_BUNDLE)';
  }
  summary.webVitalsDesktop = vitals;
  summary.guardsPassed = guards.filter((g) => g.pass).length;
  summary.guardsTotal = guards.length;
  summary.snapshot = snap.report;
  summary.httpChecks = httpChecks;
  json('.', 'summary.json', summary);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
  stack.stop();
}
