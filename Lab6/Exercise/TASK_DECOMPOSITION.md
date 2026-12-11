# LAB 06 — EXERCISE TASK DECOMPOSITION & WBS

**Course:** Advanced Web Development (UIT – VNUHCM, S3T)  
**Scope:** Exercises 0.1–3.2, In-Class Sprints 1–3 and Live Defense only (Homeworks 1–3 are out of scope)  
**Location:** `Lab6/Exercise/TASK_DECOMPOSITION.md`  
**Status:** Implemented and verified (2026-12-11) — see Section 13. Two items `[!]` (4.6 CI not yet run on GitHub, 3.11 DevTools MCP server not driven); live-defense rehearsal (6.1–6.4) and push (7.8) are left to the student  
**Source:** Lab 06 slide deck "Media Social Architecture, AI Agents for Web Dev & 2026 Career Readiness" (Part 1 Slides 1–18, Code Contracts Slides 23–29, Rubric Slide 33, Repo tree Slide 34)

> **Agent boundary:** Work only inside `Lab6/Exercise/` (exception: the CI workflow must live in the repository-root `.github/workflows/`, see Q8). Do not modify earlier labs. Lab 5 code may be **read** and copied (Pusher relay, token guard, in-memory replica set), never edited in place. Never commit `.env`, real keys or planted secrets. Never claim tests, Lighthouse scores or requirements passed without evidence.

## 1. Project overview

| WBS | Work package | Required outcome | Status |
|---|---|---|---|
| 0.0 | Bridge & Deprecation Audit | Lab 5 → Lab 6 shifts and legacy Lab 6 bugs recorded; workspace + governance files | Done |
| 1.0 | Part 0 — Core Upgrade & Feed Hygiene (Ex 0.1, 0.2) | React 19 `createRoot`, TS strict + Zod, Firebase v10+ auth without keystroke storms, accessible `<dialog>`; native `FormData`, stable keys, delta feed sync | Done |
| 2.0 | Part 1 — Media Storage & Backend (Ex 1.1, 1.2) | GridFS replaced by presigned R2/S3 PUT; Express 5 + Mongoose 8 `Post`; Multer ≥ 2.3.0 avatar guard with magic bytes | Done |
| 3.0 | Part 2 — Agents for Web Dev (Ex 2.1, 2.2) | MCP v2 server (stdio + Streamable HTTP, Origin 403); bounded `ToolLoopAgent` with approval gate; Playwright MCP snapshot | Done |
| 4.0 | Part 3 — Agent Ops, CI & Career (Ex 3.1, 3.2) | `AGENTS.md`; CI gates `tsc --noEmit` → ESLint → Vitest → Playwright; 2026 skills map | Done (CI run locally) |
| 5.0 | In-Class Sprints 1–3 | Social evidence feed · signed direct upload pipeline · web-dev audit & QA agent | Done |
| 6.0 | Live Defense & `AI_FAILURE_AUDIT.md` | 3 × 60 s defense prep; real hallucination log (15 %) | Audit done · rehearsal pending |
| 7.0 | Integration and delivery | Verification contract, security review, docs, evidence report, atomic commits | Done (push pending) |

**Legend:** `[x]` completed and verified with evidence; `[ ]` pending; `[!]` needs additional verification or a decision. A checked item means the implementation exists **and** the listed acceptance check was actually run.

### 180-minute timebox (Slide 6)

| Block | Content | Time |
|---|---|---|
| Block 1 | Lab 5→6 Bridge, Deprecation Audit, Exercises 0.1–0.2 | 0–40m |
| Block 2 | Exercises 1.1–1.2 → Sprint 1 (Social Evidence Feed) | 40–75m |
| Block 3 | Signed upload implementation → Sprint 2 (Direct Media Upload + Firebase Bearer guard) | 75–120m |
| Block 4 | Exercises 2.1–2.2 & 3.1 → Sprint 3 (Audit & QA Agent) | 120–155m |
| Block 5 | Exercise 3.2 → Live AI-assisted interview defense | 155–180m |

## 2. WBS — Bridge & Deprecation Audit (Block 1)

