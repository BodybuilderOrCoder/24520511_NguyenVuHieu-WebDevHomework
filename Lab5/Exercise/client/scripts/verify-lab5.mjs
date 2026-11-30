// End-to-end verification of the Lab 5 verification contract in headless Chrome (Puppeteer + CDP).
// Run from client/: `npm run build && npm run verify`. Writes ../docs/verification.json and evidence images.
// Needs Google Chrome, the Puppeteer bundle path (see harness.mjs) and firebase-tools (FIREBASE_BIN or npx).
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { API, APP, CHROME, docsDir, emulatorIdToken, puppeteer, signInThroughEmulatorPopup, sleep, startStack } from './harness.mjs';

const evidence = (sprint) => {
  const dir = path.join(docsDir, 'evidence', sprint);
  mkdirSync(dir, { recursive: true });
  return dir;
};

const report = { generatedAt: new Date().toISOString(), chrome: null, checks: [], console: [] };
const check = (id, name, passed, details = {}) => {
  report.checks.push({ id, name, passed: Boolean(passed), ...details });
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${id} ${name}${Object.keys(details).length ? `  ${JSON.stringify(details)}` : ''}`);
};

// Test agent harness: Chrome stable has no modelContext, so we provide the W3C-draft shape
// (registerTool + unregisterTool + AbortSignal) and act as the "browser agent" ourselves.
const AGENT_HARNESS = () => {
  window.labAgent = { tools: new Map(), log: [] };
  Object.defineProperty(navigator, 'modelContext', {
    configurable: true,
    value: {
      registerTool(tool, options = {}) {
        if (window.labAgent.tools.has(tool.name)) throw new Error(`duplicate ${tool.name}`);
        window.labAgent.tools.set(tool.name, tool);
        window.labAgent.log.push(`register:${tool.name}`);
        options.signal?.addEventListener('abort', () => {
          window.labAgent.tools.delete(tool.name);
          window.labAgent.log.push(`abort:${tool.name}`);
        });
      },
      unregisterTool(name) {
        window.labAgent.tools.delete(name);
        window.labAgent.log.push(`unregister:${name}`);
      },
    },
  });
};

/** Tracks WebSockets of one page through the DevTools protocol (what the Network → WS panel shows). */
async function trackSockets(page) {
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  const sockets = new Map();
  cdp.on('Network.webSocketCreated', ({ requestId, url }) => sockets.set(requestId, { url, open: true, framesIn: 0, createdAt: Date.now() }));
  cdp.on('Network.webSocketClosed', ({ requestId }) => sockets.get(requestId) && (sockets.get(requestId).open = false));
  cdp.on('Network.webSocketFrameReceived', ({ requestId }) => sockets.get(requestId) && (sockets.get(requestId).framesIn += 1));
  return {
    all: () => [...sockets.values()],
    active: () => [...sockets.values()].filter((s) => s.open),
  };
}

const textCount = (page, selector) => page.$$eval(selector, (els) => els.length);
const waitText = (page, text, timeout = 10_000) =>
  page.waitForFunction((t) => document.body.innerText.includes(t), { timeout, polling: 100 }, text);

const stack = await startStack();
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });
  report.chrome = await browser.version();
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument(AGENT_HARNESS);
  page.on('console', (msg) => {
    if (['error', 'warn', 'warning'].includes(msg.type())) report.console.push(`[${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => report.console.push(`[pageerror] ${err.message}`));
  const posts = [];
  page.on('request', (req) => req.method() === 'POST' && req.url().includes('/messages') && posts.push(req.url()));

  // ---------------- Sprint 1: split context + derived pagination ----------------
  await page.goto(APP, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.evidence-card');
  check('S1-1', 'evidence grid renders page 1 of 3 with 6 cards', (await textCount(page, '.evidence-card')) === 6 && (await waitText(page, 'Page 1 of 3')));
  await page.click('button[aria-label="Next page"]');
  await waitText(page, 'Page 2 of 3');
  const [tanvuu] = await page.$$('xpath/.//nav[@aria-label="Filter by player"]//button[normalize-space()="TanVuu"]');
  await tanvuu.click();
  await waitText(page, 'Page 1 of 2');
  const tags = await page.$$eval('.evidence-card .tag', (els) => [...new Set(els.map((e) => e.textContent))]);
  check('S1-2', 'filter resets to page 1 and only TanVuu clips remain (derived in render)', tags.length === 1 && tags[0] === 'TanVuu', { tags });
  await page.click('button[aria-label="Dark theme"]');
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.click('button[aria-label="Dark theme"]');
  check('S1-3', 'ThemeToggle flips <html data-theme> dark → light → dark', theme === 'light' && (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');

  // ---------------- Sprint 2: reels + atomic $inc ----------------
  await page.click('xpath/.//nav[@aria-label="Sections"]//button[contains(., "Reels")]');
  await page.waitForSelector('.reel-card video');
  await page.waitForFunction(() => [...document.querySelectorAll('video')].some((v) => !v.paused), { timeout: 10_000, polling: 100 });
  // Rapid scroll: 6 card-heights in under half a second.
  for (let i = 0; i < 6; i += 1) {
    await page.evaluate(() => document.querySelector('.reels-feed').scrollBy(0, window.innerHeight));
    await sleep(70);
  }
  await sleep(1500);
  const playback = await page.evaluate(() => {
    const feed = document.querySelector('.reels-feed');
    const videos = [...document.querySelectorAll('.reel-card video')];
    const visible = Math.round(feed.scrollTop / feed.clientHeight);
    return { total: videos.length, playing: videos.map((v, i) => (!v.paused ? i : -1)).filter((i) => i >= 0), visible };
  });
  check('S2-1', 'after rapid scrolling only the visible reel is playing (offscreen auto-pause)', playback.playing.length === 1 && playback.playing[0] === playback.visible, playback);

  const cls = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let sum = 0;
        new PerformanceObserver((list) => list.getEntries().forEach((e) => !e.hadRecentInput && (sum += e.value))).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve(sum), 300);
      }),
  );
  check('S2-2', 'CLS on the reels feed ≤ 0.1 (fixed video box + object-fit: cover)', cls <= 0.1, { cls: Number(cls.toFixed(4)) });

  const reels = await (await fetch(`${API}/api/v2/reels`)).json();
  const target = reels[playback.visible];
  const label = await page.evaluate((i) => document.querySelectorAll('.endorse-button')[i].textContent, playback.visible);
  await page.evaluate((i) => document.querySelectorAll('.endorse-button')[i].click(), playback.visible);
  await page.waitForFunction((i, before) => document.querySelectorAll('.endorse-button')[i].textContent !== before, { polling: 100 }, playback.visible, label);
  const afterClick = (await (await fetch(`${API}/api/v2/reels`)).json()).find((r) => r._id === target._id);
  check('S2-3', 'Endorse button PATCHes and the UI shows the server counter', afterClick.endorsements === target.endorsements + 1, { before: target.endorsements, after: afterClick.endorsements });

  const t0 = Date.now();
  const statuses = await Promise.all(
    Array.from({ length: 50 }, () => fetch(`${API}/api/v2/reels/${target._id}/endorse`, { method: 'PATCH' }).then((r) => r.status)),
  );
  const afterRace = (await (await fetch(`${API}/api/v2/reels`)).json()).find((r) => r._id === target._id);
  const race = { requests: 50, ok: statuses.filter((s) => s === 200).length, before: afterClick.endorsements, after: afterRace.endorsements, durationMs: Date.now() - t0 };
  writeFileSync(path.join(evidence('sprint2-reels'), 'race-50.json'), JSON.stringify(race, null, 2));
  check('S2-4', '50 simultaneous PATCH /endorse → counter +50 exactly (atomic $inc)', race.after === race.before + 50 && race.ok === 50, race);

  // ---------------- Sprint 3: real-time chat ----------------
  const wsA = await trackSockets(page);
  await page.goto(`${APP}/?tab=chat`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.auth-bar button');
  check('S3-1', 'signed out: composer disabled', await page.$eval('.composer textarea', (el) => el.disabled));
  const unauth = await fetch(`${API}/api/v2/rooms/appeal-hub/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"text":"no token"}' });
  const forged = await fetch(`${API}/api/v2/rooms/appeal-hub/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer forged.token.value' }, body: '{"text":"forged"}' });
  check('S3-2', 'API rejects missing and forged tokens with 401', unauth.status === 401 && forged.status === 401, { missing: unauth.status, forged: forged.status });

  await signInThroughEmulatorPopup(browser, page, 'Lab5 Viewer');
  await page.waitForFunction(() => document.querySelector('.auth-bar')?.textContent.includes('Signed in as Lab5 Viewer'), { timeout: 15_000, polling: 100 });
  check('S3-3', 'Firebase v10+ signInWithPopup (Auth Emulator) → signed in', true);

  // Second tab (signed in too, same profile) listens to the same room.
  const pageB = await browser.newPage();
  await pageB.setViewport({ width: 900, height: 900 });
  await pageB.goto(`${APP}/?tab=chat`, { waitUntil: 'networkidle0' });
  await page.bringToFront();

  for (let i = 1; i <= 20; i += 1) {
    await page.type('.composer textarea', `Evidence note ${i}: frame ${1200 + i} checked`);
    await page.click('.chat-send-btn');
    await page.waitForFunction((n) => [...document.querySelectorAll('.chat-bubble')].some((b) => b.textContent === `Evidence note ${n}: frame ${1200 + n} checked`), { timeout: 10_000, polling: 100 }, i);
  }
  const inA = await textCount(page, '.message-list .message');
  await pageB.waitForFunction(() => document.querySelectorAll('.message-list .message').length >= 20, { timeout: 10_000, polling: 100 });
  const inB = await textCount(pageB, '.message-list .message');
  const after20 = { created: wsA.all().length, active: wsA.active().length, urls: wsA.active().map((s) => s.url.replace(/\?.*/, '')) };
  check('S3-4', '20 messages via UI → change stream push; tab A keeps exactly 1 WebSocket', inA === 20 && after20.created === 1 && after20.active === 1, after20);
  check('S3-5', 'second tab receives the same 20 messages live (no polling, no reload)', inB === 20, { tabB: inB });
  check('S3-6', 'message list is an aria-live="polite" region', (await page.$eval('.message-list', (el) => el.getAttribute('aria-live'))) === 'polite');
  await pageB.close();

  const [henHo] = await page.$$('xpath/.//nav[@aria-label="Chat rooms"]//button[normalize-space()="Hen Ho Nhung Khong Yeu"]');
  await henHo.click();
  await page.waitForFunction(() => document.querySelector('#chat-heading')?.textContent === 'Hen Ho Nhung Khong Yeu', { polling: 100 });
  await sleep(800);
  const afterSwitch = { created: wsA.all().length, active: wsA.active().length };
  check('S3-7', 'room switch closes the old socket before the new one (still 1 active)', afterSwitch.active === 1 && afterSwitch.created === 2, afterSwitch);

  const burstToken = await emulatorIdToken('Burst Bot');
  const burstStart = Date.now();
  await Promise.all(
    Array.from({ length: 50 }, (_, i) =>
      fetch(`${API}/api/v2/rooms/hen-ho/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${burstToken}` },
        body: JSON.stringify({ text: `burst ${i + 1}` }),
      }),
    ),
  );
  const burstPostMs = Date.now() - burstStart;
  await page.waitForFunction(() => document.querySelectorAll('.message-list .message').length >= 50, { timeout: 15_000, polling: 100 });
  const burst = { posted: 50, postedInMs: burstPostMs, rendered: await textCount(page, '.message-list .message'), wsCreated: wsA.all().length, wsActive: wsA.active().length };
  const stats = await (await fetch(`${API}/api/v2/realtime/stats`)).json();
  check('S3-8', '50-message burst in ≤ 2 s: all rendered once, still 1 active WebSocket', burst.rendered === 50 && burst.wsActive === 1 && burstPostMs <= 2000, { ...burst, relay: stats });
  writeFileSync(path.join(evidence('sprint3-chat'), 'websockets-verify.json'), JSON.stringify({ after20, afterSwitch, burst, relay: stats, sockets: wsA.all() }, null, 2));

  // ---------------- Agentic web: WebMCP tools ----------------
  const tools = await page.evaluate(() =>
    [...window.labAgent.tools.values()].map((t) => ({ name: t.name, readOnlyHint: t.annotations?.readOnlyHint, schema: Object.keys(t.inputSchema.properties) })),
  );
  check('W-1', 'WebMCP tools registered once with inputSchema + readOnlyHint', tools.length === 2 && tools.find((t) => t.name === 'searchEvidenceClips')?.readOnlyHint === true && tools.find((t) => t.name === 'sendSupportMessage')?.readOnlyHint === false, { tools });
  const search = JSON.parse(await page.evaluate(() => window.labAgent.tools.get('searchEvidenceClips').execute({ player: 'himass' })));
  check('W-2', 'searchEvidenceClips returns structured telemetry from client state', search.count === 7 && search.clips.every((c) => 'fps' in c && 'status' in c), { count: search.count, first: search.clips[0] });

  const postsBefore = posts.length;
  await page.evaluate(() => {
    window.labAgentRun = window.labAgent.tools.get('sendSupportMessage').execute({ roomId: 'appeal-hub', message: 'Agent draft: please review frame 1204 <b>now</b>' }).then(
      (r) => ({ ok: true, r }),
      (e) => ({ ok: false, e: e.message }),
    );
  });
  await page.waitForSelector('dialog.consent-dialog[open]');
  await page.screenshot({ path: path.join(evidence('agentic-webmcp'), 'consent-dialog.png') });
  const shown = await page.$eval('.consent-text', (el) => ({ text: el.textContent, bold: el.querySelector('b') !== null }));
  await page.click('xpath/.//dialog//button[normalize-space()="Cancel"]');
  const denied = await page.evaluate(() => window.labAgentRun);
  await sleep(500);
  check('W-3', 'mutating tool waits for consent; Cancel → rejected and zero POST requests', denied.ok === false && denied.e === 'Action canceled by user' && posts.length === postsBefore && !shown.bold, { denied, shownAsText: shown.text });

  await page.evaluate(() => {
    window.labAgentRun = window.labAgent.tools.get('sendSupportMessage').execute({ roomId: 'hen-ho', message: 'Agent draft approved by the human' }).then(
      (r) => ({ ok: true, r }),
      (e) => ({ ok: false, e: e.message }),
    );
  });
  await page.waitForSelector('dialog.consent-dialog[open]');
  await page.click('xpath/.//dialog//button[normalize-space()="Approve and post"]');
  const approved = await page.evaluate(() => window.labAgentRun);
  await waitText(page, 'Agent draft approved by the human');
  const badge = await page.$$eval('.message', (els) => els.find((el) => el.textContent.includes('Agent draft approved'))?.querySelector('.role-badge')?.textContent);
  await page.screenshot({ path: path.join(evidence('agentic-webmcp'), 'agent-message-approved.png') });
  check('W-4', 'Approve → exactly one POST, message arrives via stream labelled agent-assisted', approved.ok && posts.length === postsBefore + 1 && badge === 'agent-assisted', { approved, badge });

  const invalid = await page.evaluate(() =>
    window.labAgent.tools.get('sendSupportMessage').execute({ roomId: 'admin', message: 'x' }).catch((e) => e.message),
  );
  check('W-5', 'invalid tool input is rejected before any dialog or request', invalid.startsWith('roomId must be one of') && !(await page.$('dialog.consent-dialog[open]')), { invalid });

  // Mobile layout: no horizontal scroll on any tab at 375px.
  const mobile = await browser.newPage();
  await mobile.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true });
  const overflow = {};
  for (const tab of ['evidence', 'reels', 'chat']) {
    await mobile.goto(`${APP}/?tab=${tab}`, { waitUntil: 'networkidle0' });
    overflow[tab] = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  }
  await mobile.close();
  check('A-1', '375px: zero horizontal overflow on all three tabs', Object.values(overflow).every((v) => v <= 0), overflow);

  check('A-2', 'Console: 0 errors and 0 warnings during the whole run', report.console.length === 0, { console: report.console });
} finally {
  await browser?.close();
  stack.stop();
}

writeFileSync(path.join(docsDir, 'verification.json'), JSON.stringify(report, null, 2));
const failed = report.checks.filter((c) => !c.passed);
console.log(`\n${report.checks.length - failed.length}/${report.checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
