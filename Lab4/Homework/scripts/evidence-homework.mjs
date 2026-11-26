// Captures report evidence per homework: desktop 1440px, mobile 375px and a Lighthouse audit.
// Output: docs/evidence/<hw>/. Build the clients first (`npm run build` in each), then from Lab4/Homework:
//   node scripts/evidence-homework.mjs
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'docs/evidence');

const PUPPETEER_BUNDLE =
  process.env.PUPPETEER_BUNDLE ??
  'C:/Users/hieu0/AppData/Local/npm-cache/_npx/15c61037b1978c83/node_modules/chrome-devtools-mcp/build/src/third_party/index.js';
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const { puppeteer, lighthouseNavigation, generateReport } = await import(pathToFileURL(PUPPETEER_BUNDLE).href);

function start(command, cwd, readyText) {
  const child = spawn(command, { cwd, shell: true });
  const ready = new Promise((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error(`Timeout: ${command}\n${out}`)), 60_000);
    const onData = (chunk) => {
      out += chunk;
      if (out.includes(readyText)) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
  });
  return { child, ready };
}
const kill = (child) => spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);

const homeworks = [
  {
    id: 'hw1',
    url: 'http://localhost:5173',
    servers: () => [start('npx vite preview', path.join(root, 'hw1-photo-gallery'), '5173')],
    desktop: { route: '/gallery?category=evidence&photoId=p4', wait: 'dialog[open]' },
    mobile: { route: '/gallery', wait: '.photo-grid img' },
    lighthouse: '/gallery',
  },
  {
    id: 'hw2',
    url: 'http://localhost:5174',
    servers: () => [
      start('node scripts/dev-memory.mjs', path.join(root, 'hw2-swipe-deck/server'), 'listening'),
      start('npx vite preview', path.join(root, 'hw2-swipe-deck/client'), '5174'),
    ],
    desktop: {
      route: '/',
      wait: '[data-testid="swipe-card"]',
      async act(page) {
        for (const key of ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowRight']) {
          await page.keyboard.press(key);
          await page.waitForFunction(() => !document.querySelector('.history')?.textContent.includes('saving'));
        }
      },
    },
    mobile: { route: '/', wait: '[data-testid="swipe-card"] img' },
    lighthouse: '/',
  },
  {
    id: 'hw3',
    url: 'http://localhost:5175',
    servers: () => [
      start('node scripts/dev-memory.mjs', path.join(root, 'hw3-appeal-tribunal/server'), 'listening'),
      start('npx vite preview', path.join(root, 'hw3-appeal-tribunal/client'), '5175'),
    ],
    desktop: {
      route: '/dossier/himass/appeal',
      wait: '[role="timer"]',
      async act(page) {
        // Live cross-field validation: "reduce" with 45 days when the ban is 30.
        await fillAppeal(page, { outcome: 'reduce', days: '45' });
        await page.keyboard.press('Tab');
        await page.waitForSelector('[name="proposedDurationDays"][aria-invalid="true"]');
      },
    },
    mobile: { route: '/dossier', wait: 'table.matrix' },
    lighthouse: '/dossier/himass/appeal',
    async extras(dir) {
      // (a) Valid submit → 201 → ShowData inspector.
      const page = await browser.newPage();
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(this.url + '/dossier/himass/appeal', { waitUntil: 'networkidle0' });
      await page.waitForSelector('[role="timer"]');
      await fillAppeal(page, { outcome: 'reduce', days: '7' });
      await page.click('button[type="submit"]');
      await page.waitForSelector('[data-testid="show-data"]');
      await page.screenshot({ path: path.join(dir, 'appeal-submitted.png'), fullPage: true });

      // (b) Slow 3G: switch Himass ↔ TanVuu 5 times, 150 ms apart; old requests must be cancelled.
      await page.goto(this.url + '/dossier/himass', { waitUntil: 'networkidle0' });
      const log = [];
      const started = new Map();
      page.on('request', (r) => r.url().includes('/api/dossiers/') && started.set(r, Date.now()));
      page.on('requestfailed', (r) => started.has(r) && log.push({ url: new URL(r.url()).pathname, status: '(canceled)', result: r.failure()?.errorText, ms: Date.now() - started.get(r) }));
      page.on('requestfinished', (r) => started.has(r) && log.push({ url: new URL(r.url()).pathname, status: r.response()?.status(), result: 'finished', ms: Date.now() - started.get(r) }));
      await page.emulateNetworkConditions({ download: (400 * 1024) / 8, upload: (400 * 1024) / 8, latency: 2000 });
      const sequence = ['TanVuu', 'Himass', 'TanVuu', 'Himass', 'TanVuu'];
      for (const name of sequence) {
        const [link] = await page.$$(`xpath/.//nav[@aria-label="Dossiers"]//a[normalize-space()="${name}"]`);
        await link.click();
        await new Promise((r) => setTimeout(r, 150));
      }
      await page.waitForFunction(() => document.querySelector('#dossier-title')?.textContent === 'TanVuu', { timeout: 20_000 });
      await new Promise((r) => setTimeout(r, 300));
      await page.emulateNetworkConditions(null);
      const shown = await page.$eval('#dossier-title', (el) => el.textContent);
      writeFileSync(path.join(dir, 'network-slow3g.json'), JSON.stringify({ capturedAt: new Date().toISOString(), sequence, shown, log }, null, 2));
      const rows = log
        .map((e) => `<tr class="${e.status === '(canceled)' ? 'x' : ''}"><td>${e.url}</td><td>${e.status}</td><td>${e.result}</td><td>${e.ms} ms</td></tr>`)
        .join('');
      const report = await browser.newPage();
      await report.setViewport({ width: 1100, height: 400 });
      await report.setContent(`<style>:root{color-scheme:light}body{font:14px Segoe UI;margin:24px;background:#fff;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 10px;text-align:left}th{background:#eee}.x td{color:#b42318}</style>
        <h2>HW3 — Network capture (Chrome DevTools Protocol, Slow 3G: 2000 ms RTT, 400 kbps)</h2>
        <p>Rapid sidebar clicks: ${sequence.join(' → ')} (150 ms apart). Final dossier on screen: <b>${shown}</b>. Captured ${new Date().toISOString()}.</p>
        <table><tr><th>Request</th><th>Status</th><th>Result</th><th>Time</th></tr>${rows}</table>`);
      await report.screenshot({ path: path.join(dir, 'network-slow3g.png'), fullPage: true });
      await report.close();
      await page.close();
      console.log(JSON.stringify({ shown, log }));
    },
  },
];