**Original requirements:** Map the four Lab 5 → Lab 6 shifts (Slide 2) and audit the legacy Lab 6 PDFs (Slide 4): `ReactDOM.render` (p.18), keystroke auth storm (p.5), `form-data` import + `postDat` typo (p.27), missing keys (p.23), GridFS + dead Heroku URLs (p.14, 29, 37–39), uncleaned Pusher listeners.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 0.1 | Workspace | npm workspaces `apps/web`, `apps/api`, `packages/mcp-audit-server`, `packages/qa-agent`, `tests/e2e` (Slide 34 tree); one `npm install` — `npm install` once; 4 workspaces + `tests/e2e` | [x] |
| 0.2 | Reuse Lab 5 baseline | Pusher relay, token guard, replica-set dev mode copied and ported to TS; Lab 5 untouched — relay, token guard, replica-set dev mode ported to TS; `git diff` shows no change under `Lab5/` | [x] |
| 0.3 | Legacy bug list | Each Slide 4 item listed with its fix location (Section 13) — see §13 Bridge log | [x] |
| 0.4 | Forbidden patterns enforced | ESLint `no-restricted-imports` / `no-restricted-syntax` for `gridfs-stream`, `multer-gridfs-storage`, `form-data`, `firebase/compat`, `ReactDOM.render`; Heroku URL scan — `eslint.config.js` `no-restricted-imports` / `no-restricted-syntax`; scan in `docs/evidence/top5-hallucination-scan.txt` | [x] |
| 0.5 | `.env.example` + `.gitignore` | Client gets `VITE_*` only; storage secrets server-only; `.env` ignored — bundle leak check on every build (negative test planted a secret → exit 1) | [x] |
| 0.6 | Governance files | `project-rules.md`, this WBS, `AGENTS.md`, `AI_FAILURE_AUDIT.md` exist | [x] |

## 3. WBS — Part 0: Core Upgrade & Feed Hygiene

### Exercise 0.1 — React 19 `createRoot`, TS Strict & Auth Hygiene

