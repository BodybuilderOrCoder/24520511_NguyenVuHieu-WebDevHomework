// Diagnostic: lists layout-shift sources per tab (desktop + phone) on the local stack.
import { APP, buildClient, CHROME, puppeteer, signInThroughEmulatorPopup, sleep, startStack } from './harness.mjs';

buildClient();
const stack = await startStack({ apiEnv: { READ_RATE_LIMIT: '1000' } });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const probe = () => {
  window.labShifts = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      window.labShifts.push({
        value: Number(e.value.toFixed(4)),
        sources: e.sources.map((s) => {
          const n = s.node;
          const id = n ? `${n.nodeName.toLowerCase()}${n.id ? `#${n.id}` : ''}${n.className && typeof n.className === 'string' ? `.${n.className.split(' ').join('.')}` : ''}` : '?';
          return `${id} ${JSON.stringify(s.previousRect.y)}→${JSON.stringify(s.currentRect.y)} h${Math.round(s.previousRect.height)}→${Math.round(s.currentRect.height)}`;
        }),
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });
};
try {
  const login = await browser.newPage();
  await login.goto(`${APP}/`, { waitUntil: 'networkidle0' });
  if (process.argv.includes('--signed-in')) await signInThroughEmulatorPopup(browser, login, 'Probe');
  await sleep(1500);
  for (const viewport of [{ width: 1350, height: 940 }, { width: 412, height: 823, isMobile: true, hasTouch: true }]) {
    for (const tab of ['evidence', 'reels', 'case', 'chat']) {
      const page = await browser.newPage();
      await page.setViewport(viewport);
      await page.evaluateOnNewDocument(probe);
      await page.goto(`${APP}/?tab=${tab}`, { waitUntil: 'networkidle0' });
      await sleep(1500);
      const shifts = await page.evaluate(() => window.labShifts);
      const total = shifts.reduce((a, s) => a + s.value, 0);
      console.log(`${viewport.width} ${tab} CLS=${total.toFixed(4)}`);
      for (const s of shifts) console.log(`   ${s.value}  ${s.sources.join(' | ')}`);
      await page.close();
    }
  }
} finally {
  await browser.close();
  stack.stop();
}
