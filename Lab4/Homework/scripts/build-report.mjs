// Builds the evidence report PDF (same layout as the Lab 3 / Lab 4 Exercise reports).
// Run from Lab4/Homework after scripts/evidence-homework.mjs:  node scripts/build-report.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUPPETEER_BUNDLE =
  process.env.PUPPETEER_BUNDLE ??
  'C:/Users/hieu0/AppData/Local/npm-cache/_npx/15c61037b1978c83/node_modules/chrome-devtools-mcp/build/src/third_party/index.js';
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const { puppeteer } = await import(pathToFileURL(PUPPETEER_BUNDLE).href);

const { summary } = JSON.parse(readFileSync(path.join(root, 'docs/evidence/lighthouse-summary.json'), 'utf8'));
const lh = Object.fromEntries(summary.map((r) => [r.hw, r]));
const img = (rel) => pathToFileURL(path.join(root, rel)).href;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FOOT = 'Lab 4 Homework — Evidence Report (HW1, HW2, HW3)';

const lhLabel = (r) =>
  `Performance: ${r.performance}, Accessibility: ${r.accessibility}/100, Best Practices: ${r.bestPractices}/100, SEO: ${r.seo}`;

function hwSection({ id, badge, title, subtitle, desktopCaption, mobileCaption, newPage = false }) {
  const r = lh[id];
  const dir = `docs/evidence/${id}`;
  return `
  <section class="banner${newPage ? ' page-break' : ''}"><span class="badge">${badge}</span><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div></section>
  <figure class="card wide">
    <figcaption>1. Giao diện Desktop (1440×900px) — ${esc(desktopCaption)}</figcaption>
    <img src="${img(`${dir}/desktop-1440px.png`)}" alt="">
    <p class="file">File: Lab4/Homework/${dir}/desktop-1440px.png</p>
  </figure>
  <div class="pair">
    <figure class="card">
      <figcaption>2. Giao diện Mobile (375×812px) — ${esc(mobileCaption)}</figcaption>
      <img class="tall" src="${img(`${dir}/mobile-375px.png`)}" alt="">
      <p class="file">File: Lab4/Homework/${dir}/mobile-375px.png</p>
    </figure>
    <figure class="card">
      <figcaption>3. Kiểm thử Google Lighthouse (${lhLabel(r)})</figcaption>
      <img class="tall" src="${img(`${dir}/lighthouse-testing.png`)}" alt="">
      <p class="file">File: Lab4/Homework/${dir}/lighthouse-testing.png</p>
    </figure>
  </div>`;
}