**Original requirements:** Replace `ReactDOM.render` with `createRoot`; fix `useEffect([user, username])` re-subscribing `onAuthStateChanged` on every keystroke; remove `<center>` / unassociated inputs; Firebase v8 → v10+ modular; strict TS + Zod for credential / registration payloads; native `<dialog>` with `useId()` labels; form `onSubmit`; secrets only via `VITE_*`.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 1.1 | `main.tsx` | `createRoot(container).render(<StrictMode><App/></StrictMode>)`; throws if `#root` missing — `main.test.tsx` (missing root throws, `createRoot` called once) | [x] |
| 1.2 | TS strict config | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`; `tsc --noEmit` 0 errors — `npm run typecheck` 0 errors in 5 projects | [x] |
| 1.3 | Zod auth schemas | `SignInSchema`, `RegisterSchema` (email, password ≥ 8, display name 2–40); types via `z.infer` | [x] |
| 1.4 | `firebase.ts` modular | `initializeApp`, `getAuth`, email/password sign-in + register + `updateProfile`; emulator switch from `VITE_*`; no `firebase.auth()` | [x] |
| 1.5 | `useAuthUser` | `onAuthStateChanged` subscribed once (`[]`), unsubscribed on unmount — test proves 1 subscription across 20 keystrokes — `AuthDialog.test.tsx`: 1 subscription across 40+ keystrokes, 1 unsubscribe | [x] |
| 1.6 | `AuthDialog` | native `<dialog>` + `showModal()`; `<label htmlFor={useId()}>`; `<form onSubmit>`; Zod errors linked by `aria-describedby`; Esc closes — E2E: Zod errors with `aria-invalid` + description, Esc closes, register via emulator | [x] |

### Exercise 0.2 — Native FormData, Stable Keys & Delta Feed Sync

**Original requirements:** No Node `form-data` in the browser and no manual multipart boundary; no `postDat` ReferenceError; `key={post._id}`; no `console.log` in JSX; `<button>` instead of clickable `div.post__option`; merge Pusher deltas with `_id` dedupe instead of refetching `/posts`; `unbind_all()` + `disconnect()` on unmount.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 1.7 | `PostSchema` / `StorySchema` | Zod v4 (`z.url()`, `z.iso.datetime()`); `type Post = z.infer<…>` | [x] |
| 1.8 | `prependUnique` / `mergeFeed` | Pure; duplicate `_id` returns the same array reference; history merge keeps pushed posts | [x] |
| 1.9 | `usePusherDelta` | Subscribe once per channel; Zod-parse every payload (invalid dropped); cleanup `unbind_all` + `unsubscribe` + `disconnect` — `useSocialFeed.test.tsx`: one subscribe, teardown order, StrictMode leaves one live socket | [x] |
| 1.10 | `useSocialFeed` | Initial `GET /api/v2/posts` with `AbortController`; deltas merged; never refetches on events — E2E: observer tab issues 1 `GET /posts` and receives the post over Pusher | [x] |
| 1.11 | Native `FormData` | Upload form reads `new FormData(form)`; avatar request sends `FormData` with **no** `Content-Type` header — E2E: avatar request `multipart/form-data; boundary=…` set by the browser | [x] |
| 1.12 | Keys & buttons | Feed keyed by `_id`; Like / Verify / Share are `<button>`; zero key warnings | [x] |

## 4. WBS — Part 1: Media Storage & Backend

### Exercise 1.1 — Replacing Legacy GridFS with Presigned Storage

**Original requirements:** 3-step direct upload: (1) authenticated client asks Express 5 for a short-lived signed URL with MIME + size; (2) browser PUTs the binary straight to R2/S3/Cloudinary; (3) client posts lightweight JSON (CDN URL + metadata) for MongoDB.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 2.1 | Storage adapter | `S3Client({ region: 'auto', endpoint, forcePathStyle })` from `process.env`; works for R2 / S3 / local emulator | [x] |
| 2.2 | Local object-store emulator | Path-style bucket on `127.0.0.1:9000`; **verifies SigV4 presigned PUTs** (signature, expiry, signed `content-type`), ≤ 5 MB, CORS for the web origin, public `GET` with `Range` (acts as CDN) — `storage.test.ts` 9/9 (tampered key/signature, wrong type, larger body, expired → 403) | [x] |
| 2.3 | No GridFS anywhere | `gridfs-stream` / `multer-gridfs-storage` absent from every `package.json` and lint-banned | [x] |

### Exercise 1.2 — Express 5 Signing API & Multer v2.5 Security

**Original requirements:** No Mongoose callbacks / legacy flags; Express 5 native async errors; `Post` schema `authorUid`, `mediaUrl`, `caption`, `timestamps`, index for `.sort({ createdAt: -1 })`; presigned URL binds `ContentType`, `expiresIn ≤ 300 s`; Multer ≥ 2.3.0 (GHSA-qvfw-j98x-7q72); `limits.fileSize ≤ 5 MB`; magic-byte validation.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 2.4 | `connectDb` | `await mongoose.connect(uri)` only; no legacy flags | [x] |
| 2.5 | `Post` model | `authorUid` (indexed), `username`, `caption` (1–500), `mediaUrl`, `timestamps: true`, `index({ createdAt: -1 })` | [x] |
| 2.6 | Central error handler | `ZodError` / `ValidationError` / bad JSON / Multer limit → 400; unknown → 500 without leaking stack — `api.test.ts` (Zod, Multer, malformed JSON → 400) | [x] |
| 2.7 | Magic-byte sniffer | `detectImageType(buf)` recognises JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF….WEBP`; anything else → `null` | [x] |
| 2.8 | Avatar route (Multer) | `POST /api/v2/users/me/avatar`: token → `multer.memoryStorage()`, `fileSize 5 MB`, `files 1`, sync `fileFilter`; magic bytes must match the declared MIME; stored via storage adapter — `api.test.ts` avatar suite 6/6; `api-guards.json` executable renamed .png → 400 | [x] |
| 2.9 | Multer version | `multer ≥ 2.3.0` in `package-lock.json` — lockfile: `multer@2.5.0` | [x] |

## 5. WBS — Part 2: Agents for Web Dev

### Exercise 2.1 — Custom MCP Server (v2 SDK)

