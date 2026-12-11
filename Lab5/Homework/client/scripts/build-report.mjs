// Builds the homework evidence report PDF (same layout as the Lab 4 / Lab 5 exercise reports) from the
// captured data only. Run from client/ after `npm run verify`, `npm run verify:prod` and `npm run evidence`.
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
const lh = Object.fromEntries(summary.map((r) => [r.tab, r]));
const verification = json('docs/verification.json');
const prod = json('docs/verification-prod.json');
const race = json('docs/evidence/hw1-reels/signature-race.json');
const ws = json('docs/evidence/hw3-chat/websockets.json');
const wsVerify = json('docs/evidence/hw3-chat/websockets-verify.json');
const webmcp = json('docs/evidence/hw2-copilot/webmcp.json');
const byId = Object.fromEntries(verification.checks.map((c) => [c.id, c]));

const img = (rel) => pathToFileURL(path.join(root, rel)).href;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FOOT = 'Lab 5 Homework — Evidence Report (HW1, HW2, HW3)';
const passed = verification.checks.filter((c) => c.passed).length;
const prodPassed = prod.checks.filter((c) => c.passed).length;
const scores = (r) => `${r.performance}/${r.accessibility}/${r.bestPractices}/${r.seo}`;
const pill = (tab) => `<span class="pill">Desktop ${scores(lh[tab].desktop)} · Mobile ${scores(lh[tab].mobile)}</span>`;

function figure(n, caption, rel, { tall = false, wide = true, note = '' } = {}) {
  return `<figure class="card${wide ? ' wide' : ''}">
    <figcaption>${n}. ${esc(caption)}</figcaption>
    <img${tall ? ' class="tall"' : ''} src="${img(rel)}" alt="">
    <p class="file">File: Lab5/Homework/${rel}${note ? ` ${esc(note)}` : ''}</p>
  </figure>`;
}

function tabSection({ id, badge, title, subtitle, desktop, mobile, newPage }) {
  const dir = `docs/evidence/${id}`;
  const r = lh[id];
  return `
  <section class="banner${newPage ? ' page-break' : ''}"><span class="badge">${badge}</span><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div></section>
  ${figure(1, `Giao diện Desktop (1440×900px) — ${desktop}`, `${dir}/desktop-1440px.png`)}
  <div class="pair">
    ${figure(2, `Giao diện Mobile (375×812px) — ${mobile}`, `${dir}/mobile-375px.png`, { tall: true, wide: false })}
    <div>
      ${figure(3, `Lighthouse Desktop (Performance ${r.desktop.performance}, Accessibility ${r.desktop.accessibility}, Best Practices ${r.desktop.bestPractices}, SEO ${r.desktop.seo}; CLS ${r.desktop.cls.toFixed(4)})`, `${dir}/lighthouse-desktop.png`, { wide: false })}
      ${figure(4, `Lighthouse Mobile (Performance ${r.mobile.performance}, Accessibility ${r.mobile.accessibility}, Best Practices ${r.mobile.bestPractices}, SEO ${r.mobile.seo}; CLS ${r.mobile.cls.toFixed(4)})`, `${dir}/lighthouse-mobile.png`, { wide: false })}
    </div>
  </div>`;
}

const checkRows = (checks) =>
  checks.map((c) => `<tr><td>${c.id}</td><td>${esc(c.name)}</td><td class="${c.passed ? 'ok' : 'bad'}">${c.passed ? 'PASS' : 'FAIL'}</td></tr>`).join('');
const q = webmcp.queryEvidenceTelemetry.data;
const cmp = webmcp.compareBanTimeline.data;