const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Lab 4 Homework — Evidence Report</title>
<style>
  @page { size: A4; margin: 16mm 12mm 16mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a; font-size: 10.5pt; margin: 0; }
  code { font-family: Consolas, monospace; font-size: 0.88em; }
  .top { display: flex; justify-content: space-between; gap: 16px; border-bottom: 3px solid #0f172a; padding-bottom: 10px; }
  h1 { font-size: 22pt; margin: 0 0 6px; line-height: 1.15; }
  .meta { color: #475569; margin: 0; line-height: 1.45; }
  .stats { align-self: start; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 12px; text-align: right; white-space: nowrap; }
  .intro { margin: 10px 0; line-height: 1.45; }
  a { color: #1d4ed8; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; }
  th { background: #0f172a; color: #fff; text-align: left; padding: 6px 7px; font-size: 9.5pt; }
  td { border: 1px solid #cbd5e1; padding: 5px 7px; vertical-align: top; font-size: 9.5pt; }
  .pill { display: inline-block; background: #dcfce7; color: #166534; font-weight: 700; border-radius: 8px; padding: 3px 8px; }
  .pill.warn { background: #fef3c7; color: #92400e; }
  .ok { color: #166534; font-weight: 700; }
  .warn-text { color: #92400e; font-weight: 700; }
  .banner { display: flex; gap: 12px; align-items: flex-start; background: #0f172a; color: #fff; border-radius: 8px; padding: 12px 16px; margin: 14px 0 10px; break-inside: avoid; }
  .banner h2 { margin: 0 0 4px; font-size: 14pt; }
  .banner p { margin: 0; color: #cbd5e1; font-size: 9.5pt; }
  .badge { background: #38bdf8; color: #0f172a; font-weight: 800; border-radius: 6px; padding: 2px 8px; }
  .card { margin: 0 0 12px; border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 8px; padding: 10px; break-inside: avoid; }
  .card figcaption { font-weight: 700; margin-bottom: 8px; }
  .card img { width: 100%; display: block; border-radius: 4px; background: #0f172a; }
  .card img.tall { max-height: 175mm; object-fit: contain; object-position: top; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; break-inside: avoid; break-before: page; }
  .wide { break-before: page; }
  .banner + .wide { break-before: auto; }
  .file { font-family: Consolas, monospace; font-size: 8.5pt; color: #475569; text-align: right; margin: 6px 0 0; }
  h3 { font-size: 13pt; border-bottom: 2px solid #0f172a; padding-bottom: 4px; margin: 16px 0 6px; }
  .page-break { break-before: page; }
  .note { line-height: 1.45; }
  ul { margin: 4px 0 8px; padding-left: 18px; line-height: 1.45; }
</style></head><body>

<header class="top">
  <div>
    <h1>BÁO CÁO KẾT QUẢ THỰC HÀNH LAB 4<br>(HOMEWORK EVIDENCE REPORT)</h1>
    <p class="meta">Học phần: Phát triển ứng dụng Web — Homework Lab 4: Multi-Route SPA Architecture, Context Form Engine &amp; Full-Stack React 19 Systems — Tổng hợp hình ảnh giao diện (Desktop, Mobile) &amp; Google Lighthouse<br>
    Student name: Nguyễn Vũ Hiếu<br>Student ID: 24520511</p>
  </div>
  <p class="stats"><b>Tổng số bài:</b> 03 (HW1, HW2, HW3)<br><b>Tổng số hình ảnh:</b> 11 ảnh minh chứng</p>
</header>

<p class="intro">Em viết report dựa trên template của AI tạo ra cụ thể như này để dễ tracking và chèn hình ảnh kết quả vào cho từng mục của bài tập.<br>
Link Github: <a href="https://github.com/BodybuilderOrCoder/24520511_NguyenVuHieu-WebDevHomework/tree/main/Lab4/Homework">https://github.com/BodybuilderOrCoder/24520511_NguyenVuHieu-WebDevHomework/tree/main/Lab4/Homework</a></p>

<table>
  <tr><th>Bài tập</th><th>Chủ đề &amp; Kiến trúc cốt lõi</th><th>Desktop (1440px)</th><th>Mobile (375px)</th><th>Lighthouse Audit</th></tr>
  <tr><td><b>HW1</b></td><td>Production Multi-Route Photo &amp; Evidence Gallery SPA</td><td>desktop-1440px.png</td><td>mobile-375px.png</td><td><span class="pill">A11y: ${lh.hw1.accessibility} | BP: ${lh.hw1.bestPractices}</span></td></tr>
  <tr><td><b>HW2</b></td><td>Full-Stack Card-Swipe Deck — "Hẹn Hò Nhưng Không Yêu"</td><td>desktop-1440px.png</td><td>mobile-375px.png</td><td><span class="pill">A11y: ${lh.hw2.accessibility} | BP: ${lh.hw2.bestPractices}</span></td></tr>
  <tr><td><b>HW3</b></td><td>Full-Stack Esports Fair-Play Appeal Tribunal (Himass &amp; TanVuu)</td><td>desktop-1440px.png</td><td>mobile-375px.png</td><td><span class="pill">A11y: ${lh.hw3.accessibility} | BP: ${lh.hw3.bestPractices}</span></td></tr>
</table>

${hwSection({
  id: 'hw1',
  badge: 'HW1',
  title: 'Homework 1 — Production Multi-Route Photo & Evidence Gallery SPA',
  subtitle: 'React Router v7 (createBrowserRouter + <Outlet/> + NavLink + errorElement/404), deep linking bằng useSearchParams (?category= & ?photoId=), lightbox <dialog> showModal(), React.lazy + Suspense, ảnh WebP srcset có width/height (CLS = 0)',
  desktopCaption: 'Deep link /gallery?category=evidence&photoId=p4 mở thẳng lightbox <dialog>, ảnh 2/4 trong bộ lọc Evidence',
  mobileCaption: 'Grid auto-fill chuyển 1 cột, không tràn ngang',
})}

${hwSection({
  id: 'hw2',
  badge: 'HW2',
  title: 'Homework 2 — Full-Stack Card-Swipe Deck "Hẹn Hò Nhưng Không Yêu"',
  subtitle: 'Express 5 + Mongoose 8 async/await (GET /api/profiles, POST /api/swipe, DELETE /api/swipe/:id), Keyboard + Pointer Events listener, LIFO Undo Stack, điểm bất đối xứng (+10 / −5 / +25) tính bằng derived state, optimistic UI + rollback',
  newPage: true,
  desktopCaption: 'Sau 4 lần swipe bằng phím (→ ↑ ← →): Undo stack LIFO, score 40 derived, aria-live thông báo',
  mobileCaption: 'Card + 4 nút có aria-label, bố cục 1 cột',
})}

${hwSection({
  id: 'hw3',
  badge: 'HW3',
  newPage: true,
  title: 'Homework 3 — Full-Stack Esports Fair-Play Appeal Tribunal (Himass & TanVuu)',
  subtitle: 'Một route động /dossier/:playerID (master-detail, NavLink, 404), Disproportionality Matrix derived, Appeal Form Engine dùng Context (0 effect hook, validate đồng bộ trong render, luật dùng chung client/server), useAppealSlaTimer() zero-drift đồng bộ đồng hồ server, Express 5 + Mongoose 8 (201 / 400 / 404 / 409)',
  desktopCaption: '/dossier/himass/appeal — SLA timer (role="timer"), lỗi cross-field "reduce" 45 ngày ≥ 30 ngày hiện ngay sau blur',
  mobileCaption: 'Ma trận chuyển thành thẻ, cờ "Disproportionate" bằng chữ + màu',
})}
  <figure class="card wide">
    <figcaption>4. Submit hợp lệ → POST /api/appeals trả 201 → ShowData inspector hiển thị từng cặp &lt;dt&gt;/&lt;dd&gt;</figcaption>
    <img src="${img('docs/evidence/hw3/appeal-submitted.png')}" alt="">
    <p class="file">File: Lab4/Homework/docs/evidence/hw3/appeal-submitted.png</p>
  </figure>
  <figure class="card">
    <figcaption>5. Network Slow 3G — Đổi Himass ↔ TanVuu liên tục 5 lần: 4 request cũ bị huỷ (canceled · net::ERR_ABORTED), chỉ request cuối trả 200, màn hình hiển thị đúng TanVuu</figcaption>
    <img src="${img('docs/evidence/hw3/network-slow3g.png')}" alt="">
    <p class="file">File: Lab4/Homework/docs/evidence/hw3/network-slow3g.png (log ghi qua Chrome DevTools Protocol, không phải ảnh chụp panel Network) · network-slow3g.json</p>
  </figure>

<h3 class="page-break">Tổng kết kiểm thử &amp; Definition of Done</h3>
<table>
  <tr><th>Hạng mục</th><th>Lệnh / Công cụ</th><th>Kết quả</th></tr>
  <tr><td>HW1 component / routing test</td><td><code>hw1: npm test</code> — Vitest + RTL + axe-core</td><td class="ok">21/21 pass (2 file)</td></tr>
  <tr><td>HW2 client test</td><td><code>hw2/client: npm test</code> — Vitest + RTL + user-event</td><td class="ok">35/35 pass (3 file)</td></tr>
  <tr><td>HW2 API test</td><td><code>hw2/server: npm test</code> — Supertest + mongodb-memory-server</td><td class="ok">16/16 pass</td></tr>
  <tr><td>HW3 client test (rules, matrix, SLA timer, routing, form, axe)</td><td><code>hw3/client: npm test</code> — Vitest + RTL + fake timers</td><td class="ok">62/62 pass (5 file)</td></tr>
  <tr><td>HW3 API test (parity, 404, 409, 413)</td><td><code>hw3/server: npm test</code> — Supertest + mongodb-memory-server</td><td class="ok">12/12 pass</td></tr>
  <tr><td>Effect hook trong form tree (HW3)</td><td>Test đọc mã nguồn <code>src/form/*</code></td><td class="ok">0 useEffect</td></tr>
  <tr><td>Lint</td><td><code>npm run lint</code> — Oxlint (react, jsx-a11y)</td><td class="ok">0 warning, 0 error (cả 3 bài)</td></tr>
  <tr><td>Build &amp; code-splitting</td><td><code>npm run build</code></td><td class="ok">OK — chunk riêng <code>Lightbox-*.js</code> (HW1)</td></tr>
  <tr><td>Lighthouse /gallery · / (HW2) · /dossier/himass/appeal</td><td>Lighthouse (desktop, production build)</td><td class="ok">Perf ${lh.hw1.performance}/${lh.hw2.performance}/${lh.hw3.performance} · A11y 100 · BP 100 · SEO 100 · CLS 0</td></tr>
  <tr><td>Console DevTools &amp; tràn ngang 375px</td><td><code>scripts/evidence-homework.mjs</code> (Puppeteer)</td><td class="ok">0 warning/error · 0px tràn ngang</td></tr>
  <tr><td>Env guard MongoDB</td><td><code>MONGODB_URI= node server.js</code></td><td class="ok">Throw "MONGODB_URI missing"</td></tr>
  <tr><td>API cũ bị cấm (Router v5, Mongoose flag/callback, URI cứng)</td><td><code>grep</code></td><td class="ok">Không có</td></tr>
</table>
<p class="note"><b>Ghi chú trung thực:</b> máy không cài MongoDB nên test và demo HW2, HW3 chạy trên <code>mongodb-memory-server</code> (<code>npm run dev:memory</code>); server thật vẫn bắt buộc <code>MONGODB_URI</code>. Ảnh minh hoạ trong gallery và avatar được sinh bằng script <code>scripts/generate-images.py</code>, không phải ảnh thật. Thẻ swipe dùng <code>touch-action: none</code> (không phải <code>pan-y</code>) vì vuốt lên là "Super like". Chưa kiểm tra bằng screen reader thật (NVDA/Narrator). Hồ sơ Himass &amp; TanVuu là dữ liệu mô phỏng cho bài tập (UI có ghi chú), không phải phán quyết thật.</p>

<h3 class="page-break">AI Failure Audit (chi tiết trong <code>AI_FAILURE_AUDIT.md</code>)</h3>
<table>
  <tr><th>ID</th><th>Lỗi do AI tạo ra</th><th>Phát hiện bằng</th><th>Cách sửa</th></tr>
  <tr><td>AF-01</td><td><code>setSearchParams({})</code> (slide 30) xoá luôn <code>category</code> khi đóng lightbox</td><td>Vitest: <code>expected null to be 'landscape'</code></td><td>Updater <code>withParam(prev, 'photoId', null)</code> giữ param khác</td></tr>
  <tr><td>AF-02</td><td><code>startPos.x</code> null khi pointerup không có pointerdown; test AI viết vẫn báo 35/35 pass</td><td>Đọc console: <code>TypeError … reading 'x'</code></td><td>Guard null + test bắt event <code>error</code> của window</td></tr>
  <tr><td>AF-03</td><td>Countdown kiểu <code>count − 1</code> bị trôi giờ</td><td>Fake timers: 5 fail, <code>expected 599000 to be 479000</code></td><td>Tính <code>deadline − (Date.now() + offset)</code> + resync <code>visibilitychange</code></td></tr>
  <tr><td>AF-04</td><td><code>role="status"</code> thay vì <code>&lt;output&gt;</code> (lặp lại lỗi AI-05 của Exercise)</td><td>Oxlint jsx-a11y</td><td>Dùng <code>&lt;output&gt;</code></td></tr>
  <tr><td>AF-05</td><td>Nháy cong lệch contract; 2 thẻ <code>h2</code>; helper test so "Minh Anh, 22"</td><td>Vitest fail</td><td>Sửa theo contract, <code>h3</code> cho panel, sửa test</td></tr>
  <tr><td>AF-06</td><td>Đọc <code>Date.now()</code> trong render (render không thuần)</td><td>Tự review theo rule React</td><td>Chỉ suy ra từ state <code>now</code></td></tr>
  <tr><td>AF-07</td><td>Bảng ma trận 375px giấu cột cờ "Disproportionate"</td><td>Xem lại ảnh mobile (check tự động không bắt được)</td><td>Mỗi hàng thành thẻ, nhãn từ <code>data-label</code></td></tr>
  <tr><td>AF-08</td><td>Comment chứa chữ "useEffect" làm hỏng test guard; <code>tabIndex</code> trên wrapper</td><td>Vitest + Oxlint jsx-a11y</td><td>Sửa comment, bỏ <code>tabIndex</code></td></tr>
</table>
</body></html>`;

const htmlPath = path.join(root, 'docs/report.html');
writeFileSync(htmlPath, html);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle0' });
  const band = (side) =>
    `<div style="font-size:7pt;color:#475569;width:100%;padding:0 12mm;display:flex;justify-content:space-between;font-family:Segoe UI"><span>${FOOT}</span><span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
  await page.pdf({
    path: path.join(root, '24520511_NguyenVuHieu.pdf'),
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: band('top'),
    footerTemplate: band('bottom'),
    margin: { top: '16mm', bottom: '16mm', left: '12mm', right: '12mm' },
  });
} finally {
  await browser.close();
}
console.log('PDF written');
