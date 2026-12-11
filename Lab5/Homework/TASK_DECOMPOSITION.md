# LAB 05 — HOMEWORK TASK DECOMPOSITION & WBS

**Course:** Advanced Web Development (UIT – VNUHCM, S3T)
**Scope:** Take-home Homeworks 1–3 (Slides 19–21), code contracts (Slides 30–32), rubric (Slide 33)
**Location:** `Lab5/Homework/TASK_DECOMPOSITION.md`
**Status:** Implemented and verified (2026-12-11) — see §9. `[!]` 3.7 public deployment (needs the student's accounts); `[ ]` 4.6 push
**Starting point:** a copy of `Lab5/Exercise` (commit `8aec78e`). The exercise folder itself is not modified.

> **Agent boundary:** work only inside `Lab5/Homework/`. Never commit `.env` or real keys. Never claim a test, Lighthouse score, WebSocket count or deployment passed without evidence in `docs/`.

## 1. Overview

| WBS | Work package | Required outcome | Status |
|---|---|---|---|
| 0 | Workspace & governance | npm workspaces, shared rules package, rules/WBS/audit files | Done |
| 1 | HW1 — Telemetry Reels Platform | Filtered 100dvh reels, Recoil Telemetry HUD, idempotent atomic signatures (409 on E11000), sample ban timeline | Done |
| 2 | HW2 — Agentic WebMCP Copilot | 3 typed tools (+2 chat tools), Zod schemas, consent gate, rate limits, injection boundary, `llms.txt` / `robots.txt`, human UI for the same actions | Done |
| 3 | HW3 — Multi-Room Chat & Deploy | Scoped Change Streams, 1 WebSocket across 20+ messages, token guard, 600px container drawer, WCAG 2.2 AA, production build served by Express | Done (public deploy [!]) |
| 4 | Verification & delivery | Unit/API tests, headless-Chrome verify, Lighthouse, evidence, AI audit, report PDF | Done (push pending) |

**Legend:** `[x]` done and verified with evidence · `[ ]` pending · `[!]` needs a decision or could not be verified here.

## 2. WBS — 0. Workspace & governance

| ID | Task | Acceptance | Status |
|---|---|---|---|
| 0.1 | Copy exercise code, npm workspaces, hoisted Vitest wrapper | Exercise tests pass unchanged (client 54, server 25) | [x] |
| 0.2 | `project-rules.md`, this WBS, `AI_FAILURE_AUDIT.md` | Files exist and match the slides | [x] |
| 0.3 | `shared/` package: rooms, telemetry rules, sanitiser, Zod appeal schema | `node --test` passes; client and server import it | [x] |

## 3. WBS — 1. HW1 Telemetry Reels Platform (Slides 19, 30)

| ID | Task | Acceptance | Status |
|---|---|---|---|
| 1.1 | Reel schema: `matchId`, `zone`, `recordedAt`; sample telemetry collection (`ReelTelemetry`, 60 samples × 250 ms) | Seed is deterministic; telemetry exists for every reel | [x] |
| 1.2 | `GET /api/v2/reels?player&stage&zone&page&limit` → `{ items, total, page, limit }` | Query filters + pagination tested | [x] |
| 1.3 | `GET /api/v2/reels/:id/telemetry` → samples + summary (fps mean/min/σ, stability %, recoil mean/max, desync max, frame-delta p95, badge) | Pure `summarizeTelemetry` unit-tested; 400/404 | [x] |
| 1.4 | Sample ban timeline (`2026-09-23` ban) + `GET /api/v2/case/timeline` + `GET /api/v2/reels/:id/ban-comparison` | Pure `compareBanTimeline` covers the 3 verdicts | [x] |
| 1.5 | `AppealSignature` model, unique `{ reelId, voterHash }`, HMAC voter hash | Index declared; same uid → same hash; secret required | [x] |
| 1.6 | `POST /api/v2/reels/:id/signatures` and `PATCH /api/v2/reels/:id/endorse` (auth) in one transaction | 201/200 · 409 duplicate (counter unchanged) · 401 · 400 · 404 | [x] |
| 1.7 | Concurrency: 50 parallel signatures by one user → 1 success / 49 × 409 / +1; by 50 users → +50 | Supertest + `npm run verify` | [x] |
| 1.8 | `GET /api/v2/me/signatures` (auth) → `{ reelIds }` | Client marks signed reels `aria-pressed="true"` | [x] |
| 1.9 | Reducer: `reelFilter`, `signedReelIds`, `REEL_SIGNED`, `SIGNATURES_LOADED` (pure) | Reducer tests | [x] |
| 1.10 | `RecoilTelemetryHud` (`useMemo` regional variance, badge, `aria-label`) | Component tests for the 3 badges + variance | [x] |
| 1.11 | Reels toolbar: player buttons (`aria-pressed`), stage + zone `<select>`; derived filtering, 0 effects | Test: filter changes visible reels without an effect | [x] |
| 1.12 | Sign button: signed-out hint, pending state, 409 → "already signed" without a second increment | Component test + E2E | [x] |
| 1.13 | Global auth bar in the header (sign-in needed on Reels, Case and Chat) | Chat/Reels tests still pass | [x] |

## 4. WBS — 2. HW2 Agentic WebMCP Copilot (Slides 20, 31)

| ID | Task | Acceptance | Status |
|---|---|---|---|
| 2.1 | Shared Zod schema `appealDraftSchema` + agent input `{ reelId, verifiedData }`; `z.toJSONSchema` output | Strict objects (`additionalProperties: false`), limits tested | [x] |
| 2.2 | Shared sanitiser: NFKC, control / zero-width / bidi removal; `detectInjection` flags | Unit tests incl. Trojan-Source characters | [x] |
| 2.3 | `POST /api/v2/appeals` (auth): Zod validation, server-computed `metricsSnapshot`, `source: human|agent`, stored `flags`; `GET /api/v2/me/appeals` | 201 · 400 with issues · 401 · 404 · client numbers ignored | [x] |
| 2.4 | Read rate limit 100/min per IP on `GET /api/*` | 101st request → 429 + `Retry-After` | [x] |
| 2.5 | Consent store/dialog generalised: title, labelled fields, warnings, confirm label | Dialog tests (approve, cancel, Esc) | [x] |
| 2.6 | Tool `queryEvidenceTelemetry` (readOnly) | Returns summary; title under `untrusted` | [x] |
| 2.7 | Tool `compareBanTimeline` (readOnly) | Returns verdict + sample at flag | [x] |
| 2.8 | Tool `draftCommunityAppeal` (mutating) | Invalid → error, no dialog; cancel → 0 POST; approve → 1 POST, `source: agent` | [x] |
| 2.9 | Tool `readRoomMessages` (readOnly) + `sendSupportMessage` (mutating, from the exercise) | Chat text sanitised, flagged, under `untrusted` | [x] |
| 2.10 | Page-side limiter: read tools 100 calls / 60 s | 101st call throws | [x] |
| 2.11 | `useWebMcpCopilot`: register in `useEffect`, teardown on unmount, feature-detect | StrictMode mount → 1 registration per tool | [x] |
| 2.12 | Case tab (human interface): ban timeline, reel analysis (abortable), appeal draft form (derived Zod errors), "My drafts" | Component tests | [x] |
| 2.13 | `public/llms.txt` (tools, endpoints, limits, safety policy) and `robots.txt` | Served by preview and production server | [x] |

## 5. WBS — 3. HW3 Multi-Room Chat & Production Deploy (Slides 21, 32)

| ID | Task | Acceptance | Status |
|---|---|---|---|
| 3.1 | Scoped Change Stream pipeline (`$match` room allow-list, `$project` without `senderUid`) | Realtime test: other collections / unknown rooms never broadcast; payload has no `senderUid` | [x] |
| 3.2 | Server-side sanitising of chat text | Zero-width / bidi characters removed before insert | [x] |
| 3.3 | 20+ messages per tab over exactly 1 WebSocket; room switch keeps 1 active | `npm run verify` | [x] |
| 3.4 | Token guard 401 (missing / forged) on every write route | Supertest + verify | [x] |
| 3.5 | Drawer at 600px container width, `aria-expanded`, ≥ 44px targets, ≥ 4.5:1 bubble contrast | Lighthouse a11y ≥ 95 + 375px screenshots | [x] |
| 3.6 | Production server: `helmet` CSP from env, static `client/dist`, SPA fallback, `trust proxy`, required env guard | Supertest + local production run in Chrome with 0 CSP violations | [x] |
| 3.7 | Deploy to a public host (Render/Railway + Atlas + Pusher + Firebase) | Public URL | [!] Not deployed — production mode verified locally (`verify:prod` 7/7); steps in README |

## 6. WBS — 4. Verification & delivery

| ID | Task | Acceptance | Status |
|---|---|---|---|
| 4.1 | `npm test` in all workspaces, `npm run lint` 0 warnings, `npm run build` | Logged numbers | [x] |
| 4.2 | `npm run verify` — headless Chrome on the full local stack | `docs/verification.json` | [x] |
| 4.3 | `npm run evidence` — screenshots (1440/375), Lighthouse per tab, consent dialogs | `docs/evidence/**` | [x] |
| 4.4 | `AI_FAILURE_AUDIT.md` (real defects + slide-contract defects + top-5 scan) | Each entry names its fix commit | [x] |
| 4.5 | README, report PDF `24520511_NguyenVuHieu.pdf` | Built from captured data only | [x] |
| 4.6 | Push to GitHub | Student decision | [ ] |

## 7. Contracts

### 7.1 Data

```text
EvidenceReel   { title, videoUrl, tag: himass|tanvuu, stage, zone: SEA|KR|EU|NA, matchId, recordedAt,
                 fps, verticalRecoilDeg, syncOffsetMs, endorsements ≥ 0, timestamps }
ReelTelemetry  { reelId (unique), sampleIntervalMs: 250, samples: [{ tMs, fps, recoilDeg, desyncMs }] × 60 }
AppealSignature{ reelId, voterHash, createdAt }   unique index { reelId: 1, voterHash: 1 }
Appeal         { reelId, authorUid, authorName, title, summary, evidencePoints[1..5], source: human|agent,
                 status: draft, flags[], metricsSnapshot{ fpsMean, stabilityPct, recoilMeanDeg, desyncMaxMs,
                 badge, verdict }, timestamps }
Message        (exercise) + text sanitised before insert
```

### 7.2 API (`/api/v2`, JSON, errors `{ error }`)

| Method | Route | Auth | Success | Errors |
|---|---|---|---|---|
| GET | `/reels?player&stage&zone&page&limit` | — | `200 { items, total, page, limit }` (limit ≤ 100) | 400 bad query · 429 |
| GET | `/reels/:id/telemetry` | — | `200 { reelId, sampleIntervalMs, samples, summary }` | 400 · 404 · 429 |
| GET | `/reels/:id/ban-comparison` | — | `200 { reelId, matchId, recordedAt, flaggedAt, offsetMs, recordingMs, verdict, sampleAtFlag }` | 400 · 404 · 429 |
| GET | `/case/timeline` | — | `200 { disclaimer, banIssuedAt, events[] }` | 429 |
| POST | `/reels/:id/signatures` | Bearer | `201 EvidenceReel` | 401 · 400 · 404 · **409 Already signed** |
| PATCH | `/reels/:id/endorse` | Bearer | `200 EvidenceReel` (same transaction) | 401 · 400 · 404 · 409 |
| GET | `/me/signatures` | Bearer | `200 { reelIds }` | 401 |
| POST | `/appeals` | Bearer | `201 Appeal` | 401 · 400 `{ error, issues }` · 404 |
| GET | `/me/appeals` | Bearer | `200 Appeal[]` (newest 20) | 401 |
| GET/POST | `/rooms/:roomId/messages` | POST: Bearer | as in the exercise | 401 · 400 · 404 |

### 7.3 WebMCP tools

| Tool | `readOnlyHint` | Input | Output (JSON string) |
|---|---|---|---|
| `queryEvidenceTelemetry` | true | `{ reelId }` | `{ ok, data: { reelId, player, stage, zone, summary }, untrusted: { title }, notice }` |
| `compareBanTimeline` | true | `{ reelId }` | `{ ok, data: comparison, untrusted: { title }, notice }` |
| `readRoomMessages` | true | `{ roomId, limit ≤ 20 }` | `{ ok, data: { roomId, count }, untrusted: { messages: [{ id, sender, text, flags }] }, notice }` |
| `draftCommunityAppeal` | false | `{ reelId, verifiedData: { title, summary, evidencePoints[] } }` | `{ ok, data: { staged: true, appealId, status: 'draft', flags } }` |
| `sendSupportMessage` | false | `{ roomId, message }` | `{ posted: true, id, roomId }` |

Read tools: 100 calls / 60 s in the page. Mutating tools: Zod → sanitise → consent dialog → token → request.

## 8. Decisions where the slides disagree or are wrong

| # | Topic | Slides | Decision |
|---|---|---|---|
| Q1 | Endpoint | Slide 19 `PATCH …/endorse`, Slide 30 `POST …/signatures` | Both, one handler and one transaction; POST answers 201, PATCH 200 |
| Q2 | Voter id | `sha256(req.ip + req.user.uid)` | `HMAC-SHA256(secret, uid)` — the IP changes per network (same person could sign twice) and behind a proxy it is the proxy's IP |
| Q3 | Insert then `$inc` | Two separate writes | One transaction, so a crash between them cannot leave a signature without its count |
| Q4 | `import { client } from '@webmcp/runtime'` | Slide 31 | Package does not exist on npm (`E404`); the client is the 2nd argument of `execute(input, client)` |
| Q5 | `parameters: { roomId: 'string' }` | Slide 27 | Not JSON Schema; `inputSchema` generated from Zod |
| Q6 | `verifiedData` from the agent | Slide 31 | Agent text only; numbers recomputed on the server (`metricsSnapshot`) |
| Q7 | Rate limit 100 req/min | Slide 31 (tools) | Page limiter for read tools **and** API limiter for `GET /api/*` |
| Q8 | Deployment | Slide 21 "Deployed URL" | Build + production server verified locally; public deployment needs the student's accounts |
| Q9 | Driver security | Slide 33 requires Mongoose 8 | `npm audit`: 2 critical advisories in `mongodb` 6.x, fixed only in 7.10 → `overrides` mongodb 7.10 + bson 7 under Mongoose 8; all tests pass; remove when moving to Mongoose 9 |
| Q10 | Read limit during E2E | 100/min | `verify` raises it to 1000/min for its own run (UI flows exceed 100); Supertest proves 429 at the real limit; H2-11 checks the policy header |

## 9. Implementation log

| Area | Result (2026-12-11) | Evidence |
|---|---|---|
| Unit / API tests | shared 14 · server 62 · client 85 = **161 pass**; oxlint 0 warnings; build OK | `npm test`, `npm run lint` |
| HW1 | Filters derived (0 extra requests); HUD on all 14 reels; only the visible reel plays; CLS 0; 50 parallel signs by 1 user → 1×201 + 49×409 (+1); by 50 users → +50 | `docs/verification.json` H1-1…H1-8, `docs/evidence/hw1-reels/signature-race.json` |
| HW2 | 5 tools registered once; summary equals the API; injection flagged; invalid → no dialog; Cancel → 0 POST; Approve → 1 POST with server snapshot; page limiter stops at 100; human form | H2-1…H2-11, `docs/evidence/hw2-copilot/` |
| HW3 | 20 UI messages over 1 WebSocket, tab B gets all 20; room switch → 1 active; 50-burst in 96 ms rendered once; container drawer; 44px targets; contrast 15.77:1; no clipped controls at 375px | H3-1…H3-7, `docs/evidence/hw3-chat/` |
| Production | API serves the build with CSP + COOP; popup sign-in and WS push work; 0 CSP violations; refuses to start without `VOTER_HASH_SECRET` | `docs/verification-prod.json` P-0…P-6 |
| Lighthouse | 100/100/100/100 on Evidence, Reels, Case, Chat — desktop **and** mobile (form factor checked in every report) | `docs/evidence/lighthouse-summary.json` |
| AI audit | 10 AI defects (AI-01 … AI-10), 10 slide-contract defects, top-5 scan 0 code matches | `AI_FAILURE_AUDIT.md` |
