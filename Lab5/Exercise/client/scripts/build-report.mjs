// Builds the evidence report PDF (same layout as the Lab 4 reports) from the captured evidence.
// Run from client/ after `npm run verify` and `npm run evidence`:  node scripts/build-report.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PUPPETEER_BUNDLE =
  process.env.PUPPETEER_BUNDLE ??
  'C:/Users/hieu0/AppData/Local/npm-cache/_npx/15c61037b1978c83/node_modules/chrome-devtools-mcp/build/src/third_party/index.js';
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const { puppeteer } = await import(pathToFileURL(PUPPETEER_BUNDLE).href);

const json = (rel) => JSON.parse(readFileSync(path.join(root, rel), 'utf8'));
const { summary } = json('docs/evidence/lighthouse-summary.json');
const lh = Object.fromEntries(summary.map((r) => [r.sprint, r]));
const verification = json('docs/verification.json');
const race = json('docs/evidence/sprint2-reels/race-50.json');
const ws = json('docs/evidence/sprint3-chat/websockets.json');
const wsVerify = json('docs/evidence/sprint3-chat/websockets-verify.json');
const webmcp = json('docs/evidence/agentic-webmcp/webmcp.json');

const img = (rel) => pathToFileURL(path.join(root, rel)).href;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FOOT = 'Lab 5 Exercise — Evidence Report (Sprint 1, 2, 3 + Agentic Web)';
const passed = verification.checks.filter((c) => c.passed).length;
const lhLabel = (r) => `Performance: ${r.performance}, Accessibility: ${r.accessibility}/100, Best Practices: ${r.bestPractices}/100, SEO: ${r.seo}`;
const pill = (r) => `<span class="pill">A11y: ${r.accessibility} | BP: ${r.bestPractices}</span>`;

function figure(n, caption, rel, { tall = false, wide = true, note = '' } = {}) {
  return `<figure class="card${wide ? ' wide' : ''}">
    <figcaption>${n}. ${esc(caption)}</figcaption>
    <img${tall ? ' class="tall"' : ''} src="${img(rel)}" alt="">
    <p class="file">File: Lab5/Exercise/${rel}${note ? ` ${esc(note)}` : ''}</p>
  </figure>`;
}

function sprintSection({ id, badge, title, subtitle, desktop, mobile, newPage }) {
  const dir = `docs/evidence/${id}`;
  return `
  <section class="banner${newPage ? ' page-break' : ''}"><span class="badge">${badge}</span><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div></section>
  ${figure(1, `Giao diện Desktop (1440×900px) — ${desktop}`, `${dir}/desktop-1440px.png`)}
  <div class="pair">
    ${figure(2, `Giao diện Mobile (375×812px) — ${mobile}`, `${dir}/mobile-375px.png`, { tall: true, wide: false })}
    ${figure(3, `Kiểm thử Google Lighthouse (${lhLabel(lh[id])})`, `${dir}/lighthouse-testing.png`, { tall: true, wide: false })}
  </div>`;
}

const checkRows = verification.checks
  .map((c) => `<tr><td>${c.id}</td><td>${esc(c.name)}</td><td class="${c.passed ? 'ok' : 'bad'}">${c.passed ? 'PASS' : 'FAIL'}</td></tr>`)
  .join('');