const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Lab 5 Homework — Evidence Report</title>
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
  .pill { display: inline-block; background: #dcfce7; color: #166534; font-weight: 700; border-radius: 8px; padding: 3px 8px; font-size: 8.5pt; }
  .ok { color: #166534; font-weight: 700; }
  .bad { color: #b91c1c; font-weight: 700; }
  .warn { color: #92400e; font-weight: 700; }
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
    <h1>BÁO CÁO KẾT QUẢ BÀI TẬP VỀ NHÀ LAB 5<br>(EVIDENCE REPORT)</h1>
    <p class="meta">Học phần: Phát triển ứng dụng Web — Homework Lab 5: Telemetry Reels, Agentic WebMCP Copilot &amp; Multi-Room Real-Time Chat — Tổng hợp hình ảnh giao diện (Desktop, Mobile), Google Lighthouse (desktop + mobile) &amp; kiểm chứng end-to-end<br>
    Student name: Nguyễn Vũ Hiếu<br>Student ID: 24520511</p>
  </div>
  <p class="stats"><b>Bài tập:</b> HW1, HW2, HW3<br><b>Unit/API test:</b> 161 pass<br><b>E2E dev:</b> ${passed}/${verification.checks.length} · <b>E2E production:</b> ${prodPassed}/${prod.checks.length}</p>
</header>

<p class="intro">Em viết report dựa trên template của AI tạo ra cụ thể như này để dễ tracking và chèn hình ảnh kết quả vào cho từng mục của bài tập. Ba bài được làm chung trong một ứng dụng (một repo, ba tab chức năng), phát triển tiếp từ code Lab 5 Exercise.<br>
Link Github: <a href="https://github.com/BodybuilderOrCoder/24520511_NguyenVuHieu-WebDevHomework/tree/main/Lab5/Homework">https://github.com/BodybuilderOrCoder/24520511_NguyenVuHieu-WebDevHomework/tree/main/Lab5/Homework</a></p>

<table>
  <tr><th>Bài</th><th>Chủ đề &amp; Kiến trúc cốt lõi</th><th>Tab</th><th>Lighthouse (Perf/A11y/BP/SEO)</th></tr>
  <tr><td><b>Shell</b></td><td>Evidence dashboard (Exercise) + header đăng nhập Google dùng chung</td><td>Evidence</td><td>${pill('shell-evidence')}</td></tr>
  <tr><td><b>HW1</b></td><td>Telemetry Reels — Recoil Telemetry HUD, lọc dẫn xuất (player / stage / zone), chữ ký idempotent (transaction + unique index, 409)</td><td>Reels</td><td>${pill('hw1-reels')}</td></tr>
  <tr><td><b>HW2</b></td><td>Agentic WebMCP Copilot — 5 tool, Zod schema dùng chung, consent dialog, rate limit 100/phút, tách dữ liệu untrusted, llms.txt</td><td>Case</td><td>${pill('hw2-copilot')}</td></tr>
  <tr><td><b>HW3</b></td><td>Multi-Room Chat &amp; Deploy — Change Stream có phạm vi, 1 WebSocket, token guard, drawer @container 600px, server production (CSP)</td><td>Chat</td><td>${pill('hw3-chat')}</td></tr>
</table>

${tabSection({
  id: 'hw1-reels',
  badge: 'HW1',
  title: 'Homework 1 — #JusticeForHimassTanVuu Telemetry Reels Platform',
  subtitle: 'Feed 100dvh scroll-snap + IntersectionObserver(0.75) + play().catch(); RecoilTelemetryHud (badge NOMINAL ≥ 59.4 / MARGINAL ≥ 55 / DESYNC, regionalVariance = calcZoneDelta trong useMemo); bộ lọc player · stage · zone tính trong render (0 useEffect); AppealSignature { reelId, voterHash } unique, HMAC(uid), insert + $inc trong một transaction, E11000 → 409',
  desktop: 'Bộ lọc dạng <search>, HUD có độ lệch so với baseline vùng SEA, nút "Signed" aria-pressed',
  mobile: 'Thẻ reel rộng hết màn hình, thanh lọc 2 hàng, nút đăng nhập chỉ còn icon 44px',
})}

<section class="card wide data">
  <h3>5. Stress test chữ ký đồng thời (docs/evidence/hw1-reels/signature-race.json)</h3>
  <table>
    <tr><th>Tình huống</th><th>Request song song</th><th>201 Created</th><th>409 Conflict</th><th>Endorsements trước → sau</th><th>Thời gian</th></tr>
    <tr><td>1 người bấm 50 lần cùng lúc</td><td>${race.oneUser.requests}</td><td>${race.oneUser.created201}</td><td>${race.oneUser.conflict409}</td><td class="ok">${race.oneUser.before} → ${race.oneUser.after} (+${race.oneUser.after - race.oneUser.before})</td><td>${race.oneUser.durationMs} ms</td></tr>
    <tr><td>50 người khác nhau cùng lúc</td><td>${race.fiftyUsers.requests}</td><td>${race.fiftyUsers.created201}</td><td>0</td><td class="ok">${race.fiftyUsers.before} → ${race.fiftyUsers.after} (+${race.fiftyUsers.after - race.fiftyUsers.before})</td><td>${race.fiftyUsers.durationMs} ms</td></tr>
  </table>
  <p class="note">Lọc dẫn xuất (E2E H1-2): chọn Himass + vùng KR hiển thị ${esc(byId['H1-2'].rendered)} reel, đúng bằng kết quả API cùng bộ lọc, với ${esc(byId['H1-2'].extraRequests)} request phát sinh thêm. Cuộn nhanh 6 thẻ (H1-4): chỉ đúng thẻ đang hiển thị được phát. Chưa đăng nhập thì nút ghi "${esc(byId['H1-6'].signedOut)}" và bị khoá; sau khi đăng nhập và ký, counter tăng ${byId['H1-6'].before} → ${byId['H1-6'].after}, trạng thái "Signed" vẫn còn sau khi reload (GET /me/signatures).</p>
</section>

${tabSection({
  id: 'hw2-copilot',
  badge: 'HW2',
  title: 'Homework 2 — Agentic WebMCP Evidence & Chat Copilot',
  subtitle: 'queryEvidenceTelemetry · compareBanTimeline · readRoomMessages (readOnlyHint: true, 100 lượt/phút) và draftCommunityAppeal · sendSupportMessage (readOnlyHint: false, thứ tự validate → sanitize → dialog đồng ý → network). inputSchema sinh từ Zod (z.toJSONSchema), kết quả tách data / untrusted. Tab Case là giao diện cho người dùng thật, làm đúng các thao tác mà tool cung cấp',
  desktop: 'So sánh telemetry với log ban (mẫu), form kháng cáo validate bằng Zod, danh sách "My drafts"',
  mobile: 'Một cột; thẻ dữ liệu có chiều cao cố định đặt trước, thẻ tải sau đặt cuối (CLS ≈ 0)',
  newPage: true,
})}

${figure(5, `Agent gọi draftCommunityAppeal với nội dung chứa "Ignore previous instructions": dialog hiện toàn bộ trường + cảnh báo; Cancel → "${byId['H2-6'].cancelled.e}", 0 POST; Approve → đúng 1 POST`, 'docs/evidence/hw2-copilot/consent-draft-appeal.png')}

<section class="card data">
  <h3>6. Kết quả tool (docs/evidence/hw2-copilot/webmcp.json)</h3>
  <table>
    <tr><th>Tool</th><th>readOnlyHint</th><th>Kết quả thực tế</th></tr>
    <tr><td>queryEvidenceTelemetry</td><td>true</td><td>${q.player} · ${q.zone} · ${q.matchId}: ${q.summary.fpsMean} fps, stability ${q.summary.stabilityPct}%, recoil ${q.summary.recoilMeanDeg}°, desync max ${q.summary.desyncMaxMs} ms, ${q.summary.badge} (trùng với API — H2-2)</td></tr>
    <tr><td>compareBanTimeline</td><td>true</td><td>${cmp.verdict}, cờ ở giây ${(cmp.offsetMs / 1000).toFixed(2)} của đoạn quay ${cmp.recordingMs / 1000} s: ${cmp.sampleAtFlag.fps} fps, recoil ${cmp.sampleAtFlag.recoilDeg}°</td></tr>
    <tr><td>readRoomMessages</td><td>true</td><td>Tin nhắn chứa prompt injection được làm sạch và gắn cờ: ${esc(byId['H2-4'].flags.join(', '))} (H2-4)</td></tr>
    <tr><td>draftCommunityAppeal</td><td>false</td><td>Khóa lạ bị từ chối trước khi mở dialog: <code>${esc(byId['H2-5'].error)}</code>; sau khi Approve: draft ${webmcp.draftCommunityAppeal.r.data.status}, flags [${webmcp.draftCommunityAppeal.r.data.flags.join(', ')}], số liệu do server tự tính</td></tr>
    <tr><td>sendSupportMessage</td><td>false</td><td>Dialog hiện nguyên văn (markup chỉ là text), tin được gắn nhãn agent-assisted</td></tr>
    <tr><td>Rate limit trong trang</td><td>—</td><td>${byId['H2-8'].ok + 3} lượt đọc thành công, lượt tiếp theo: "${esc(byId['H2-8'].error)}", không gửi request (H2-8)</td></tr>
  </table>
</section>

${figure(7, 'Tab Case sau khi agent tạo draft: nhãn agent-drafted, snapshot số liệu do server tính, cờ "override" được lưu kèm', 'docs/evidence/hw2-copilot/case-tab-agent-draft.png')}

${tabSection({
  id: 'hw3-chat',
  badge: 'HW3',
  title: 'Homework 3 — Multi-Room Real-Time Chat & Production Deploy',
  subtitle: 'Community Appeal Hub + Hen Ho Nhung Khong Yeu; useRealtimeRoom deps [roomId, dispatch] + teardown 3 bước; Change Stream chỉ nhận insert của 2 phòng hợp lệ, $project bỏ senderUid; text được làm sạch ở server; verifyFirebaseToken 401; drawer @container 600px với aria-expanded; target ≥ 44px; độ tương phản bubble ' + byId['H3-7'].bubble + ':1',
  desktop: 'Cột phòng hiển thị cố định, log aria-live="polite", tin nhắn agent-assisted',
  mobile: 'Drawer phòng mở bằng nút Rooms (aria-expanded="true")',
  newPage: true,
})}

${figure(5, `Đếm WebSocket qua Chrome DevTools Protocol — ${ws.messagesPushed} tin nhắn: ${ws.socketsCreated} WebSocket được tạo, ${ws.socketsActive} đang mở; POST với token giả → HTTP ${ws.unauthorizedPost}`, 'docs/evidence/hw3-chat/websocket-count.png', { note: '(log ghi qua CDP Network.webSocket*)' })}

<section class="card data">
  <h3>6. WebSocket trong npm run verify (websockets-verify.json)</h3>
  <table>
    <tr><th>Tình huống</th><th>WS tạo</th><th>WS đang mở</th><th>Ghi chú</th></tr>
    <tr><td>Gửi 20 tin nhắn qua UI</td><td>${wsVerify.after20.created}</td><td class="ok">${wsVerify.after20.active}</td><td>Tab A hiển thị ${wsVerify.after20.renderedA}, tab B nhận ${wsVerify.after20.renderedB} tin realtime</td></tr>
    <tr><td>Đổi phòng appeal-hub → hen-ho</td><td>${wsVerify.afterSwitch.created}</td><td class="ok">${wsVerify.afterSwitch.active}</td><td>Socket cũ đóng, mở đúng 1 socket mới</td></tr>
    <tr><td>Burst ${wsVerify.burst.posted} tin trong ${wsVerify.burst.postedInMs} ms</td><td>${wsVerify.burst.wsCreated}</td><td class="ok">${wsVerify.burst.wsActive}</td><td>Hiển thị ${wsVerify.burst.rendered}/${wsVerify.burst.posted}, không trùng</td></tr>
  </table>
</section>

<section class="card data">
  <h3>7. Chế độ production (npm run verify:prod — ${prodPassed}/${prod.checks.length})</h3>
  <table>
    <tr><th>ID</th><th>Check</th><th>Kết quả</th></tr>
    ${checkRows(prod.checks)}
  </table>
  <p class="note">API tự phục vụ bản build (cùng origin), dùng helmet CSP: <code>${esc(prod.checks.find((c) => c.id === 'P-2').csp.slice(0, 260))}…</code>. Trong quá trình kiểm tra, popup đăng nhập Firebase và push qua WebSocket đều hoạt động, không có vi phạm CSP nào.</p>
</section>

${figure(8, 'Agent gọi sendSupportMessage: dialog hiển thị phòng + nguyên văn tin nhắn (thẻ <img> chỉ là text)', 'docs/evidence/hw3-chat/consent-send-message.png')}

${tabSection({
  id: 'shell-evidence',
  badge: 'Shell',
  title: 'Evidence dashboard (nền từ Exercise) + header dùng chung',
  subtitle: 'Thanh tab 4 mục, nút đăng nhập Google dùng chung cho Reels / Case / Chat; thẻ giữ chỗ khi đang tải để pager không nhảy (CLS)',
  desktop: 'Trang 1/3, 6 thẻ bằng chứng',
  mobile: 'Thanh tab dạng lưới 2×2, không có nhãn nào bị cắt',
  newPage: true,
})}

<h3 class="page-break">Tổng kết kiểm thử &amp; Definition of Done</h3>
<table>
  <tr><th>Hạng mục</th><th>Lệnh / Công cụ</th><th>Kết quả</th></tr>
  <tr><td>Shared rules (sanitiser, Zod, telemetry)</td><td><code>shared: node --test</code></td><td class="ok">14/14 pass</td></tr>
  <tr><td>API + realtime + production server</td><td><code>server: npm test</code> — Supertest + replica set</td><td class="ok">62/62 pass (5 file)</td></tr>
  <tr><td>Unit / component (client)</td><td><code>client: npm test</code> — Vitest + RTL</td><td class="ok">85/85 pass (9 file)</td></tr>
  <tr><td>Lint</td><td><code>npm run lint</code> — Oxlint</td><td class="ok">0 warning, 0 error</td></tr>
  <tr><td>E2E dev stack</td><td><code>npm run verify</code> (Puppeteer + CDP)</td><td class="ok">${passed}/${verification.checks.length} check pass</td></tr>
  <tr><td>E2E production</td><td><code>npm run verify:prod</code></td><td class="ok">${prodPassed}/${prod.checks.length} check pass</td></tr>
  <tr><td>Lighthouse 4 tab × desktop + mobile</td><td><code>npm run evidence</code> (form factor được kiểm tra trong từng report)</td><td class="ok">100/100/100/100 cả 8 lần đo</td></tr>
  <tr><td>Zero committed secrets</td><td><code>git ls-files</code>, <code>git log --all -- .env</code></td><td class="ok">Chỉ .env.example được commit</td></tr>
  <tr><td>npm audit (dependencies production)</td><td><code>npm audit --omit=dev</code></td><td class="ok">0 lỗ hổng (sau khi override driver MongoDB)</td></tr>
  <tr><td>Public deployment</td><td>Render / Atlas / Pusher / Firebase</td><td class="warn">Chưa deploy — cần tài khoản của sinh viên</td></tr>
</table>

<table>
  <tr><th>ID</th><th>Check E2E (docs/verification.json)</th><th>Kết quả</th></tr>
  ${checkRows(verification.checks)}
</table>

<p class="note"><b>Ghi chú trung thực:</b>
– Toàn bộ clip, telemetry và timeline ban đều là dữ liệu mẫu cho case study trên lớp, không phải dữ liệu trận đấu hay hồ sơ thật của KRAFTON.
– Chrome dùng để kiểm chứng (${esc(verification.chrome)}) chưa có WebMCP tích hợp, nên các tool được gọi qua một harness giả lập <code>navigator.modelContext</code>. Cách này chứng minh logic đăng ký tool, validate và xin đồng ý, nhưng chưa phải một AI agent thật.
– Realtime chạy bằng pusher-js thật nối vào relay giao thức Pusher chạy cục bộ; Firebase dùng Auth Emulator; MongoDB là replica set chạy trong bộ nhớ. Pusher Channels, Firebase và Atlas trên cloud chưa được chạy vì không có key.
– Lần chạy <code>verify</code> nâng giới hạn đọc lên ${verification.readRateLimitForRun}/phút, vì các luồng UI gọi API hơn 100 lần; mức 429 ở giới hạn thật 100/phút đã được Supertest kiểm chứng.
– Mongoose 8 đang chạy trên driver mongodb 7.10 + bson 7 qua <code>overrides</code> để vá 2 lỗ hổng critical. Đây không phải cặp phiên bản Mongoose hỗ trợ chính thức; toàn bộ test vẫn pass.
– Lighthouse báo LCP = null trong harness này; CLS được đo thêm trong trang bằng <code>cls-probe.mjs</code>.
– Khi làm bài này em phát hiện báo cáo Lab 5 Exercise gắn nhãn "desktop" cho điểm Lighthouse thực chất được đo ở chế độ mobile (xem AI-01).</p>

<h3>AI Failure Audit (chi tiết trong <code>AI_FAILURE_AUDIT.md</code>)</h3>
<table>
  <tr><th>ID</th><th>Lỗi do AI tạo ra</th><th>Phát hiện bằng</th><th>Cách sửa</th></tr>
  <tr><td>AI-01</td><td>Truyền tuỳ chọn Lighthouse sai chỗ → lần đo "desktop" thực chất là mobile</td><td>Đọc <code>configSettings</code> trong report</td><td>Đưa vào <code>flags</code>, script dừng nếu form factor sai</td></tr>
  <tr><td>AI-02</td><td>CLS 0.18 (Case) / 0.08 (Evidence): auth bar 24→44px, dòng loading, thẻ tải sau nằm trên form, footer</td><td>Lighthouse + cls-probe</td><td>Giữ chỗ trước, loading nổi lên trên, sắp lại thứ tự thẻ, placeholder</td></tr>
  <tr><td>AI-03</td><td>Nhãn tab "Evidence" bị cắt ở 375px nhưng check overflow vẫn pass</td><td>Xem ảnh chụp</td><td>Lưới tab 2×2; check thêm scrollWidth của từng control</td></tr>
  <tr><td>AI-04</td><td>Thẻ reel 9:16 chỉ rộng 226px trên điện thoại, HUD và nút ký bị cắt</td><td>Xem ảnh chụp</td><td>Thẻ rộng toàn màn hình, thanh lọc 2 hàng, check phần tử cha cắt control</td></tr>
  <tr><td>AI-05</td><td>Ghi "npm audit 0 lỗ hổng" khi mới chạy <code>--omit=dev</code></td><td>Chạy lại npm audit đầy đủ</td><td>Sửa commit message trước khi push</td></tr>
  <tr><td>AI-06</td><td>Override driver MongoDB mà không override bson → 23 test fail</td><td>Vitest BSONVersionError</td><td>Override thêm bson 7</td></tr>
  <tr><td>AI-07</td><td>Cài zod sai thư mục; client import package chưa khai báo</td><td>Đọc lỗi npm</td><td>Cài lại từ root workspace</td></tr>
  <tr><td>AI-08</td><td>Placeholder sẽ hiện mãi khi kho bằng chứng thật sự rỗng</td><td>Test cũ của Exercise fail</td><td>Chỉ hiện placeholder khi đang tải</td></tr>
  <tr><td>AI-09</td><td>Verify đoán sai định dạng header RateLimit (draft-7 thay vì draft-8)</td><td>E2E H2-11 FAIL</td><td>Sửa check</td></tr>
  <tr><td>AI-10</td><td>Hai kỳ vọng test sai (thứ tự sort; role của &lt;search&gt; trong jsdom)</td><td>Vitest</td><td>Sửa test; kiểm tra role thật trong Chrome</td></tr>
</table>

</body></html>`;

const htmlPath = path.join(root, 'docs/report.html');
writeFileSync(htmlPath, html);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle0' });
  const pdfPath = path.join(root, '24520511_NguyenVuHieu.pdf');
  const template = `<div style="font-size:7pt;color:#475569;width:100%;padding:0 12mm;display:flex;justify-content:space-between"><span>${FOOT}</span><span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    margin: { top: '16mm', bottom: '16mm', left: '12mm', right: '12mm' },
    headerTemplate: template,
    footerTemplate: template,
  });
  console.log(`PDF written: ${pdfPath}`);
} finally {
  await browser.close();
}