**Original requirements:** `@modelcontextprotocol/server` + `zod/v4`, not v1 `@modelcontextprotocol/sdk`; `server.registerTool(name, { description, inputSchema, outputSchema }, handler)`; stdio = JSON-RPC only on stdout, logs on stderr; Streamable HTTP = Origin validation (403) + bind `127.0.0.1`; expected failures → `{ isError: true, content }`.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 3.1 | `createAuditServer({ root })` factory | `McpServer` v2; tools registered with `inputSchema` + `outputSchema` + `annotations.readOnlyHint` | [x] |
| 3.2 | stdio entry | `StdioServerTransport`; test: every stdout line is JSON-RPC 2.0; diagnostics only on stderr — `stdio.test.ts`: every stdout line parses as JSON-RPC 2.0; log on stderr; lint bans `console.log` | [x] |
| 3.3 | Streamable HTTP entry | `createMcpHandler` behind `hostHeaderValidationResponse` + `originValidationResponse`; listens on `127.0.0.1`; foreign Origin → 403 (test) — `http.test.ts` + `mcp-http-security.json`: bound 127.0.0.1, foreign Origin 403, foreign Host 403, localhost 200 | [x] |
| 3.4 | Error frames | Unknown dir / path outside root / bad input → `isError: true`, process keeps running | [x] |

### Exercise 2.2 — ToolLoopAgent, Playwright MCP & DevTools MCP

**Original requirements:** `ToolLoopAgent` with `stopWhen: isStepCount(…)`; `toolApproval: { applyPatch: 'user-approval' }`; Playwright MCP `browser_snapshot` accessibility tree; DevTools MCP for LCP/INP/console; self-healing = detect → inspect → propose patch for human review.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 3.5 | MCP → AI SDK tool bridge | `scanSecrets` / `auditWcag` call the audit server over stdio MCP; `applyPatch` = exact search/replace inside the repo root | [x] |
| 3.6 | `qaAgent` | `new ToolLoopAgent({ …, stopWhen: isStepCount(15), toolApproval: { applyPatch: 'user-approval' } })` | [x] |
| 3.7 | Bound proven | Mock model that always calls a tool → exactly 15 steps (test) — `agent.test.ts`: 15 steps / 15 model calls | [x] |
| 3.8 | Approval proven | `applyPatch` call → `tool-approval-request`, file unchanged; denied → unchanged; approved → patched (tests) — `agent.test.ts` + `run.test.ts` through the real MCP server | [x] |
| 3.9 | CLI run | `npm run agent` (offline scripted model, or a real model via env) prints the transcript and asks a human y/N before patching — `qa-agent-denied.log` / `qa-agent-approved.log` (offline scripted model) | [x] |
| 3.10 | Playwright MCP snapshot | `@playwright/mcp` driven over MCP: `browser_navigate` + `browser_snapshot` on the Sprint 1 feed; snapshot saved; 0 unnamed buttons — `playwright-mcp-report.json`: 19 buttons, 5 images, 0 unnamed | [x] |
| 3.11 | DevTools MCP (awareness) | LCP/INP/CLS + console errors captured with `chrome-devtools-mcp` / Lighthouse and saved — Lighthouse from the chrome-devtools-mcp bundle (100/100/100/100, CLS 0) + in-page LCP ≈ 0.5 s (`summary.json`); the DevTools MCP *server* and INP traces were not driven | [!] |

## 6. WBS — Part 3: Agent Ops, CI & Career

### Exercise 3.1 — AGENTS.md Standard & Verification CI Gates

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 4.1 | `AGENTS.md` | Stack, setup, verification pipeline, forbidden patterns, boundaries, PR rules (Slide 27 contract) | [x] |
| 4.2 | `npm run typecheck` | `tsc --noEmit` for every workspace; 0 errors | [x] |
| 4.3 | `npm run lint` | ESLint 9 flat config (`typescript-eslint` strict, `jsx-a11y`, `react-hooks`, banned imports); 0 warnings | [x] |
| 4.4 | `npm test` | Vitest in every workspace, incl. bug-reproduction tests | [x] |
| 4.5 | `npm run e2e` | Playwright headless: feed, auth dialog, signed upload, real-time delta in a second tab, guards — 13 Playwright tests | [x] |
| 4.6 | GitHub Actions workflow | `.github/workflows/lab6-exercise-ci.yml` runs 4.2 → 4.5 on push / PR for `Lab6/Exercise/**` — workflow written; executed locally as `npm run ci`, not yet on GitHub (nothing pushed) | [!] |
| 4.7 | Local CI | `npm run ci` runs the same gates locally; output saved — `docs/evidence/ci/local-ci.log` exit 0 | [x] |

### Exercise 3.2 — Job-Winning Web Developer Skills in 2026

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 4.8 | Skills map | `docs/career-readiness.md`: the 6 differentiators mapped to concrete files/tests in this repo; slide statistics marked as slide-cited | [x] |

