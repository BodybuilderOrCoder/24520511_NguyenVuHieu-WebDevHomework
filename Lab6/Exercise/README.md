# Lab 6 — Media Social Architecture, AI Agents for Web Dev & 2026 Career Readiness

In-class Exercises 0.1–3.2 integrated into Sprints 1–3: a #JusticeForHimassTanVuu social evidence feed (React 19 + TypeScript strict + Zod), a signed direct media upload pipeline (Express 5 + Mongoose 8 + R2/S3 presigned PUT, no GridFS), and a web-dev audit & QA agent (custom MCP v2 server + bounded `ToolLoopAgent` + Playwright MCP).
See `TASK_DECOMPOSITION.md` (WBS + contracts + decisions), `project-rules.md`, `AGENTS.md` (agent rulebook) and `AI_FAILURE_AUDIT.md` (verified AI defects). The evidence report is `24520511_NguyenVuHieu.pdf`.

> All posts, stories and images are synthetic sample data for a classroom case study, not real match data.

## Stack

React 19 (`createRoot`, `useId`, `useEffectEvent`, native `<dialog>`) · TypeScript 6 strict · Zod 4 · Vite 8 · Firebase **v10+ modular** Auth · `pusher-js` · Express 5 · **Mongoose 8** · MongoDB Change Streams · `@aws-sdk/client-s3` + `s3-request-presigner` (Cloudflare R2 / S3) · **Multer 2.5** · `firebase-admin` · `@modelcontextprotocol/server` / `client` **v2** · AI SDK 7 `ToolLoopAgent` · `@playwright/mcp` · Vitest · Supertest · `mongodb-memory-server` · Playwright · ESLint 9

```text
apps/web                     React feed, auth dialog, signed upload form
apps/api                     Express API, presigner, Multer avatar route, change stream → Pusher, local object store
packages/mcp-audit-server    MCP v2: check_env_leaks, audit_wcag_buttons (stdio + Streamable HTTP)
packages/qa-agent            ToolLoopAgent (isStepCount(15), applyPatch needs approval), Playwright MCP audit
tests/e2e                    Playwright suites on the built bundle
```

## Run (no cloud keys needed)

```bash
cp .env.example .env     # .env is gitignored; every value is a local placeholder
npm install              # Node ≥ 24 (runs the API's .ts files directly)
npm run dev              # Auth Emulator :9099 · API :3001 · object store :9000 · Pusher relay :6001 · web :5173
```

`npm run dev` starts an in-memory MongoDB **replica set** (Change Streams need one), a local S3-compatible bucket that **verifies SigV4 presigned PUTs** (expiry, signature, signed `content-type`/`content-length`), seeds four posts, and the Firebase Auth Emulator (`npx firebase-tools`, needs Java). Register in the app's *Sign in* dialog with any email.

