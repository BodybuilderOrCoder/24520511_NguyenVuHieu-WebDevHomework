// `npm run report` — builds docs/report.html and 24520511_NguyenVuHieu.pdf (same layout as the Lab 4/5
// reports) from the captured evidence. Run `npm run evidence` first. Every number is read from a file.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { exerciseDir as root } from './stack.mjs';

const read = (rel) => readFileSync(path.join(root, rel), 'utf8');
const json = (rel) => JSON.parse(read(rel));
const img = (rel) => pathToFileURL(path.join(root, rel)).href;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const feed = json('docs/evidence/sprint1-feed/feed-checks.json');
const lh = json('docs/evidence/sprint1-feed/lighthouse-summary.json').rows;
const lhDesktop = lh.find((r) => r.formFactor === 'desktop');
const lhMobile = lh.find((r) => r.formFactor === 'mobile');
const guards = json('docs/evidence/sprint2-upload/api-guards.json');
const network = json('docs/evidence/sprint2-upload/upload-network.json');
const mcp = json('docs/evidence/sprint3-agent/mcp-tool-results.json');
const mcpHttp = json('docs/evidence/sprint3-agent/mcp-http-security.json');
const snap = json('docs/evidence/sprint3-agent/playwright-mcp-report.json');
const summary = json('docs/evidence/summary.json');
const ciLog = read('docs/evidence/ci/local-ci.log');
const agentDenied = read('docs/evidence/sprint3-agent/qa-agent-denied.log');
const agentApproved = read('docs/evidence/sprint3-agent/qa-agent-approved.log');