## 7. WBS — In-Class Sprints (integration)

| WBS ID | Sprint | Deliverable | Verification criteria | Status |
|---|---|---|---|---|
| 5.1 | Sprint 1 (40–75m) | #JusticeForHimassTanVuu Social Evidence Feed: `<StoriesStrip/>`, `<EvidenceUploadForm/>`, `<PostStream/>`, typed `PostProps` / `StoryProps` | Like/Verify/Share = `<button>` + `aria-pressed` / `aria-label`; `usePusherDelta` prepends with `_id` dedupe; 0 console warnings, 0 key errors — E2E + `feed-checks.json`: 0 console warnings, 1 WebSocket, live delta 1 copy per tab | [x] |
| 5.2 | Sprint 2 (75–120m) | `POST /api/v2/media/sign` (Bearer + Zod) · `ImageUpload` with progress bar (XHR PUT) · `POST /api/v2/posts` | > 5 MB / bad MIME → 400; no token → 401; 0 storage secrets in `dist/` — `api-guards.json` 11/11; `upload-network.json` (sign 200 → PUT 200 → POST 201) | [x] |
| 5.3 | Sprint 3 (120–155m) | MCP server with `check_env_leaks` + `audit_wcag_buttons`; `AGENTS.md`; Playwright MCP snapshot of the Sprint 1 feed | Planted secret / unlabelled button detected with `isError: true`; `structuredContent` on every result; local CI green — `mcp-tool-results.json`: repo and `dist` 0 findings (after AI-11), planted secret / unlabelled button → `isError: true` | [x] |

## 8. WBS — Live Defense & AI Failure Audit (Block 5)

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 6.1 | Phase 1 — closed-book scoping | Can explain the upload boundary, why GridFS is gone and why short-lived presigned URLs block arbitrary writes, in 60 s (`docs/live-defense.md`) — notes in `docs/live-defense.md`; rehearsal is the student's | [ ] |
| 6.2 | Phase 2 — bounded AI debugging | Rehearsed on injected faults: delta race (Challenge B), broken MCP schema (Challenge C) — fault table in `docs/live-defense.md` | [ ] |
| 6.3 | Phase 3 — ownership | Can defend commit history, type choices, teardown and guards — talking points in `docs/live-defense.md` | [ ] |
| 6.4 | Challenge A–D rehearsal | Each challenge has a matching test / code pointer — challenge → test map in `docs/live-defense.md` | [ ] |
| 6.5 | `AI_FAILURE_AUDIT.md` | Real defects only: prompt, faulty output, root cause, verified fix + commit — 11 real entries + slide-contract review | [x] |
| 6.6 | Top-5 hallucination scan (Slide 29) | GridFS, MCP v1 drift, unbounded agent, `ReactDOM.render` / `form-data`, loose fetch mocks — each searched for in the code — `docs/evidence/top5-hallucination-scan.txt` | [x] |

## 9. Integration, quality gates and delivery WBS

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 7.1 | Isolation | All code inside `Lab6/Exercise/` (+ the CI workflow) | [x] |
| 7.2 | Run from README | Fresh `npm install` → `npm run dev` stack works offline — fresh stack via `npm run dev` / Playwright webServer | [x] |
| 7.3 | Evidence | Screenshots, Lighthouse, MCP transcripts, CI log under `docs/evidence/` — `npm run evidence` → `docs/evidence/summary.json` | [x] |
| 7.4 | Security review | No secrets in history or bundle; guards; magic bytes; path confinement; approval gate — no secret in history (`git log -p` grep), bundle check, guards, path confinement, approval gate | [x] |
| 7.5 | Accessibility review | WCAG 2.2 AA basics: names, `aria-pressed`, labels, 44 px targets, focus, contrast, reduced motion — Lighthouse a11y 100, Playwright MCP snapshot 0 unnamed, 44 px minimum target | [x] |
| 7.6 | Docs | README, `AI_FAILURE_AUDIT.md`, report PDF reflect real behaviour and limits | [x] |
| 7.7 | Staged-change review | No `.env`, IDE folders, `node_modules`, reports committed | [x] |
| 7.8 | Push | Deliverables visible on the target branch — left to the student | [ ] |

## 10. Contracts

### 10.1 HTTP API (`apps/api`, Express 5)

