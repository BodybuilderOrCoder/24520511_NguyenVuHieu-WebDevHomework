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
];

const summary = [];
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });

try {
  for (const hw of homeworks) {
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
      summary.push(row);
      console.log(JSON.stringify(row));
    } finally {
      servers.forEach((s) => kill(s.child));
    }
  }
  writeFileSync(path.join(outDir, 'lighthouse-summary.json'), JSON.stringify({ generatedAt: new Date().toISOString(), summary }, null, 2));
} finally {
  await browser.close();
}
