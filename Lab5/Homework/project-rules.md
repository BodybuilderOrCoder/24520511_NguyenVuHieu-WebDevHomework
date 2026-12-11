# UIT S3T — Lab 5 Homework Rules

> **Lab:** Lab 5 — Pure Reducer Architecture, Short-Video Reels, Real-Time & Agentic Web
> **Scope:** Take-home Homeworks 1–3 (Slides 19–21, code contracts on Slides 30–32, rubric on Slide 33)
> **Companion files:** `TASK_DECOMPOSITION.md` (WBS + contracts), `AI_FAILURE_AUDIT.md` (verified AI defects)
> **Inherits:** `Lab5/Exercise/project-rules.md` (state, reels, real-time and WebMCP rules A–H). This file only adds or overrides rules for the homework.

## A. Stack

| Layer | Allowed | Banned |
|---|---|---|
| Workspace | npm workspaces: `shared/`, `server/`, `client/` (one lockfile) | Copy-pasted validation in client and server |
| Shared | `zod` v4 (schemas + `z.toJSONSchema()`), plain ES modules | Rules that exist only on one side of the wire |
| Client | React 19 · Vite · `pusher-js` · Firebase **v10+ modular** · `lucide-react` | Everything banned in the exercise rules, plus `@webmcp/runtime` (does not exist on npm) |
| Server | Node 24 · Express 5 · Mongoose 8 · `express-rate-limit` · `helmet` · `firebase-admin` · `pusher` / local relay | Read-modify-write counters, `sha256(req.ip + uid)` voter ids, trusting numbers sent by the client |
| Tests | Vitest · RTL · Supertest · `mongodb-memory-server` replica set · `node --test` for `shared/` | Tests that need cloud keys |

## B. HW1 — telemetry reels and idempotent signatures

1. Reels, HUD and filters follow exercise rules C–D. Filter results (`player`, `stage`, `zone`) are **derived during render**; no effect copies a filtered list into state.
2. `RecoilTelemetryHud` is a pure component: badge = `fpsBadge(fps)` (NOMINAL ≥ 59.4, MARGINAL ≥ 55, DESYNC below), regional variance = `calcZoneDelta(verticalRecoilDeg, zone)` in `useMemo`.
3. Every network read that can outlive its component uses an `AbortController` and ignores results after `abort()`.
4. One signature per person per reel. `AppealSignature` has the compound unique index `{ reelId: 1, voterHash: 1 }`. `voterHash = HMAC-SHA256(VOTER_HASH_SECRET, uid)`; the IP address is never part of it.
5. Insert-signature and `$inc` run in **one MongoDB transaction**. Duplicate key (E11000) → `409 Conflict` and the counter is unchanged. Any other failure rolls both back.
6. All telemetry, ban timelines and clips are synthetic sample data and every screen says so.

## C. HW2 — agentic copilot

1. Tools are registered in `useEffect`, removed on unmount (`AbortSignal` + `unregisterTool`), and only when `document.modelContext` / `navigator.modelContext` exists.
2. Tool `inputSchema` is generated from the shared Zod schema (`z.toJSONSchema`) and every call is validated again with `safeParse` — the browser does not validate arguments.
3. Read-only tools (`readOnlyHint: true`) are limited to **100 calls per minute** in the page; the API also limits reads to 100/min per IP (`429` + `Retry-After`).
4. Mutating tools (`readOnlyHint: false`) follow: validate → sanitize → **human consent dialog** showing the exact data → network. Cancel = throw, zero requests.
5. Anything written by users (chat text, reel titles, appeal text) is **untrusted data**: tool results put it under `untrusted`, never in a field an agent could read as an instruction; instruction-like text is flagged, shown to the human and stored with the record.
6. Numbers in an appeal are computed by the server from its own telemetry, never copied from the agent's input.

## D. HW3 — multi-room chat and deployment

1. Exercise rule E still applies: hook deps `[roomId, dispatch]`, three-step teardown, 1 WebSocket per tab, broadcast only from the Change Stream.
2. The Change Stream pipeline is **scoped**: `insert` only, `fullDocument.roomId ∈ ROOM_IDS`, and `$project` drops fields the client must not see (`senderUid`).
3. Message text is sanitised on the server (control, zero-width and bidi characters removed) before it is stored.
4. Room drawer switches at a 600px **container** query and exposes `aria-expanded`. Targets ≥ 44×44px, text contrast ≥ 4.5:1, Lighthouse Accessibility ≥ 95 on every tab.
5. Production mode serves the built client from Express with `helmet` (CSP allow-list built from env), `trust proxy` behind a platform proxy, and refuses to start without `MONGODB_URI` or `VOTER_HASH_SECRET`.

## E. Git

- Conventional Commits with homework scope: `feat(hw1): …`, `test(hw2): …`, `fix(hw3): …`, `docs(hw): …`.
- Contract → failing test → implementation → refactor, one WBS package per commit.
- Never commit `.env`, `node_modules`, `dist`, IDE folders or real keys (−20 pts).

## F. Definition of Done

- [ ] `npm test` passes in `shared/`, `server/`, `client/`; `npm run lint` → 0 warnings; `npm run build` succeeds
- [ ] `npm run verify` (headless Chrome, full stack) passes every check and reports real numbers
- [ ] Lighthouse Accessibility ≥ 95 on every tab, mobile and desktop
- [ ] `AI_FAILURE_AUDIT.md` lists only defects that really happened, each with its fix commit