| Method | Route | Auth | Body (Zod) | Responses |
|---|---|---|---|---|
| `GET` | `/api/v2/posts` | — | — | `200 Post[]` (newest first, max 20) |
| `POST` | `/api/v2/posts` | Bearer | `{ caption: string 1–500, mediaUrl: url }` | `201 Post` · `400` invalid / foreign URL / bad magic bytes · `401` |
| `POST` | `/api/v2/media/sign` | Bearer | `{ mimeType: 'image/jpeg' \| 'image/png' \| 'image/webp', size: int 1–5 242 880 }` | `200 { uploadUrl, publicUrl, key, expiresIn: 120 }` · `400` · `401` |
| `POST` | `/api/v2/users/me/avatar` | Bearer | `multipart/form-data` field `avatar` (≤ 5 MB, jpeg/png/webp, magic bytes) | `201 { avatarUrl }` · `400` · `401` |
| `GET` | `/api/v2/stories` | — | — | `200 Story[]` |

Real-time: MongoDB Change Stream (`insert` on `posts`) → Pusher channel `posts`, event `inserted`, payload = serialised `Post`.

### 10.2 Types (`apps/web/src/types`)

```ts
PostSchema  = z.object({ _id: z.string(), authorUid: z.string(), username: z.string(), caption: z.string(), mediaUrl: z.url(), createdAt: z.iso.datetime() })
StorySchema = z.object({ _id: z.string(), player: z.string(), headline: z.string(), severity: z.enum(['info','warning','critical']), loggedAt: z.iso.datetime() })
interface PostProps  { post: Post }
interface StoryProps { story: Story }
```

### 10.3 MCP tools (`packages/mcp-audit-server`)

| Tool | Input | `structuredContent` | `isError` when |
|---|---|---|---|
| `check_env_leaks` | `{ dir: string }` (relative to server root) | `{ scannedFiles, findings: { file, line, rule, excerpt }[], clean }` | any finding, dir missing, dir outside root |
| `audit_wcag_buttons` | `{ dir: string }` | `{ scannedFiles, violations: { file, line, rule, element }[], clean }` | any violation, dir missing, dir outside root |

Both tools: `annotations: { readOnlyHint: true }`; excerpts are masked (no secret is echoed back to the model).

### 10.4 Agent (`packages/qa-agent`)

`scanSecrets` → `check_env_leaks`, `auditWcag` → `audit_wcag_buttons`, `applyPatch({ file, search, replace })` (mutating, `toolApproval: 'user-approval'`), `stopWhen: isStepCount(15)`.

## 11. Open questions / source inconsistencies

| ID | Topic | Slides say | Decision |
|---|---|---|---|
| Q1 | Agent step bound | `isStepCount(20)` (Ex 2.2) vs `isStepCount(15)` (Slides 27, 29, 33) | **15** (rubric value) |
| Q2 | Presign expiry | `expiresIn ≤ 300 s` (Ex 1.2) vs `120` (Slide 25) vs Cloudinary `ttl: 3600` (Slide 30, a Homework contract) | **120 s** for R2/S3 (satisfies ≤ 300) |
| Q3 | `createdAt` index | `-1` (Ex 1.2, Slide 25 code) vs `{ createdAt: 1 }` (Slide 25 caption) | **`-1`**, matches the feed sort |
| Q4 | Zod v4 API | Slide 23 uses `z.string().url()` / `.datetime()` | `z.url()` / `z.iso.datetime()` (v4 top-level formats; the method forms are deprecated) |
| Q5 | Agent model id | `'anthropic/claude-3-5-sonnet-20241022'` (Slide 27) | Not hard-coded: real model from `QA_AGENT_MODEL` env; default run uses an offline scripted model so CI needs no key |
| Q6 | Oversize upload status | Sprint 2: "> 5 MB → 400" | **400** for sign and avatar (Multer `LIMIT_FILE_SIZE` mapped to 400) |
| Q7 | Storage provider | R2 / S3 / Cloudinary | S3 API (R2-compatible) + local SigV4-verifying emulator; Cloudinary is a Homework contract |
| Q8 | CI location | Slide 34 tree puts `.github/` in the lab repo | GitHub only reads the repository root, so the workflow lives in `/.github/workflows/lab6-exercise-ci.yml` scoped to `Lab6/Exercise/**` |
| Q9 | Lint tool | Previous labs used Oxlint; Ex 3.1 requires ESLint | **ESLint 9** (`jsx-a11y` does not support ESLint 10 yet; `typescript-eslint` needs TS < 6.1 → TypeScript 6.0) |
| Q10 | Mongoose version | Mongoose 8 required; npm `latest` is 9 | Pinned `mongoose@^8` |

