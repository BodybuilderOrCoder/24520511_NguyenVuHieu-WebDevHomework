// Captures report evidence per sprint: desktop 1440px, mobile 375px, Lighthouse, plus the WebSocket count
// across 20 pushed messages and the WebMCP consent dialog. Output: ../docs/evidence/<sprint>/.
// Run from client/: `npm run build && npm run evidence`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { API, APP, CHROME, docsDir, emulatorIdToken, generateReport, lighthouseNavigation, puppeteer, sleep, startStack } from './harness.mjs';

const outDir = path.join(docsDir, 'evidence');
const dirOf = (id) => {
  const dir = path.join(outDir, id);
  mkdirSync(dir, { recursive: true });
  return dir;
};

const AGENT_HARNESS = () => {
  window.labAgent = { tools: new Map() };
  Object.defineProperty(navigator, 'modelContext', {
    configurable: true,
    value: {
      registerTool(tool, options = {}) {
        window.labAgent.tools.set(tool.name, tool);
        options.signal?.addEventListener('abort', () => window.labAgent.tools.delete(tool.name));
      },
      unregisterTool(name) {
        window.labAgent.tools.delete(name);
      },
    },
  });
};

async function post(token, roomId, text) {
  const res = await fetch(`${API}/api/v2/rooms/${roomId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text }),
  });
  return res.status;
}

const sprints = [
  { id: 'sprint1-dashboard', route: '/', ready: '.evidence-card' },
  { id: 'sprint2-reels', route: '/?tab=reels', ready: '.reel-card video' },
  { id: 'sprint3-chat', route: '/?tab=chat', ready: '.message-list .message' },
];

const stack = await startStack();
let browser;
const summary = [];
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

  // ---- Real-time proof: one listening page, 20 messages pushed through the Change Stream ----
  const token = await emulatorIdToken('Community Viewer');
  const live = await browser.newPage();
  await live.setViewport({ width: 1440, height: 900 });
  const consoleLog = [];
  live.on('console', (m) => ['error', 'warning'].includes(m.type()) && consoleLog.push(m.text()));
  const cdp = await live.createCDPSession();
  await cdp.send('Network.enable');
  const sockets = new Map();
  cdp.on('Network.webSocketCreated', ({ requestId, url }) => sockets.set(requestId, { url: url.replace(/\?.*/, ''), open: true, framesIn: 0 }));
  cdp.on('Network.webSocketClosed', ({ requestId }) => sockets.get(requestId) && (sockets.get(requestId).open = false));
  cdp.on('Network.webSocketFrameReceived', ({ requestId }) => sockets.get(requestId) && (sockets.get(requestId).framesIn += 1));
  await live.goto(`${APP}/?tab=chat`, { waitUntil: 'networkidle0' });
  await sleep(800);
  const lines = [
    'Frame 1204: recoil curve matches the 14.2° handcam trace',
    'Server log shows a 12 ms A/V offset, inside tolerance',
    'Requesting a full replay review of round 14',
  ];
  for (let i = 1; i <= 20; i += 1) {
    await post(token, 'appeal-hub', `${lines[i % 3]} (#${i})`);
    await live.waitForFunction((n) => document.querySelectorAll('.message-list .message').length >= n, { timeout: 10_000 }, i);
  }
  const all = [...sockets.values()];
  const ws = {
    messagesPushed: 20,
    rendered: await live.$$eval('.message-list .message', (els) => els.length),
    socketsCreated: all.length,
    socketsActive: all.filter((s) => s.open).length,
    sockets: all,
    relay: await (await fetch(`${API}/api/v2/realtime/stats`)).json(),
    unauthorizedPost: await post('forged.token', 'appeal-hub', 'x'),
    consoleErrors: consoleLog,
  };
  writeFileSync(path.join(dirOf('sprint3-chat'), 'websockets.json'), JSON.stringify(ws, null, 2));
  console.log('websockets', JSON.stringify({ ...ws, sockets: undefined }));
  // Render the capture as an image (like the Lab 4 network capture).
  const table = await browser.newPage();
  await table.setViewport({ width: 1100, height: 420 });
  await table.setContent(`<body style="font:15px Segoe UI;padding:24px;background:#fff">
    <h2 style="margin:0 0 6px">Sprint 3 — WebSocket capture (Chrome DevTools Protocol, Network.webSocket*)</h2>
    <p style="margin:0 0 12px;color:#475569">20 messages POSTed with a Firebase (Auth Emulator) token → MongoDB insert → Change Stream → Pusher-protocol relay → pusher-js. Captured ${new Date().toISOString()}.</p>
    <table style="border-collapse:collapse;width:100%">${['WebSocket URL', 'State', 'Frames received']
      .map((h) => `<th style="text-align:left;border:1px solid #cbd5e1;background:#f1f5f9;padding:6px">${h}</th>`)
      .join('')}${all.map((s) => `<tr><td style="border:1px solid #cbd5e1;padding:6px">${s.url}</td><td style="border:1px solid #cbd5e1;padding:6px">${s.open ? 'open' : 'closed'}</td><td style="border:1px solid #cbd5e1;padding:6px">${s.framesIn}</td></tr>`).join('')}</table>
    <p style="margin-top:14px"><b>Messages rendered:</b> ${ws.rendered}/20 · <b>WebSockets created:</b> ${ws.socketsCreated} · <b>active:</b> ${ws.socketsActive} · <b>relay activeConnections:</b> ${ws.relay.activeConnections} · <b>POST with forged token:</b> HTTP ${ws.unauthorizedPost}</p></body>`);
  await table.screenshot({ path: path.join(dirOf('sprint3-chat'), 'websocket-count.png') });
  await table.close();
  await live.close();

  // ---- WebMCP consent dialog (agent-initiated mutation halts for the human) ----
  const agent = await browser.newPage();
  await agent.setViewport({ width: 1440, height: 900 });
  await agent.evaluateOnNewDocument(AGENT_HARNESS);
  await agent.goto(`${APP}/?tab=chat`, { waitUntil: 'networkidle0' });
  const posts = [];
  agent.on('request', (r) => r.method() === 'POST' && posts.push(r.url()));
  const tools = await agent.evaluate(() => [...window.labAgent.tools.values()].map((t) => `${t.name} (readOnlyHint: ${t.annotations.readOnlyHint})`));
  const search = await agent.evaluate(() => window.labAgent.tools.get('searchEvidenceClips').execute({ player: 'tanvuu' }));
  await agent.evaluate(() => {
    window.labAgentRun = window.labAgent.tools
      .get('sendSupportMessage')
      .execute({ roomId: 'appeal-hub', message: 'Agent draft: please review frame 1204 <img src=x onerror=alert(1)>' })
      .then((r) => ({ ok: true, r }), (e) => ({ ok: false, e: e.message }));
  });
  await agent.waitForSelector('dialog.consent-dialog[open]');
  await sleep(300);
  await agent.screenshot({ path: path.join(dirOf('agentic-webmcp'), 'consent-dialog.png') });
  await agent.click('xpath/.//dialog//button[normalize-space()="Cancel"]');
  const denied = await agent.evaluate(() => window.labAgentRun);
  await sleep(500);
  const webmcp = { tools, searchEvidenceClips: JSON.parse(search), cancel: denied, postRequestsAfterCancel: posts.length };
  writeFileSync(path.join(dirOf('agentic-webmcp'), 'webmcp.json'), JSON.stringify(webmcp, null, 2));
  console.log('webmcp', JSON.stringify({ tools, cancel: denied, posts: posts.length }));
  await agent.close();

  // ---- Desktop / mobile / Lighthouse per sprint ----
  for (const sprint of sprints) {
    const dir = dirOf(sprint.id);
    for (const [name, viewport] of [
      ['desktop-1440px.png', { width: 1440, height: 900 }],
      ['mobile-375px.png', { width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
    ]) {
      const page = await browser.newPage();
      await page.setViewport(viewport);
      await page.goto(APP + sprint.route, { waitUntil: 'networkidle0' });
      await page.waitForSelector(sprint.ready, { timeout: 15_000 });
      await sleep(1200);
      await page.screenshot({ path: path.join(dir, name), fullPage: sprint.id !== 'sprint2-reels' });
      await page.close();
    }
    const lhPage = await browser.newPage();
    const { lhr } = await lighthouseNavigation(lhPage, APP + sprint.route, {
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      output: ['json', 'html'],
      formFactor: 'desktop',
      screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
      throttlingMethod: 'provided',
    });
    await lhPage.close();
    writeFileSync(path.join(dir, 'lighthouse.json'), await generateReport(lhr, 'json'));
    const htmlPath = path.join(tmpdir(), `lab5-${sprint.id}-lighthouse.html`);
    writeFileSync(htmlPath, await generateReport(lhr, 'html'));
    const reportPage = await browser.newPage();
    await reportPage.setViewport({ width: 1280, height: 960 });
    await reportPage.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle0' });
    await reportPage.screenshot({ path: path.join(dir, 'lighthouse-testing.png'), fullPage: true });
    await reportPage.close();
    const score = (k) => Math.round((lhr.categories[k]?.score ?? 0) * 100);
    const row = {
      sprint: sprint.id,
      route: sprint.route,
      performance: score('performance'),
      accessibility: score('accessibility'),
      bestPractices: score('best-practices'),
      seo: score('seo'),
      cls: lhr.audits['cumulative-layout-shift']?.numericValue,
      failedA11y: Object.values(lhr.audits).filter((a) => a.score === 0 && lhr.categories.accessibility.auditRefs.some((r) => r.id === a.id)).map((a) => a.id),
    };
    summary.push(row);
    console.log(JSON.stringify(row));
  }
  writeFileSync(path.join(outDir, 'lighthouse-summary.json'), JSON.stringify({ generatedAt: new Date().toISOString(), summary }, null, 2));
} finally {
  await browser?.close();
  stack.stop();
}
