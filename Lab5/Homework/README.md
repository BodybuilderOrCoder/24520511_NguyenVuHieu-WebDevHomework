# Lab 5 — Homeworks 1–3

One app for all three take-home assignments (Slides 19–21, contracts 30–32). It started from `Lab5/Exercise`, which is left unchanged.

| HW | What | Where to look |
|---|---|---|
| HW1 — Telemetry Reels | 100dvh scroll-snap reels, `RecoilTelemetryHud` (badge + regional variance), derived player / stage / zone filters, one signature per person per reel (transaction + unique index, 409) | Reels tab · `server/routes/reels.js` · `server/services/signatures.js` |
| HW2 — Agentic WebMCP Copilot | 5 tools (3 read-only, 2 behind a consent dialog), Zod schemas shared with the API, 100 reads/min limits, untrusted-content envelope, `llms.txt`, `robots.txt`, and a human Case tab for the same actions | Case tab · `client/src/agent/webmcpRegistry.js` · `shared/` |
| HW3 — Multi-room chat & deploy | Two rooms, scoped Change Stream, 1 WebSocket per tab, Firebase token guard, 600px container drawer, WCAG 2.2 AA, production server (helmet CSP, static build) | Chat tab · `server/realtime/changeStream.js` · `server/config.js` |

See `TASK_DECOMPOSITION.md` (WBS, contracts, decisions), `project-rules.md`, `AI_FAILURE_AUDIT.md` (verified AI defects and slide-contract defects) and the report `24520511_NguyenVuHieu.pdf`.

> Every clip, telemetry value and ban timeline is **sample data** for a classroom case study. None of it is a real match, KRAFTON, PGS or player record.

## Layout

```
Lab5/Homework/
├── shared/   rooms, telemetry rules (fpsBadge, calcZoneDelta), sanitiser + injection flags, Zod appeal schema
├── server/   Express 5 · Mongoose 8 · express-rate-limit · helmet · firebase-admin · pusher / local relay
├── client/   React 19 · Vite · pusher-js · Firebase v10+ modular · lucide-react · zod (lazy chunk)
└── docs/     verification.json, verification-prod.json, evidence/**
```

## Run (no cloud keys needed)

```bash
npm install                     # once, at Lab5/Homework (npm workspaces)
cp .env.example .env            # .env is gitignored; local defaults work

npx firebase-tools emulators:start --only auth --project demo-lab5     # Auth Emulator (needs Java)
npm run dev:memory -w server    # API :3001 on an in-memory replica set + Pusher-protocol relay :6001, seeded
npm run dev -w client           # http://localhost:5173  (?tab=reels | case | chat)
```

## Verify

```bash
npm test          # shared 14 (node:test) · server 62 (Supertest, replica set) · client 85 (Vitest + RTL)
npm run lint      # oxlint, 0 warnings
npm run build
npm run verify    # 27 headless-Chrome checks on the full stack → docs/verification.json
npm run verify:prod -w client    # 7 checks with the API serving the production build → docs/verification-prod.json
npm run evidence  # screenshots + Lighthouse desktop & mobile per tab → docs/evidence/
npm run report    # → 24520511_NguyenVuHieu.pdf
```

`verify`, `verify:prod` and `evidence` start the emulator, API and preview themselves. They need Google Chrome and the Puppeteer bundle path in `client/scripts/harness.mjs` (override with `CHROME_PATH`, `PUPPETEER_BUNDLE`, `FIREBASE_BIN`). `verify` raises the API read limit to 1000/min for its own run only, because the UI flows make more than 100 reads; Supertest checks the 429 at the real limit.

Latest results: 161 unit/API tests pass · verify 27/27 · verify:prod 7/7 · Lighthouse 100/100/100/100 on all 4 tabs, desktop and mobile.

## API (`/api/v2`)

| Method | Route | Auth | Response |
|---|---|---|---|
| GET | `/reels?player&stage&zone&page&limit≤100` | — | `{ items, total, page, limit }` |
| GET | `/reels/:id/telemetry` | — | 60 samples × 250 ms + summary |
| GET | `/reels/:id/ban-comparison` | — | `handcam-covers-flag` · `flag-outside-recording` · `no-flag-for-match` |
| GET | `/case/timeline` | — | sample ban timeline (ban 2026-09-23, sample) |
| POST / PATCH | `/reels/:id/signatures` / `/reels/:id/endorse` | Bearer | 201 / 200 reel · **409 Already signed** · 400 · 404 · 401 |
| POST | `/appeals` | Bearer | 201 draft with server `metricsSnapshot` and `flags` · 400 `{ error, issues }` |
| GET | `/me/signatures`, `/me/appeals` | Bearer | caller's reel ids / newest 20 drafts |
| GET / POST | `/rooms/:roomId/messages` | POST: Bearer | as in the exercise; text sanitised on the server |

All `GET /api/*` requests: 100 per minute per IP (`429` + `Retry-After`, IETF draft-8 `RateLimit` headers).

## Deploy (HW3)

Production is one Node process: `SERVE_CLIENT=1` makes the API serve `client/dist` (same origin, so no CORS) with helmet's CSP and `Cross-Origin-Opener-Policy: same-origin-allow-popups` (needed by the Firebase popup).

1. MongoDB Atlas cluster (Atlas is a replica set, so Change Streams and transactions work) → `MONGODB_URI`.
2. Pusher Channels app → `PUSHER_APP_ID`, `PUSHER_SECRET`, `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER`; leave `VITE_PUSHER_HOST` empty.
3. Firebase project with Google sign-in → `VITE_FIREBASE_*`, `FIREBASE_PROJECT_ID`; leave both emulator variables empty and add the host to Authorized domains.
4. Host (e.g. Render web service): build `npm ci && VITE_API_URL= npm run build`, start `npm start`. Set `SERVE_CLIENT=1`, `TRUST_PROXY=1`, a random `VOTER_HASH_SECRET`, and `CLIENT_ORIGIN` = the public URL.

`npm run verify:prod` runs exactly this mode locally (with the emulator and relay instead of cloud services): 7/7, including 0 CSP violations. **No public deployment was made**, because it needs the student's own Atlas, Pusher, Firebase and hosting accounts.

## Decisions where the slides disagree or are wrong

See `TASK_DECOMPOSITION.md` §8 and `AI_FAILURE_AUDIT.md` Part B. In short:
- the voter id is an HMAC of the uid, not `sha256(ip + uid)`;
- insert + `$inc` run in one transaction;
- `@webmcp/runtime` does not exist;
- tool schemas are generated from Zod;
- the server computes every appeal number itself.

## Known limits

- Chrome has no built-in WebMCP yet; the tools were driven through an injected `navigator.modelContext` test harness. The toolkit chunk is only downloaded when `modelContext` exists.
- Cloud Pusher, real Firebase projects and Atlas were not exercised (no keys). The same code paths ran against the local relay, the Auth Emulator and an in-memory replica set.
- Mongoose 8 runs on `mongodb` 7.10 + `bson` 7 through `overrides` (fixes 2 critical driver advisories; not an officially supported pairing). Remove the override when moving to Mongoose 9.
- Lighthouse reports LCP as null in this harness; CLS is also measured in-page (`scripts/cls-probe.mjs`).