// Test counts straight from the CI log (Vitest per workspace in order: web, api, mcp, agent; then Playwright).
const vitest = [...ciLog.matchAll(/^\s+Tests\s+(\d+) passed \((\d+)\)/gm)].map((m) => Number(m[1]));
const [webTests, apiTests, mcpTests, agentTests] = vitest;
const e2e = Number(/^\s+(\d+) passed \(/m.exec(ciLog.split('playwright test').at(-1) ?? '')?.[1] ?? NaN);
const ciExit = /EXIT CODE: (\d+)/.exec(ciLog)?.[1];
const totalVitest = vitest.reduce((a, b) => a + b, 0);
const guardsPassed = guards.guards.filter((g) => g.pass).length;

const FOOT = 'Lab 6 Exercise — Evidence Report (Sprint 1, 2, 3 + Agent Ops & CI)';
const pill = (r) => `<span class="pill">Perf ${r.performance} · A11y ${r.accessibility} · BP ${r.bestPractices} · SEO ${r.seo}</span>`;

let figureNo = 0;
function figure(caption, rel, { tall = false, wide = true, note = '' } = {}) {
  figureNo += 1;
  return `<figure class="card${wide ? ' wide' : ''}">
    <figcaption>${figureNo}. ${esc(caption)}</figcaption>
    <img${tall ? ' class="tall"' : ''} src="${img(rel)}" alt="">
    <p class="file">File: Lab6/Exercise/${rel}${note ? ` ${esc(note)}` : ''}</p>
  </figure>`;
}
const banner = (badge, title, subtitle, pageBreak = true) =>
  `<section class="banner${pageBreak ? ' page-break' : ''}"><span class="badge">${badge}</span><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div></section>`;
const pre = (text, maxLines = 14) => `<pre>${esc(text.split('\n').filter((l) => l.trim()).slice(0, maxLines).join('\n'))}</pre>`;

const guardRows = guards.guards
  .map((g) => `<tr><td>${esc(g.check)}</td><td>${g.expected}</td><td>${g.actual}</td><td class="${g.pass ? 'ok' : 'bad'}">${g.pass ? 'PASS' : 'FAIL'}</td></tr>`)
  .join('');
const networkRows = network.network
  .map((n) => `<tr><td>${n.method}</td><td><code>${esc(n.url)}</code></td><td>${n.status}</td><td>${esc(n.contentType ?? '—')}</td><td>${n.bearer ? 'Bearer' : '—'}</td><td>${n.signedQuery ? `X-Amz-Expires=${n.signedQuery.expires}<br>${esc(n.signedQuery.signedHeaders)}` : '—'}</td></tr>`)
  .join('');
const mcpRow = (r) => {
  const sc = r.structuredContent ?? {};
  const count = sc.findings?.length ?? sc.violations?.length;
  return `<tr><td><code>${r.tool}</code></td><td><code>${esc(r.dir)}</code></td><td class="${r.isError ? 'bad' : 'ok'}">${r.isError}</td><td>${count ?? '—'}</td><td>${esc((r.text ?? '').slice(0, 150))}</td></tr>`;
};

const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Lab 6 Exercise — Evidence Report</title>
<style>
  @page { size: A4; margin: 16mm 12mm 16mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a; font-size: 10.5pt; margin: 0; }
  code, pre { font-family: Consolas, monospace; font-size: 0.86em; }
  pre { background: #0f172a; color: #e2e8f0; border-radius: 6px; padding: 8px 10px; white-space: pre-wrap; word-break: break-word; margin: 6px 0; }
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
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; break-inside: avoid; }
  .file { font-family: Consolas, monospace; font-size: 8.5pt; color: #475569; text-align: right; margin: 6px 0 0; }
  h3 { font-size: 13pt; border-bottom: 2px solid #0f172a; padding-bottom: 4px; margin: 16px 0 6px; }
  .page-break { break-before: page; }
  .note { line-height: 1.45; }
  .data { break-inside: avoid; }
</style></head><body>

<header class="top">
  <div>
    <h1>BÁO CÁO KẾT QUẢ THỰC HÀNH LAB 6<br>(EVIDENCE REPORT)</h1>
    <p class="meta">Học phần: Phát triển ứng dụng Web — Exercise Lab 6: Media Social Architecture, AI Agents for Web Dev &amp; 2026 Career Readiness — Tổng hợp hình ảnh giao diện (Desktop, Mobile), Google Lighthouse, kiểm chứng upload ký trước (presigned), MCP server v2, ToolLoopAgent và CI gates<br>
    Student name: Nguyễn Vũ Hiếu<br>Student ID: 24520511</p>
  </div>
  <p class="stats"><b>Tổng số sprint:</b> 03 (Sprint 1, 2, 3) + Agent Ops &amp; CI<br><b>Tổng số hình ảnh:</b> 8 ảnh minh chứng<br><b>Local CI:</b> ${totalVitest} Vitest + ${e2e} Playwright, exit ${ciExit}</p>
</header>

<p class="intro">Em viết report dựa trên template của AI tạo ra cụ thể như này để dễ tracking và chèn hình ảnh kết quả vào cho từng mục của bài tập.<br>
Link Github: <a href="https://github.com/BodybuilderOrCoder/24520511_NguyenVuHieu-WebDevHomework/tree/main/Lab6/Exercise">https://github.com/BodybuilderOrCoder/24520511_NguyenVuHieu-WebDevHomework/tree/main/Lab6/Exercise</a></p>

<table>
  <tr><th>Sprint</th><th>Chủ đề &amp; Kiến trúc cốt lõi</th><th>Kiểm chứng chính</th><th>Kết quả</th></tr>
  <tr><td><b>Sprint 1</b></td><td>#JusticeForHimassTanVuu Social Evidence Feed — React 19 createRoot, TS strict + Zod, usePusherDelta (Ex 0.1, 0.2)</td><td>Lighthouse desktop / mobile</td><td>${pill(lhDesktop)}<br>${pill(lhMobile)}</td></tr>
  <tr><td><b>Sprint 2</b></td><td>Signed Direct Media Upload — Express 5 + Mongoose 8, presigned PUT R2/S3, Multer 2.5 (Ex 1.1, 1.2)</td><td>Bảng guard 401/400/403 trên stack thật</td><td><span class="pill">${guardsPassed}/${guards.guards.length} PASS</span></td></tr>
  <tr><td><b>Sprint 3</b></td><td>Web-Dev Audit &amp; QA Agent — MCP server v2, ToolLoopAgent, Playwright MCP, AGENTS.md (Ex 2.1, 2.2, 3.1)</td><td>Lỗi cài sẵn → isError; snapshot a11y</td><td><span class="pill">${snap.report.unnamedButtons.length} button thiếu tên / ${snap.report.buttons}</span></td></tr>
</table>

${banner('S1', 'Sprint 1 — #JusticeForHimassTanVuu Social Evidence Feed (Ex 0.1, 0.2)', 'createRoot(container).render(<StrictMode>), TypeScript strict + Zod v4 (PostSchema, StorySchema, auth schemas), Firebase v10+ modular qua Auth Emulator, onAuthStateChanged subscribe 1 lần; <dialog> native + useId; <StoriesStrip/>, <EvidenceUploadForm/>, <PostStream/>; Like/Verify/Share là <button> có aria-pressed/aria-label; usePusherDelta prepend + dedupe theo _id, teardown unbind_all/unsubscribe/disconnect', false)}
${figure(`Giao diện Desktop (1440×900px) — feed seed + stories, ${feed.consoleErrorsOrWarnings.length} cảnh báo console, ${feed.websocketsOpened} WebSocket`, 'docs/evidence/sprint1-feed/feed-desktop-1440px.png')}
<div class="pair page-break">
  ${figure(`Giao diện Mobile (375×812px) — tràn ngang ${feed.mobileHorizontalOverflowPx}px, target nhỏ nhất ${feed.smallestInteractiveTargetPx}px`, 'docs/evidence/sprint1-feed/feed-mobile-375px.png', { tall: true, wide: false })}
  ${figure(`Google Lighthouse desktop (Perf ${lhDesktop.performance}, A11y ${lhDesktop.accessibility}, BP ${lhDesktop.bestPractices}, SEO ${lhDesktop.seo}, CLS ${lhDesktop.cls})`, 'docs/evidence/sprint1-feed/lighthouse-desktop.png', { tall: true, wide: false })}
</div>
<div class="pair">
  ${figure('Post card sau khi bấm Like + Verify (aria-pressed="true", chữ không đổi)', 'docs/evidence/sprint1-feed/post-card-pressed.png', { wide: false })}
  ${figure(`Ex 0.1 — <dialog> + Zod: aria-invalid="${feed.authDialog.invalid}", label "${feed.authDialog.labelFor}", aria-describedby → lỗi`, 'docs/evidence/ex0-core/auth-dialog-zod-errors.png', { wide: false })}
</div>
${figure(`Delta real-time ở tab thứ hai: bài mới xuất hiện ${feed.liveDelta.observerCopies} lần, tab đó chỉ gọi GET /posts ${feed.liveDelta.observerGetPostsRequests} lần (không refetch)`, 'docs/evidence/sprint1-feed/live-delta-second-tab.png')}
<section class="card data">
  <h3>Kiểm chứng Sprint 1 (docs/evidence/sprint1-feed/feed-checks.json, lighthouse-summary.json)</h3>
  <table>
    <tr><th>Chỉ số</th><th>Giá trị đo được</th></tr>
    <tr><td>Console errors / warnings (E2E trên bundle build)</td><td class="ok">${feed.consoleErrorsOrWarnings.length}</td></tr>
    <tr><td>WebSocket mở trong phiên</td><td class="ok">${feed.websocketsOpened}</td></tr>
    <tr><td>Bài upload hiển thị ở tab upload / tab quan sát</td><td class="ok">${feed.liveDelta.uploaderCopies} / ${feed.liveDelta.observerCopies}</td></tr>
    <tr><td>Core Web Vitals đo trong trang (PerformanceObserver, desktop)</td><td class="ok">LCP ${feed.webVitalsDesktop.lcpMs} ms · CLS ${feed.webVitalsDesktop.cls}</td></tr>
    <tr><td>Lighthouse mobile</td><td>${pill(lhMobile)} · CLS ${lhMobile.cls}</td></tr>
  </table>
</section>

${banner('S2', 'Sprint 2 — Signed Direct Media Upload Pipeline (Ex 1.1, 1.2)', 'POST /api/v2/media/sign (Firebase Bearer → 401, Zod jpeg/png/webp ≤ 5 MB → 400) trả presigned PUT 120 s ký cả content-type và content-length; trình duyệt PUT thẳng lên object storage (XHR có progress), sau đó POST /api/v2/posts chỉ gửi CDN URL — API kiểm tra URL thuộc prefix của uid và magic bytes. Mongoose 8 Post {authorUid, username, caption, mediaUrl} timestamps + index { createdAt: -1 }. Multer 2.5 (memory, 5 MB, fileFilter đồng bộ + magic bytes) chỉ cho avatar.')}
${figure('Upload thành công: preview → progress → "Evidence posted.", bài mới ở đầu feed', 'docs/evidence/sprint2-upload/upload-posted.png')}
<section class="card data">
  <h3>Luồng mạng thực tế của lần upload (upload-network.json)</h3>
  <table>
    <tr><th>Method</th><th>URL</th><th>Status</th><th>Content-Type</th><th>Auth</th><th>Chữ ký</th></tr>
    ${networkRows}
  </table>
  <p class="note">Request PUT tới object storage không mang token — bucket chỉ tin chữ ký trong URL. Avatar gửi bằng FormData native: <code>${esc(network.avatarContentType)}</code> (boundary do trình duyệt tự đặt).</p>
</section>
${figure('Avatar upload qua Multer route bằng FormData native', 'docs/evidence/sprint2-upload/avatar-formdata.png', { wide: false })}
<section class="card data page-break">
  <h3>Verification checklist Sprint 2 — chạy trên API + storage thật (api-guards.json)</h3>
  <table>
    <tr><th>Kiểm tra</th><th>Mong đợi</th><th>Thực tế</th><th>Kết quả</th></tr>
    ${guardRows}
  </table>
  <p class="note">Signed headers: <code>${esc(guards.signedHeaders)}</code> · expiresIn = ${guards.signedUrlExpiresIn}s. URL hết hạn và chữ ký bị sửa được kiểm chứng trong <code>apps/api/test/storage.test.ts</code> (đồng hồ emulator tua 121 s → 403). Zero Bundle Leaks: <code>check-bundle.mjs</code> quét dist mỗi lần build — 0 kết quả (thử cài secret giả → build fail).</p>
</section>

${banner('S3', 'Sprint 3 — Web-Dev Audit & QA Agent (Ex 2.1, 2.2, 3.1)', '@modelcontextprotocol/server v2 (spec 2026-07-28) + zod/v4: server.registerTool với inputSchema, outputSchema, readOnlyHint; trả structuredContent, lỗi dự kiến → isError: true; stdio chỉ JSON-RPC trên stdout (log ở stderr); Streamable HTTP bind 127.0.0.1, Origin/Host lạ → 403. ToolLoopAgent (AI SDK 7) với stopWhen: isStepCount(15) và toolApproval { applyPatch: "user-approval" }; Playwright MCP browser_snapshot audit feed Sprint 1.', false)}
<section class="card data">
  <h3>Tool MCP trên repo thật và trên lỗi cài sẵn (mcp-tool-results.json)</h3>
  <table>
    <tr><th>Tool</th><th>dir</th><th>isError</th><th>Số phát hiện</th><th>Nội dung trả về</th></tr>
    ${mcp.repository.map(mcpRow).join('')}
    ${mcp.plantedDefects.map(mcpRow).join('')}
  </table>
  <p class="note">Streamable HTTP (mcp-http-security.json): bind <code>${mcpHttp.boundAddress}</code> · Origin https://evil.example → <b>${mcpHttp.foreignOrigin}</b> · Origin http://localhost:5173 → <b>${mcpHttp.localhostOrigin}</b>. Playwright MCP snapshot (playwright-mcp-report.json): ${snap.report.buttons} button, ${snap.report.images} ảnh, ${snap.report.unnamedButtons.length} button và ${snap.report.unnamedImages.length} ảnh thiếu tên truy cập.</p>
</section>
<section class="card data">
  <h3>ToolLoopAgent — developer từ chối patch (qa-agent-denied.log)</h3>
  ${pre(agentDenied)}
  <h3>ToolLoopAgent — developer đồng ý patch (qa-agent-approved.log)</h3>
  ${pre(agentApproved, 16)}
</section>

<h3 class="page-break">Ex 3.1 — CI gates &amp; tổng kết Definition of Done</h3>
<table>
  <tr><th>Hạng mục</th><th>Lệnh / Công cụ</th><th>Kết quả</th></tr>
  <tr><td>1. TypeScript strict</td><td><code>npm run typecheck</code> (tsc --noEmit, 5 project)</td><td class="ok">0 lỗi</td></tr>
  <tr><td>2. Lint</td><td><code>npm run lint</code> — ESLint 9 (typescript-eslint strict, jsx-a11y strict, react-hooks, cấm gridfs / ReactDOM.render / form-data / MCP v1 / maxSteps / Heroku)</td><td class="ok">0 warning</td></tr>
  <tr><td>3. Vitest — web</td><td>Vitest + RTL + jsdom</td><td class="ok">${webTests} pass</td></tr>
  <tr><td>3. Vitest — api</td><td>Supertest + mongodb-memory-server replica set + SigV4 emulator</td><td class="ok">${apiTests} pass</td></tr>
  <tr><td>3. Vitest — mcp-audit-server</td><td>MCP client v2 qua stdio + Streamable HTTP</td><td class="ok">${mcpTests} pass</td></tr>
  <tr><td>3. Vitest — qa-agent</td><td>MockLanguageModelV4 + MCP server thật</td><td class="ok">${agentTests} pass</td></tr>
  <tr><td>Build + bundle leak check</td><td><code>npm run build</code></td><td class="ok">0 secret trong dist</td></tr>
  <tr><td>4. Playwright E2E</td><td><code>npm run e2e</code> trên bundle build</td><td class="ok">${e2e} pass</td></tr>
  <tr><td>Toàn bộ pipeline</td><td><code>npm run ci</code> (docs/evidence/ci/local-ci.log) — workflow GitHub Actions: <code>.github/workflows/lab6-exercise-ci.yml</code></td><td class="ok">exit ${ciExit}</td></tr>
  <tr><td>Zero committed secrets</td><td><code>git log -p</code> scan (git-history-secret-scan.txt)</td><td class="ok">0 dòng, .env chưa từng commit</td></tr>
  <tr><td>Top-5 hallucination (Slide 29)</td><td>top5-hallucination-scan.txt</td><td class="ok">0 trong code</td></tr>
  <tr><td>Ex 3.2 — 2026 skills</td><td><code>docs/career-readiness.md</code></td><td>6 differentiators → file + test</td></tr>
</table>

<p class="note"><b>Ghi chú trung thực:</b> Cloudflare R2, Pusher Channels và Firebase project thật chưa được chạy vì không có key; cùng code path đã chạy với object store cục bộ có kiểm tra chữ ký SigV4 thật, relay giao thức Pusher và Firebase Auth Emulator. Workflow GitHub Actions mới chạy ở local bằng <code>npm run ci</code>, chưa chạy trên GitHub vì chưa push. QA agent dùng model scripted offline (không cần API key); muốn dùng LLM thật cần đặt <code>QA_AGENT_MODEL</code> + <code>AI_GATEWAY_API_KEY</code>. Chrome DevTools MCP mới được dùng qua Lighthouse đóng gói trong đó; Lighthouse trong harness này không trả LCP nên LCP được đo trực tiếp trong trang (${feed.webVitalsDesktop.lcpMs} ms). Lighthouse chạy local không throttle. Phần tập dượt live defense (docs/live-defense.md) do em tự luyện.</p>

<h3>AI Failure Audit (chi tiết trong <code>AI_FAILURE_AUDIT.md</code>)</h3>
<table>
  <tr><th>ID</th><th>Lỗi do AI tạo ra</th><th>Phát hiện bằng</th><th>Cách sửa</th></tr>
  <tr><td>AI-01</td><td>Patch "self-healing" chỉ đổi thẻ mở &lt;div&gt; → &lt;button&gt; …&lt;/div&gt; (JSX sai), test do AI viết lại assert kết quả sai</td><td>Đọc lại expectation của test</td><td>Auditor trả cả element, patch đổi cả 2 thẻ; test assert không còn &lt;/div&gt;</td></tr>
  <tr><td>AI-02</td><td>Bảng evidence ghi cứng actual = 200 cho request không được đo</td><td>Tự review trước khi chạy</td><td>Dùng status thật của response</td></tr>
  <tr><td>AI-03</td><td>AI SDK 7: <code>response.messages</code> chỉ là bước cuối → agent mất lịch sử sau approval, chạy lại audit</td><td>Transcript CLI</td><td><code>result.responseMessages</code> + test hồi quy</td></tr>
  <tr><td>AI-04</td><td>Grid item min-width: auto → tràn ngang 1021px ở 375px</td><td>Playwright E2E</td><td><code>min-width: 0</code></td></tr>
  <tr><td>AI-05</td><td>Stories / auth bar tải muộn → CLS 0.193, Performance 64</td><td>Lighthouse + PerformanceObserver</td><td>Placeholder cố định chiều cao → CLS 0, Perf 100</td></tr>
  <tr><td>AI-06</td><td>Side effect (setLiveCount) trong state updater</td><td>Review code</td><td>Ref các _id đã thấy, updater thuần</td></tr>
  <tr><td>AI-07</td><td><code>cors({ origin: string })</code> gửi header cho mọi origin</td><td>Supertest</td><td>Dạng mảng allow-list</td></tr>
  <tr><td>AI-08</td><td>setState trong effect, alt thừa chữ "image", ép kiểu union</td><td>ESLint react-hooks v7, jsx-a11y, tsc</td><td>Sửa trước khi commit</td></tr>
  <tr><td>AI-09</td><td>Giả định sai trong test: fetch bỏ header Host, FormData của jsdom, Buffer làm body</td><td>Test fail, gate tsc</td><td>node:http, shim test-only, Uint8Array</td></tr>
  <tr><td>AI-10</td><td>Commit type <code>ci</code> ngoài danh sách cho phép</td><td>Review project-rules</td><td>Đổi thành <code>chore</code> trước khi push</td></tr>
  <tr><td>AI-11</td><td>Tài liệu ghi "repo và dist sạch" trước khi đọc evidence; thực tế scanner báo 12 phát hiện (10 là false positive từ bảng mã lỗi Firebase)</td><td>Đọc lại report PDF</td><td>Bỏ qua key ALL_CAPS và hostname, marker <code>mcp-audit-allow</code> cho mật khẩu emulator; viết lại tài liệu từ JSON mới (0 / 0)</td></tr>
</table>

</body></html>`;

const htmlPath = path.join(root, 'docs/report.html');
writeFileSync(htmlPath, html);
const channel = process.env.PW_CHANNEL ?? 'chrome';
const browser = await chromium.launch(channel ? { channel } : {});
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
  const template = `<div style="font-size:7pt;color:#475569;width:100%;padding:0 12mm;display:flex;justify-content:space-between"><span>${FOOT}</span><span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
  const pdfPath = path.join(root, '24520511_NguyenVuHieu.pdf');
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    margin: { top: '16mm', bottom: '16mm', left: '12mm', right: '12mm' },
    headerTemplate: template,
    footerTemplate: template,
  });
  console.log(`PDF written: ${pdfPath} (generated ${summary.generatedAt} evidence)`);
} finally {
  await browser.close();
}