const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Lab 5 Exercise — Evidence Report</title>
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
  .ok { color: #166534; font-weight: 700; }
  .bad { color: #b91c1c; font-weight: 700; }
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
  .data { break-inside: avoid; }
</style></head><body>

<header class="top">
  <div>
    <h1>BÁO CÁO KẾT QUẢ THỰC HÀNH LAB 5<br>(EVIDENCE REPORT)</h1>
    <p class="meta">Học phần: Phát triển ứng dụng Web — Exercise Lab 5: Pure Reducer Architecture, Short-Video Reels, Real-Time &amp; Agentic Web — Tổng hợp hình ảnh giao diện (Desktop, Mobile), Google Lighthouse &amp; kiểm chứng Verification Contract<br>
    Student name: Nguyễn Vũ Hiếu<br>Student ID: 24520511</p>
  </div>
  <p class="stats"><b>Tổng số sprint:</b> 03 (Sprint 1, 2, 3) + Agentic Web<br><b>Tổng số hình ảnh:</b> 12 ảnh minh chứng<br><b>E2E (Chrome headless):</b> ${passed}/${verification.checks.length} check pass</p>
</header>

<p class="intro">Em viết report dựa trên template của AI tạo ra cụ thể như này để dễ tracking và chèn hình ảnh kết quả vào cho từng mục của bài tập.<br>
Link Github: <a href="https://github.com/BodybuilderOrCoder/24520511_NguyenVuHieu-WebDevHomework/tree/main/Lab5/Exercise">https://github.com/BodybuilderOrCoder/24520511_NguyenVuHieu-WebDevHomework/tree/main/Lab5/Exercise</a></p>

<table>
  <tr><th>Sprint</th><th>Chủ đề &amp; Kiến trúc cốt lõi</th><th>Desktop (1440px)</th><th>Mobile (375px)</th><th>Lighthouse Audit</th></tr>
  <tr><td><b>Sprint 1</b></td><td>Evidence Dashboard Shell — Pure useReducer + Split Context, Zero-Effect Pagination (Ex 0.1, 0.2)</td><td>desktop-1440px.png</td><td>mobile-375px.png</td><td>${pill(lh['sprint1-dashboard'])}</td></tr>
  <tr><td><b>Sprint 2</b></td><td>Handcam POV 60fps Reels &amp; Atomic Petition Counter (Ex 1.1, 1.2)</td><td>desktop-1440px.png</td><td>mobile-375px.png</td><td>${pill(lh['sprint2-reels'])}</td></tr>
  <tr><td><b>Sprint 3</b></td><td>Real-Time Agentic Chat Workspace (Ex 2.1, 2.2, 3.1, 3.2)</td><td>desktop-1440px.png</td><td>mobile-375px.png</td><td>${pill(lh['sprint3-chat'])}</td></tr>
</table>

${sprintSection({
  id: 'sprint1-dashboard',
  badge: 'S1',
  title: 'Sprint 1 — #JusticeForHimassTanVuu Evidence Dashboard Shell (Ex 0.1, 0.2)',
  subtitle: 'appReducer thuần (không side effect) + AppStateContext / AppDispatchContext tách riêng, ThemeToggle memo chỉ dùng dispatch, data-theme đồng bộ bằng useEffect([theme]); filter + totalPages + visibleItems tính trong render (0 useEffect), key={clip._id}, @container grid, 100dvh, clamp(), target 44×44px',
  desktop: 'Trang 1/3, 6 thẻ bằng chứng, bộ lọc người chơi aria-pressed',
  mobile: 'Container query chuyển 1 cột, không tràn ngang',
})}

${sprintSection({
  id: 'sprint2-reels',
  badge: 'S2',
  title: 'Sprint 2 — Handcam POV 60fps Reels & Atomic Petition Counter (Ex 1.1, 1.2)',
  subtitle: 'height: 100dvh + scroll-snap-type: y mandatory, object-fit: cover, IntersectionObserver({ threshold: 0.75 }) + play().catch() có điều kiện, observer.disconnect(); CSS @keyframes marquee translate3d (thay react-ticker), prefers-reduced-motion; Express 5 + Mongoose 8 PATCH /api/v2/reels/:id/endorse dùng $inc nguyên tử',
  desktop: 'Reel đầu tiên đang phát, HUD NOMINAL (fps · recoil · sync), nút aria-pressed và Endorse',
  mobile: 'Feed chiếm trọn phần viewport dưới header, đủ nút điều khiển',
  newPage: true,
})}

<section class="card wide data">
  <h3>4. Stress test 50 click đồng thời — Atomic $inc (docs/evidence/sprint2-reels/race-50.json)</h3>
  <table>
    <tr><th>Số request PATCH song song</th><th>HTTP 200</th><th>Endorsements trước</th><th>Endorsements sau</th><th>Thời gian</th></tr>
    <tr><td>${race.requests}</td><td>${race.ok}</td><td>${race.before}</td><td class="ok">${race.after} (+${race.after - race.before})</td><td>${race.durationMs} ms</td></tr>
  </table>
  <p class="note">Auto-pause khi cuộn nhanh (E2E S2-1): cuộn 6 thẻ trong &lt; 0,5 s → chỉ đúng 1 video đang phát và đó là thẻ đang hiển thị. CLS của feed = 0.</p>
</section>

${sprintSection({
  id: 'sprint3-chat',
  badge: 'S3',
  title: 'Sprint 3 — Real-Time Agentic Web Chat Workspace (Ex 2.1, 2.2)',
  subtitle: 'useRealtimeRoom deps [roomId, dispatch] + unbind_all / unsubscribe / disconnect; Firebase v10+ modular (initializeApp, getAuth, signInWithPopup) qua Auth Emulator; verifyFirebaseToken (401); MongoDB Change Stream insert → Pusher-protocol; aria-live="polite"; drawer @container 600px',
  desktop: '20 tin nhắn được đẩy realtime qua Change Stream vào Community Appeal Hub',
  mobile: 'Drawer phòng thu gọn (aria-expanded), composer khoá khi chưa đăng nhập',
  newPage: true,
})}

${figure(4, `Đếm WebSocket qua Chrome DevTools Protocol — ${ws.messagesPushed} tin nhắn: ${ws.socketsCreated} WebSocket được tạo, ${ws.socketsActive} đang mở; POST với token giả → HTTP ${ws.unauthorizedPost}`, 'docs/evidence/sprint3-chat/websocket-count.png', { note: '(log ghi qua CDP Network.webSocket*, không phải ảnh chụp panel Network)' })}

<section class="card data">
  <h3>5. Kiểm chứng WebSocket trong npm run verify (websockets-verify.json)</h3>
  <table>
    <tr><th>Tình huống</th><th>WS tạo</th><th>WS đang mở</th><th>Ghi chú</th></tr>
    <tr><td>Gửi 20 tin nhắn qua UI (đã đăng nhập)</td><td>${wsVerify.after20.created}</td><td class="ok">${wsVerify.after20.active}</td><td>Tab thứ hai nhận đủ 20 tin, không reload</td></tr>
    <tr><td>Đổi phòng appeal-hub → hen-ho</td><td>${wsVerify.afterSwitch.created}</td><td class="ok">${wsVerify.afterSwitch.active}</td><td>Socket cũ đóng trước khi dùng socket mới</td></tr>
    <tr><td>Burst ${wsVerify.burst.posted} tin trong ${wsVerify.burst.postedInMs} ms</td><td>${wsVerify.burst.wsCreated}</td><td class="ok">${wsVerify.burst.wsActive}</td><td>Hiển thị ${wsVerify.burst.rendered}/${wsVerify.burst.posted}, không trùng</td></tr>
  </table>
</section>

<section class="banner page-break"><span class="badge">AI</span><div><h2>Agentic Web — WebMCP Tools &amp; Human-in-the-Loop Consent (Ex 3.1, 3.2)</h2><p>searchEvidenceClips (readOnlyHint: true) và sendSupportMessage (readOnlyHint: false) đăng ký qua document/navigator.modelContext với inputSchema, gỡ bằng AbortSignal + unregisterTool khi unmount; tool ghi dữ liệu luôn chờ &lt;dialog&gt; xác nhận trước mọi request; /llms.txt + robots.txt</p></div></section>
${figure(1, `Agent gọi sendSupportMessage → dialog hiển thị nguyên văn (markup chỉ là text); bấm Cancel → "${webmcp.cancel.e}", ${webmcp.postRequestsAfterCancel} POST request`, 'docs/evidence/agentic-webmcp/consent-dialog.png', { wide: false })}
${figure(2, 'Bấm "Approve and post" → đúng 1 POST, tin nhắn quay về qua Change Stream với nhãn agent-assisted', 'docs/evidence/agentic-webmcp/agent-message-approved.png', { wide: false })}

<h3 class="page-break">Tổng kết kiểm thử &amp; Definition of Done</h3>
<table>
  <tr><th>Hạng mục</th><th>Lệnh / Công cụ</th><th>Kết quả</th></tr>
  <tr><td>Unit / Component test (client)</td><td><code>client: npm test</code> — Vitest + RTL</td><td class="ok">54/54 pass (7 file)</td></tr>
  <tr><td>API + realtime test (server)</td><td><code>server: npm test</code> — Supertest + replica set</td><td class="ok">25/25 pass (2 file)</td></tr>
  <tr><td>Lint</td><td><code>npm run lint</code> — Oxlint (react, jsx-a11y)</td><td class="ok">0 warning, 0 error</td></tr>
  <tr><td>E2E trên Chrome headless</td><td><code>npm run verify</code> (Puppeteer + CDP)</td><td class="ok">${passed}/${verification.checks.length} check pass</td></tr>
  <tr><td>Zero WebSocket leaks</td><td>CDP Network.webSocket*</td><td class="ok">1 socket / 20 tin + burst 50</td></tr>
  <tr><td>Zero redundant useEffect</td><td>Test đọc source + review</td><td class="ok">Không có trong EvidenceGrid / reducer</td></tr>
  <tr><td>Zero committed secrets</td><td><code>git ls-files</code>, <code>git log -p</code></td><td class="ok">Chỉ .env.example được commit</td></tr>
  <tr><td>Consent trên mọi tool ghi dữ liệu</td><td>E2E W-3, W-4, W-5</td><td class="ok">Cancel → 0 POST · Approve → 1 POST</td></tr>
  <tr><td>Lighthouse Evidence · Reels · Chat</td><td>Lighthouse (desktop)</td><td class="ok">A11y 100 · BP 100 · SEO 100 ở cả 3 tab</td></tr>
  <tr><td>Console DevTools</td><td>docs/verification.json</td><td class="ok">0 warning, 0 error</td></tr>
</table>

<table>
  <tr><th>ID</th><th>Check E2E (docs/verification.json)</th><th>Kết quả</th></tr>
  ${checkRows}
</table>

<p class="note"><b>Ghi chú trung thực:</b> Chrome dùng để kiểm chứng (${esc(verification.chrome)}) chưa có WebMCP tích hợp, nên các tool được gọi qua một harness giả lập đúng dạng W3C draft (registerTool / unregisterTool / AbortSignal) — chứng minh logic đăng ký, validate và consent, chưa phải một AI agent thật. Realtime chạy bằng pusher-js thật nối vào relay giao thức Pusher cục bộ; Pusher Channels cloud và Firebase project thật chưa được chạy vì không có key (đã có sẵn nhánh cấu hình). Firebase dùng Auth Emulator (demo-lab5) với firebase-admin.verifyIdToken thật. React DevTools Profiler không chạy được ở chế độ headless: việc ThemeToggle không render lại được chứng minh bằng unit test (memo bail-out, số lần render icon = 0). Styling dùng CSS thuần có token, chưa chuyển sang Tailwind / CSS Modules như slide gợi ý. Performance tab Chat là ${lh['sprint3-chat'].performance} do bundle Firebase.</p>

<h3>AI Failure Audit (chi tiết trong <code>AI_FAILURE_AUDIT.md</code>)</h3>
<table>
  <tr><th>ID</th><th>Lỗi do AI tạo ra</th><th>Phát hiện bằng</th><th>Cách sửa</th></tr>
  <tr><td>AI-01</td><td>Test dùng &lt;Profiler&gt; để "chứng minh" ThemeToggle không render — Profiler vẫn báo update khi cha render</td><td>Vitest fail</td><td>Đếm số lần render icon bên trong ThemeToggle (= 0)</td></tr>
  <tr><td>AI-02</td><td>Test quét source khớp nhầm comment; regex mất <code>\\b</code> (thành ký tự backspace)</td><td>Vitest, Oxlint no-control-regex</td><td>Chỉ bắt import/call thật, viết regex bằng String.raw</td></tr>
  <tr><td>AI-03</td><td><code>play().catch()</code> coi AbortError là autoplay bị chặn → video đã pause lại phát</td><td>E2E S2-1 FAIL (playing [0,6])</td><td>Chỉ retry muted khi NotAllowedError</td></tr>
  <tr><td>AI-04</td><td>Teardown theo slide (unsubscribe rồi disconnect) gây lỗi "WebSocket is already in CLOSING"</td><td>E2E A-2 FAIL + đọc mã pusher-js</td><td>Hoãn disconnect 1 tick để frame unsubscribe được gửi trước</td></tr>
  <tr><td>AI-05</td><td>aria-label trên &lt;p&gt;, heading-order, h2 trong role=feed, CLS 0.126, feed bị header che</td><td>Lighthouse + xem ảnh</td><td>Text ẩn, h2 ngoài feed, status line fixed, khoá trang 100dvh</td></tr>
  <tr><td>AI-06</td><td>History load ghi đè tin nhắn được push trong lúc chờ</td><td>Review code</td><td>Merge theo _id trong reducer</td></tr>
  <tr><td>AI-07</td><td>Test WebMCP sai: stub navigator kế thừa, unhandled rejection</td><td>Vitest fail</td><td>unstubAllGlobals, gắn expect trước khi click</td></tr>
  <tr><td>AI-08</td><td>Nới allow-list Oxlint để giấu warning (vi phạm project-rules)</td><td>Review theo rule</td><td>Hoàn tác, đổi tên biến</td></tr>
</table>

</body></html>`;

const htmlPath = path.join(root, 'docs/report.html');
writeFileSync(htmlPath, html);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle0' });
  const pdfPath = path.join(root, '24520511_NguyenVuHieu.pdf');
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    margin: { top: '16mm', bottom: '16mm', left: '12mm', right: '12mm' },
    headerTemplate: `<div style="font-size:7pt;color:#475569;width:100%;padding:0 12mm;display:flex;justify-content:space-between"><span>${FOOT}</span><span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    footerTemplate: `<div style="font-size:7pt;color:#475569;width:100%;padding:0 12mm;display:flex;justify-content:space-between"><span>${FOOT}</span><span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  });
  console.log(`PDF written: ${pdfPath}`);
} finally {
  await browser.close();
}