Production / real services: set `MONGODB_URI`; `S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `CDN_BASE_URL` (bucket CORS must allow `PUT` with `content-type` from the web origin); `PUSHER_APP_ID`/`PUSHER_SECRET` with an empty `VITE_PUSHER_HOST`; the `VITE_FIREBASE_*` config of a real project with an empty `VITE_FIREBASE_AUTH_EMULATOR` / `FIREBASE_AUTH_EMULATOR_HOST`.

## Verify

```bash
npm run ci          # = typecheck → lint → test → build (+ bundle leak check) → e2e
npm run typecheck   # tsc --noEmit in all workspaces
npm run lint        # ESLint 9, --max-warnings=0, bans gridfs / ReactDOM.render / form-data / MCP v1 / maxSteps / Heroku
npm test            # Vitest: web 44 · api 35 · mcp-audit-server 15 · qa-agent 9
npm run e2e         # Playwright: 13 tests on the built bundle (starts its own stack)
npm run evidence    # screenshots, guard table, MCP runs, agent runs, Lighthouse → docs/evidence/
```

Agent tooling:

```bash
npm run agent --workspace @lab6/qa-agent                 # interactive y/N before applyPatch
npm run agent --workspace @lab6/qa-agent -- --deny       # non-interactive evidence runs
npm run start --workspace @lab6/mcp-audit-server         # stdio MCP server (for Claude Code / Copilot / Cursor)
npm run start:http --workspace @lab6/mcp-audit-server    # Streamable HTTP on 127.0.0.1:3333/mcp (Origin/Host 403)
node packages/qa-agent/src/playwrightMcpAudit.ts http://localhost:5173/   # Playwright MCP snapshot audit
```

MCP client config (stdio): `{ "command": "node", "args": ["packages/mcp-audit-server/src/index.ts"], "env": { "MCP_AUDIT_ROOT": "<path to Lab6/Exercise>" } }`.

## API

| Method | Route | Auth | Response |
|---|---|---|---|
| `GET` | `/api/v2/posts` | — | `200 Post[]` (newest 20) |
| `POST` | `/api/v2/posts` | `Bearer <Firebase ID token>` | `201 Post` · `400` invalid body / URL not in your prefix / object missing / not an image · `401` |
| `POST` | `/api/v2/media/sign` | Bearer | `200 { uploadUrl, publicUrl, key, expiresIn: 120 }` · `400` MIME ∉ {jpeg, png, webp} or size ∉ 1…5 MB · `401` |
| `POST` | `/api/v2/users/me/avatar` | Bearer | `multipart/form-data` field `avatar` → `201 { avatarUrl }` · `400` > 5 MB / wrong MIME / magic bytes ≠ MIME / extra parts · `401` |
| `GET` | `/api/v2/stories` | — | `200 Story[]` |

Real-time: Change Stream (`insert` on `posts`) → Pusher channel `posts`, event `inserted`, payload = the same serialised `Post`.

## Decisions where the slides disagree

| Topic | Slides | Chosen |
|---|---|---|
| Agent bound | `isStepCount(20)` (Ex 2.2) vs `15` (Slides 27, 29, 33) | `isStepCount(15)` |
| Presign expiry | `≤ 300 s` / `120` / Cloudinary `ttl: 3600` | 120 s, and `content-length` is signed too |
| `createdAt` index | `-1` (code) vs `1` (caption) | `{ createdAt: -1 }` (matches the sort) |
| Zod 4 formats | `z.string().url()` / `.datetime()` | `z.url()` / `z.iso.datetime()` |
| Agent model | `anthropic/claude-3-5-sonnet-20241022` (retired) | `QA_AGENT_MODEL` env; offline scripted model by default |
| Verify button | text flips with `aria-pressed` | stable "Verify" text + `aria-pressed` |
| Accessibility snapshot | `page.accessibility.snapshot()` | removed in Playwright 1.66 → Playwright MCP `browser_snapshot` |
| Lint | Oxlint (earlier labs) vs ESLint (Ex 3.1) | ESLint 9 (`jsx-a11y` has no ESLint 10 support; `typescript-eslint` needs TS < 6.1) |
| CI location | `.github/` inside the lab tree | `/.github/workflows/lab6-exercise-ci.yml` at the repository root (GitHub only reads that) |

## Known limits

- Cloudflare R2, Pusher Channels and a real Firebase project were not exercised (no keys); the same code paths ran against the local SigV4-verifying object store, the Pusher-protocol relay and the Auth Emulator.
- The GitHub Actions workflow was run locally as `npm run ci` (`docs/evidence/ci/local-ci.log`); it has not run on GitHub because nothing was pushed.
- The QA agent was exercised with the offline scripted model (and `MockLanguageModelV4` in tests). A real LLM needs `QA_AGENT_MODEL` + `AI_GATEWAY_API_KEY`.
- Chrome DevTools MCP was used only through its bundled Lighthouse (Lighthouse in this harness reports no LCP value, so LCP is measured in-page with `PerformanceObserver`). The Lighthouse `ard-schema` agentic-browsing audit fails and is out of Lab 6 scope.
- Multer is used for avatars only; post images never pass through the API.