async function fillAppeal(page, { outcome, days }) {
  await page.type('[name="contactEmail"]', 'himass.appeals@example.com');
  await page.type('[name="reason"]', 'The chat lines were quoted without context and the referee report confirms no warning was issued.');
  await page.type('[name="evidenceUrl"]', 'https://evidence.example.org/himass/full-chat-log');
  await page.select('[name="requestedOutcome"]', outcome);
  await page.waitForSelector('[name="proposedDurationDays"]');
  await page.type('[name="proposedDurationDays"]', days);
  await page.click('[name="agreeTerms"]');
}

const only = process.env.ONLY?.split(',');

const summaryPath = path.join(outDir, 'lighthouse-summary.json');
let summary = [];
try {
  summary = JSON.parse((await import('node:fs')).readFileSync(summaryPath, 'utf8')).summary;
} catch {
  // first run
}
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });

try {
  for (const hw of homeworks.filter((h) => !only || only.includes(h.id))) {
    const servers = hw.servers();
    try {
      await Promise.all(servers.map((s) => s.ready));
      const dir = path.join(outDir, hw.id);
      mkdirSync(dir, { recursive: true });
      const consoleIssues = [];

      for (const [name, viewport, spec] of [
        ['desktop-1440px.png', { width: 1440, height: 900 }, hw.desktop],
        ['mobile-375px.png', { width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, hw.mobile],
      ]) {
        const page = await browser.newPage();
        page.on('console', (m) => ['error', 'warn'].includes(m.type()) && consoleIssues.push(`${name}: ${m.text()}`));
        await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
        await page.setViewport(viewport);
        await page.goto(hw.url + spec.route, { waitUntil: 'networkidle0' });
        await page.waitForSelector(spec.wait);
        await spec.act?.(page);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        await page.screenshot({ path: path.join(dir, name), fullPage: !hw.desktop.route.includes('photoId') || name.startsWith('mobile') });
        if (overflow > 0) consoleIssues.push(`${name}: horizontal overflow ${overflow}px`);
        await page.close();
      }

      const lhPage = await browser.newPage();
      const { lhr } = await lighthouseNavigation(lhPage, hw.url + hw.lighthouse, {
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        output: ['json', 'html'],
        formFactor: 'desktop',
        screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
        throttlingMethod: 'provided',
      });
      await lhPage.close();
      writeFileSync(path.join(dir, 'lighthouse.json'), await generateReport(lhr, 'json'));
      const htmlPath = path.join(tmpdir(), `lab4-${hw.id}-lighthouse.html`);
      writeFileSync(htmlPath, await generateReport(lhr, 'html'));
      const reportPage = await browser.newPage();
      await reportPage.setViewport({ width: 1280, height: 960, deviceScaleFactor: 1 });
      await reportPage.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle0' });
      await reportPage.screenshot({ path: path.join(dir, 'lighthouse-testing.png'), fullPage: true });
      await reportPage.close();

      const score = (key) => Math.round((lhr.categories[key]?.score ?? 0) * 100);
      const row = {
        hw: hw.id,
        route: hw.lighthouse,
        performance: score('performance'),
        accessibility: score('accessibility'),
        bestPractices: score('best-practices'),
        seo: score('seo'),
        cls: lhr.audits['cumulative-layout-shift']?.numericValue,
        consoleIssues,
      };
      await hw.extras?.(dir);
      summary = [...summary.filter((r) => r.hw !== hw.id), row].sort((a, b) => a.hw.localeCompare(b.hw));
      console.log(JSON.stringify(row));
    } finally {
      servers.forEach((s) => kill(s.child));
    }
  }
  writeFileSync(summaryPath, JSON.stringify({ generatedAt: new Date().toISOString(), summary }, null, 2));
} finally {
  await browser.close();
}