## 12. Suggested repository layout

```text
Lab6/Exercise/
├── AGENTS.md · AI_FAILURE_AUDIT.md · README.md · TASK_DECOMPOSITION.md · project-rules.md
├── apps/
│   ├── web/   React 19 + TS strict + Zod + Firebase modular + pusher-js (Vite)
│   └── api/   Express 5 + Mongoose 8 + S3 presigner + Multer 2 + local object-store emulator
├── packages/
│   ├── mcp-audit-server/   MCP v2: check_env_leaks, audit_wcag_buttons (stdio + Streamable HTTP)
│   └── qa-agent/           ToolLoopAgent + MCP bridge + Playwright MCP snapshot audit
├── tests/e2e/              Playwright suites
├── scripts/                dev stack, evidence capture, report builder
└── docs/                   evidence/, career-readiness.md, live-defense.md, report.html
```

## 13. Implementation log

All numbers below come from `docs/evidence/` and `docs/evidence/ci/local-ci.log` (run 2026-12-11).

### Bridge
- Legacy bug list (Slide 4) → fix location: `ReactDOM.render` (p.18) → `apps/web/src/main.tsx`; keystroke auth storm (p.5) → `useAuthUser.ts`; `<center>` / unlabelled `<Input>` → `AuthDialog.tsx`, `ImageUpload.tsx`; Firebase v8 → `lib/firebase.ts`; Node `form-data` + `postDat` (p.27) → native `FormData` in `EvidenceUploadForm.tsx` / `AvatarForm.tsx`; missing keys (p.23) → `PostStream.tsx`; clickable `div.post__option` → `EvidencePostCard.tsx`; GridFS + Heroku (p.14, 29, 37–39) → presigned storage + env URLs, both lint-banned; uncleaned Pusher listeners → `usePusherDelta.ts`.
- Versions actually installed: React 19.3.1, TypeScript 6.0.3, Zod 4.6.7, Express 5.3.0, Mongoose 8.24.13, Multer 2.5.0, `@modelcontextprotocol/server` 2.5.0, `ai` 7.1.4, Playwright 1.66.

### Part 0 / Sprint 1
- 44 web unit tests (8 files). E2E: 0 console errors/warnings, exactly 1 WebSocket, `/posts` fetched once per page; live post appears once in both tabs (`feed-checks.json`).
- Lighthouse (local, unthrottled): desktop and mobile 100 / 100 / 100 / 100, CLS 0; in-page LCP ≈ 0.5 s (`summary.json`). Found and fixed on the way: 1021 px overflow at 375 px (AI-04), CLS 0.193 (AI-05).

### Part 1 / Sprint 2
- 35 API tests (4 files) on an in-memory replica set + SigV4-verifying object store.
- Live guard table 11/11 (`api-guards.json`): 401 ×3, 400 ×4, 403 ×2, 200 ×2. Upload network trace: sign 200 → PUT 200 (signed `content-length;content-type;host`, 120 s) → POST 201 (`upload-network.json`).
- Bundle leak check: 0 findings in `dist/` (negative test: a planted secret value fails the build).

### Part 2–3 / Sprint 3
- MCP server: 15 tests (tools, stdio purity, Streamable HTTP 403). Re-captured after AI-11: `check_env_leaks .` 0 findings in 140 files, `check_env_leaks apps/web/dist` 0 in 4 files, `audit_wcag_buttons apps/web/src` 0 in 11 components; planted defects → 6 leak findings and 4 WCAG violations, both `isError: true` with `structuredContent` (`mcp-tool-results.json`). The first capture reported 2 + 10 findings (AI-11).
- QA agent: 9 tests; exactly 15 steps for a runaway model; `applyPatch` pauses for approval, denied → file unchanged, approved → whole element rewritten (AI-01, AI-03 fixed).
- Playwright MCP `browser_snapshot` of the live feed: 19 buttons, 5 images, 0 unnamed.
- Local CI: typecheck → lint → 103 Vitest tests → build + leak check → 13 Playwright tests, exit 0.
