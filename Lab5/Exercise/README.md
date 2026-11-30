# Lab 5 — Pure Reducer Architecture, Short-Video Reels, Real-Time & Agentic Web

In-class Exercises 0.1–3.2 integrated into Sprints 1–3: a #JusticeForHimassTanVuu evidence dashboard, a 60fps handcam reels feed with an atomic endorse counter, a real-time two-room chat, and WebMCP tools for browser AI agents.
See `TASK_DECOMPOSITION.md` (WBS + decisions), `project-rules.md` (rules) and `AI_FAILURE_AUDIT.md` (verified AI defects). The evidence report is `24520511_NguyenVuHieu.pdf`.

> All telemetry and clips are synthetic sample data for a classroom case study, not real match data.

## Stack

React 19 (`useReducer`, split context, `useEffectEvent`) · Vite · `pusher-js` · Firebase **v10+ modular** Auth · `lucide-react` · Express 5 · **Mongoose 8** · MongoDB Change Streams · `pusher` / local Pusher-protocol relay (`ws`) · `firebase-admin` · Vitest + RTL + Supertest + `mongodb-memory-server` · Oxlint

## Run (no cloud keys needed)

```bash
cp .env.example .env                       # .env is gitignored; defaults work locally

# 1. Firebase Auth Emulator (demo-lab5 project → no real Firebase keys)
npx firebase-tools emulators:start --only auth --project demo-lab5

# 2. API on an in-memory MongoDB replica set (Change Streams need one) + local Pusher relay on :6001
cd server && npm install && npm run dev:memory      # http://localhost:3001

# 3. Client
cd client && npm install && npm run dev             # http://localhost:5173  (?tab=reels | ?tab=chat)
```

Production / real services: set `MONGODB_URI` (Atlas or a replica set) and run `npm start`; set `PUSHER_APP_ID`, `PUSHER_SECRET`, `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER` and leave `VITE_PUSHER_HOST` empty to use Pusher Channels; set the `VITE_FIREBASE_*` config of a real project and leave `VITE_FIREBASE_AUTH_EMULATOR` / `FIREBASE_AUTH_EMULATOR_HOST` empty.

| Tab | Exercise / Sprint | What to look at |
|---|---|---|
| Evidence (`/`) | Ex 0.1, 0.2 · Sprint 1 | `appReducer` + `AppStateContext` / `AppDispatchContext`, memoised `ThemeToggle`, derived filter + clamped pagination (0 `useEffect`), `@container` grid |
| Reels (`?tab=reels`) | Ex 1.1, 1.2 · Sprint 2 | scroll-snap feed, `IntersectionObserver(0.75)` play/pause, CSS marquee, HUD, Endorse → `PATCH …/endorse` (`$inc`) |
| Chat (`?tab=chat`) | Ex 2.1, 2.2 · Sprint 3 | Google sign-in (popup), `useRealtimeRoom`, Change Stream push, `aria-live` log, 600px container-query drawer |
| (all tabs) | Ex 3.1, 3.2 | `searchEvidenceClips` (read-only) and `sendSupportMessage` (consent dialog) registered on `document/navigator.modelContext`; `/llms.txt`, `/robots.txt` |

## Verify

```bash
cd client && npm test && npm run lint && npm run build   # 54 tests (7 files), 0 lint warnings
cd server && npm test                                    # 25 Supertest/realtime tests on a replica set
cd client && npm run build && npm run verify             # 22 headless-Chrome checks → ../docs/verification.json
cd client && npm run evidence                            # screenshots + Lighthouse → ../docs/evidence/
```

`verify` / `evidence` start the emulator, API and `vite preview` themselves. They need Google Chrome and the Puppeteer bundle path in `scripts/harness.mjs` (override with `CHROME_PATH`, `PUPPETEER_BUNDLE`, and `FIREBASE_BIN` for a local `firebase` CLI).

## API

| Method | Route | Auth | Response |
|---|---|---|---|
| `GET` | `/api/v2/reels` | — | `200 EvidenceReel[]` |
| `PATCH` | `/api/v2/reels/:id/endorse` | — | `200 EvidenceReel` (atomic `$inc`) · `400 Invalid reel id` · `404 Reel not found` |
| `GET` | `/api/v2/rooms/:roomId/messages` | — | `200 Message[]` (last 50, oldest first) · `404 Unknown room` |
| `POST` | `/api/v2/rooms/:roomId/messages` | `Bearer <Firebase ID token>` | `201 Message` · `400` text 1–500 chars · `401 Missing token / Unauthorized` |
| `GET` | `/api/v2/realtime/stats` | — | relay socket counters (development) |

`roomId ∈ { appeal-hub, hen-ho }`. `senderUid` / `senderName` always come from the verified token; `{ via: 'agent' }` marks a message `agent-assisted`. Broadcasts come only from the Change Stream (`room-<roomId>` / `chat-message`).

## Decisions where the slides disagree

| Topic | Slides | Chosen |
|---|---|---|
| Effect deps | `[roomId]` vs `[roomId, dispatch]` | `[roomId, dispatch]` (dispatch is stable) |
| Teardown order | `unsubscribe(); disconnect();` | `disconnect()` deferred one tick — pusher-js defers sends (AI-04) |
| WebMCP object | `navigator.modelContext` + `unregisterTool` | Both supported: `document.modelContext` (current Chrome) with `AbortSignal`, else `navigator.modelContext`; teardown aborts and calls `unregisterTool` if present |
| Schema field | `parameters` vs `inputSchema` | `inputSchema` + `annotations.readOnlyHint` (current spec) |
| Consent | `client.requestUserInteraction({type})` vs `({reason})` | Our own `<dialog>` always; run inside `client.requestUserInteraction(callback)` when the browser provides it |
| Express 5 errors | `try/catch + next(err)` vs native | Native async rejection + one central error middleware |
| Reels height | `height: 100dvh` | The reels tab locks the page to `100dvh`; the feed fills it under the header so controls are never off-screen |

## Known limits

- Chrome used for verification has no built-in WebMCP; tools were driven through an injected test harness (see `AI_FAILURE_AUDIT.md`).
- Pusher Channels cloud and real Firebase projects were not exercised (no keys); the same code paths ran against the local relay and the Auth Emulator.
- React DevTools Profiler cannot run headless; render isolation is proven by `AppProvider.test.jsx` (memo bail-out, icon render count 0).
