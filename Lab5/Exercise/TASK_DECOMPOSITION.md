# LAB 05 — EXERCISE TASK DECOMPOSITION & WBS

**Course:** Advanced Web Development (UIT – VNUHCM, S3T)  
**Scope:** Exercises 0.1–3.2, In-Class Sprints 1–3 and Live Defense only (Homeworks 1–3 are tracked separately in `Lab5/Homework/TASK_DECOMPOSITION.md`)  
**Location:** `Lab5/Exercise/TASK_DECOMPOSITION.md`  
**Status:** Not started — all work packages pending  
**Source:** Lab 05 slide deck "Pure Reducer Architecture, Short-Video Reels, Real-Time & Agentic Web" (Slides 2–18 and Code Contracts on Slides 23–29)

> **Agent boundary:** Work only inside `Lab5/Exercise/`. Do not modify `Lab4/`, earlier labs or `Lab5/Homework/` unless explicitly requested. Lab 4 code may be **read** as the starting point (FormContext, SwipeDeck, Mongoose 8 REST API) but must be copied, not edited in place. Preserve the existing framework, files and Git history. Never commit `.env` or real API keys. Never claim tests, Lighthouse scores, DevTools measurements or requirements passed without evidence.

## 1. Project overview

| WBS | Work package | Required outcome | Status |
|---|---|---|---|
| 0.0 | Bridge & Deprecation Audit | Lab 4 → Lab 5 baseline, legacy bugs and dead packages identified | Pending |
| 1.0 | Part 0 — State Architecture (Ex 0.1, 0.2) | Pure `useReducer` + Split Context; zero-effect derived pagination; responsive layout | Pending |
| 2.0 | Part 1 — Short-Video Reels (Ex 1.1, 1.2) | 60fps vertical reels with IntersectionObserver; Express 5 + Mongoose 8 atomic `$inc` | Pending |
| 3.0 | Part 2 — Real-Time Sync (Ex 2.1, 2.2) | Leak-free Pusher hook, Firebase v10+ modular auth, MongoDB Change Streams, token-verified API | Pending |
| 4.0 | Part 3 — Agentic Web (Ex 3.1, 3.2) | WebMCP read-only tool + mutating tool behind human consent; `llms.txt`; legacy React 9 package refactor | Pending |
| 5.0 | In-Class Sprints 1–3 | Exercises integrated into one working evidence dashboard + chat workspace | Pending |
| 6.0 | Live Defense & `AI_FAILURE_AUDIT.md` | 3-minute live refactor defense; real hallucination log (15% of lab grade) | Pending |
| 7.0 | Integration and delivery | Verification contract, security review, docs, atomic commits, submission | Pending |

**Legend:** `[x]` completed and verified with evidence; `[ ]` pending; `[!]` needs additional verification or a decision. A checked item means the implementation exists **and** the listed acceptance check was actually run.

### 180-minute timebox (from Slide 6)

| Block | Content | Time |
|---|---|---|
| Block 1 | Lab 4→5 Bridge, Deprecation Audit, Exercise 0.1 | 0–40m |
| Block 2 | Exercise 0.2 → Sprint 1 | 40–75m (Sprint 35m) |
| Block 3 | Exercises 1.1 & 1.2 → Sprint 2 | 75–120m (Sprint 45m) |
| Block 4 | Exercises 2.1 & 2.2 (Real-Time Sync) | within Sprint 3 window |
| Block 5 | Exercises 3.1 & 3.2 → Sprint 3 → Live Defense | 120–180m |

## 2. WBS — Bridge & Deprecation Audit (Block 1)

**Original requirements:** Identify the four core shifts Lab 4 → Lab 5 and audit legacy Lab 5 (2022) slides and the 5 linked Google Docs for deprecated packages and code bugs.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 0.1 | Set up `Lab5/Exercise/` workspace | `client/` (React 19 + Vite) and `server/` (Express 5 + Mongoose 8) run locally; scripts documented | [ ] |
| 0.2 | Copy Lab 4 baseline | FormContext, SwipeDeck and REST API copied in; Lab 4 folder unchanged | [ ] |
| 0.3 | Record legacy bug list | `class=` typo, inverted `dataset.theme`, `useState("")` for arrays, redundant slicing effect, `likes: String`, Mongoose callbacks, `[messages]` socket leak, exposed client key, Firebase v8 ("freebase" typo) listed with file/slide reference | [ ] |
| 0.4 | Record dead/EOL packages | `react-ticker`, MUI v4, Firebase v8, `styled-components`, `phosphor-react` and replacements noted | [ ] |
| 0.5 | Create `.env.example` and `.gitignore` | `VITE_*` public keys only on client; server secrets via `process.env`; `.env` ignored | [ ] |
| 0.6 | Create governance files | `project-rules.md`, this WBS and an empty `AI_FAILURE_AUDIT.md` exist | [ ] |

## 3. WBS — Part 0: State Architecture

### Exercise 0.1 — Pure `useReducer` & Split Context

**Original requirements:** Replace monolithic Lab 4 FormContext (full sub-tree re-renders on live data) with a pure `appReducer(state, action)` split across `AppStateContext` and `AppDispatchContext`. Fix legacy React 3 (`useState`) and React 6 (`useContext`) bugs.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 1.1 | Define state shape and action types | `{ theme, activeTab, activeRoom, evidenceList, filterTag, currentPage, pageSize, messages }` typed/documented | [ ] |
| 1.2 | Implement pure `appReducer` | No side effects, no mutation, unknown action handled; unit tests for each action | [ ] |
| 1.3 | Implement `AppProvider.jsx` with two contexts | State and dispatch in separate providers; `useAppState()` / `useAppDispatch()` hooks throw outside provider | [ ] |
| 1.4 | Sync theme to DOM | `useEffect(() => { document.documentElement.dataset.theme = state.theme }, [state.theme])`; toggle direction correct | [ ] |
| 1.5 | Fix legacy JSX bugs | `class=` → `className`; inverted theme toggle corrected | [ ] |
| 1.6 | Verify render isolation | React DevTools Profiler: dispatch-only components (e.g. `ThemeToggle`) do not re-render on data/page change — screenshot saved | [ ] |

### Exercise 0.2 — Zero-Effect Pagination & Container Queries

**Original requirements:** Pagination slices are derived state — never stored via a secondary `useEffect`. Fix React 8 (pagination) and React 7 (responsive) legacy bugs.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 1.7 | Implement `EvidenceGrid.jsx` | `totalPages`, `filtered`, `visibleItems` computed during render (`useMemo` only where justified) | [ ] |
| 1.8 | Remove redundant effects | Zero `useEffect` used for filtering/slicing; `useState([])` for arrays | [ ] |
| 1.9 | Stable keys | Items keyed by `item._id`, never array index; zero console key warnings | [ ] |
| 1.10 | Page bounds handling | Page clamps when filter shrinks list; `totalPages` ≥ 1 for empty list | [ ] |
| 1.11 | Fix responsive layout | Remove rigid 800px container; use `100dvh`, `clamp()`, `@container` queries | [ ] |
| 1.12 | Touch targets & a11y | Interactive controls ≥ 44×44px; native `<button>`; visible focus | [ ] |

## 4. WBS — Part 1: Short-Video Reels

### Exercise 1.1 — 60fps Vertical Reels & IntersectionObserver

**Original requirements:** Upgrade Lab 4 SwipeDeck → reels frontend (legacy Slides 04–09). Full-viewport vertical snap feed, auto-play only the visible clip, replace dead UI packages.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 2.1 | Reels container layout | `height: 100dvh`, `scroll-snap-type: y mandatory`, `overflow-y: scroll` | [ ] |
| 2.2 | Video sizing | `object-fit: cover`, 100% width/height; no layout shift (CLS 0 target) | [ ] |
| 2.3 | `ReelCard.jsx` IntersectionObserver | `threshold: 0.75`; `play().catch()` guarded (fallback to muted); pause when offscreen | [ ] |
| 2.4 | Observer cleanup | `observer.disconnect()` on unmount; no orphaned observers after list changes | [ ] |
| 2.5 | Replace `react-ticker` and MUI v4 | CSS `@keyframes` marquee using `translate3d()`; semantic accessible buttons; packages removed from `package.json` | [ ] |
| 2.6 | Reduced motion | `@media (prefers-reduced-motion: reduce)` stops ticker/animations | [ ] |
| 2.7 | Verify playback behavior | Rapid scrolling leaves only the visible video playing (checked in DevTools / manual log) | [ ] |

### Exercise 1.2 — Express 5 & Mongoose 8 Atomic `$inc`

**Original requirements:** Fix legacy Slides 11–12 backend. Remove Mongoose callbacks and obsolete connection flags; migrate `likes: String` to numeric endorsements; use atomic `$inc`.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 2.8 | Clean server bootstrap | No `useNewUrlParser` / `useUnifiedTopology`; `await mongoose.connect()`; URI from `process.env` | [ ] |
| 2.9 | `EvidenceReel` schema | `title`, `videoUrl`, `fps`, `verticalRecoilDeg`, `endorsements: { type: Number, default: 0, min: 0 }`, `timestamps: true`; index `{ createdAt: -1, endorsements: -1 }` | [ ] |
| 2.10 | Endorse route | `PATCH /api/v2/reels/:id/endorse` uses `findByIdAndUpdate(id, { $inc: { endorsements: 1 } }, { new: true, runValidators: true })` | [ ] |
| 2.11 | Error handling | 404 when not found; invalid ObjectId → 400; async errors reach the Express 5 error handler | [ ] |
| 2.12 | No read-modify-write | No `findById → ++ → save()` pattern anywhere | [ ] |
| 2.13 | Concurrency test | N simultaneous PATCH requests increase count by exactly N (script + output saved) | [ ] |

## 5. WBS — Part 2: Real-Time Sync

### Exercise 2.1 — Leak-Free WebSocket & Firebase v10+

**Original requirements:** Fix legacy Slides 16–28 messaging frontend: `[messages]` dependency leak, hardcoded client key, Firebase v8 namespaced SDK.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 3.1 | Implement `useRealtimeRoom(roomId)` | Subscribe to `room-${roomId}`; incoming messages `dispatch({ type: 'APPEND_MESSAGE' })` | [ ] |
| 3.2 | Correct dependencies | Effect depends only on `roomId` (+ stable `dispatch`); never on `messages` | [ ] |
| 3.3 | Full teardown | `channel.unbind_all()`, `unsubscribe()`, `disconnect()` in cleanup | [ ] |
| 3.4 | Remove exposed key | Keys from `import.meta.env.VITE_PUSHER_KEY` / `VITE_PUSHER_CLUSTER`; old key rotated if it was ever committed | [ ] |
| 3.5 | Firebase v10+ modular SDK | `initializeApp`, `getAuth`, `GoogleAuthProvider`, `signInWithPopup`; no `firebase.auth()` namespace calls | [ ] |
| 3.6 | Verify socket count | Chrome DevTools Network → WS: exactly 1 active connection across 20+ messages and a room switch (screenshot) | [ ] |

### Exercise 2.2 — MongoDB Change Streams & Token-Verified API

**Original requirements:** Upgrade legacy Slides 30–32 server to Express 5 + Mongoose 8 streaming with normalized schema and server-side Firebase token validation.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 3.7 | `Message` schema | `roomId`, `senderUid`, `senderName`, `role`, `text`, `timestamps: true`; required fields validated | [ ] |
| 3.8 | Replica set available | MongoDB runs as replica set / Atlas (Change Streams require it); documented in README | [ ] |
| 3.9 | Change Stream → Pusher | `Message.watch([{ $match: { operationType: 'insert' } }])`; trigger `room-${roomId}` with `_id.toString()`, `text`, `senderName`, `createdAt` | [ ] |
| 3.10 | Stream resilience | `error` / `close` handled; stream restarts or server logs failure without crashing | [ ] |
| 3.11 | `verifyFirebaseToken` middleware | `Authorization: Bearer <idToken>` verified with `firebase-admin`; missing/invalid → 401 | [ ] |
| 3.12 | Protected write route | `POST` message route requires token; `senderUid` taken from verified token, not request body | [ ] |
| 3.13 | Verify end-to-end | Two browser tabs: message posted in one appears in the other via stream, no polling | [ ] |

## 6. WBS — Part 3: Agentic Web (WebMCP)

### Exercise 3.1 — Exposing React Tools via `navigator.modelContext`

**Original requirements:** Lab 4 optimized HTML/ARIA for humans; Lab 5 exposes structured tools to browser AI agents. Register a read-only `searchEvidenceClips` tool and tear it down on unmount.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 4.1 | Feature detection | `if (!('modelContext' in navigator)) return;` — app works normally without WebMCP | [ ] |
| 4.2 | Implement `useEvidenceMcp.js` | Registers `searchEvidenceClips` with description, JSON schema for `{ player: string }`, read-only hint | [ ] |
| 4.3 | Tool execution | Returns structured results from current state/API; validates `player` input | [ ] |
| 4.4 | Lifecycle | `unregisterTool('searchEvidenceClips')` on unmount; no duplicate registration in StrictMode | [ ] |
| 4.5 | Verify API shape | Field names (`parameters` vs `inputSchema`, `readOnlyHint` placement) checked against the WebMCP version used | [!] |

### Exercise 3.2 — Human-in-the-Loop Consent, `llms.txt` & React 9 Refactor

**Original requirements:** Any state-mutating tool must await user interaction before network requests; publish `/public/llms.txt`; replace `styled-components` and `phosphor-react` (legacy React 9 doc) with Tailwind CSS / CSS Modules and `lucide-react`. Defend against prompt injection.

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 4.6 | Implement `sendSupportMessage` tool | Inputs `{ roomId, message }` validated (type, length, allowed room) | [ ] |
| 4.7 | Consent gate | `requestUserInteraction` confirm shown **before** any network call; cancel throws and posts nothing | [ ] |
| 4.8 | Injection defense | Chat/stream content treated as data: never rendered as HTML, never auto-executed as tool input; consent prompt shows exact text to be posted | [ ] |
| 4.9 | Publish `public/llms.txt` | Project purpose, verified endpoints, rate limits and safety policy (mutations need consent) | [ ] |
| 4.10 | `robots.txt` (awareness tier) | Crawler permissions documented | [ ] |
| 4.11 | Replace legacy React 9 packages | `styled-components` → Tailwind/CSS Modules; `phosphor-react` → `lucide-react`; old packages removed | [ ] |
| 4.12 | Verify consent flow | Agent-initiated message halts until confirm; denied → no network request (Network panel evidence) | [ ] |

## 7. WBS — In-Class Sprints (integration)

| WBS ID | Sprint | Integrated deliverable | Acceptance criteria | Status |
|---|---|---|---|---|
| 5.1 | Sprint 1 (40–75m) | #JusticeForHimassTanVuu Evidence Dashboard Shell: `AppProvider` + `EvidenceGrid` in responsive UI | ≥ 2 atomic Git commits; Profiler proves `ThemeToggle` never renders on page change | [ ] |
| 5.2 | Sprint 2 (75–120m) | Handcam POV Reels + Atomic Petition Counter: `ReelCard` wired to `PATCH /api/v2/reels/:id/endorse` | Auto-pause during rapid scroll confirmed; simultaneous-click stress test shows exact count | [ ] |
| 5.3 | Sprint 3 (120–155m) | Real-Time Agentic Chat Workspace: `useRealtimeRoom` + Firebase Auth + Change Streams + `sendSupportMessage` | Exactly 1 WS across 10+ messages; `aria-live="polite"` on message list; agent message requires approval | [ ] |

## 8. WBS — Live Defense & AI Failure Audit (Block 5)

| WBS ID | Task / deliverable | Acceptance criteria | Status |
|---|---|---|---|
| 6.1 | Prepare architecture justification | Can explain Split Context hierarchy and zero-effect pagination in < 1 minute | [ ] |
| 6.2 | Rehearse Challenge A — Split Context isolation | Extract dispatch-only action; Profiler shows zero sibling re-renders | [ ] |
| 6.3 | Rehearse Challenge B — Zero-effect filter/pagination | Two `useEffect`s → one derived `useMemo`; stable `_id` keys; no key warnings | [ ] |
| 6.4 | Rehearse Challenge C — WebSocket stress | Fix dependency leak; `unbind_all()` in teardown; stable under 50 messages / 2s | [ ] |
| 6.5 | Rehearse Challenge D — WebMCP consent guard | Add `mutateReelTelemetry` with consent gate and `unregisterTool` on unmount | [ ] |
| 6.6 | Live fault injection readiness | Can diagnose an instructor-injected reducer/stream bug within 90 seconds | [ ] |
| 6.7 | Write `AI_FAILURE_AUDIT.md` | Every real broken AI snippet logged: prompt, broken code, root cause, verified fix/diff; no fabricated entries | [ ] |
| 6.8 | Check top-5 hallucination patterns | Reactive-loop WebSocket, Firebase v8 namespaces, Mongoose callbacks, dead UI packages, unguarded agent mutation — each searched for in code | [ ] |

## 9. Integration, quality gates and delivery WBS

**Lab 5 Verification Contract (Slide 3, mandatory):**
- Zero WebSocket leaks — exactly 1 active socket across 20+ chat messages.
- Zero redundant `useEffect` — pagination and derived UI computed during render.
- Zero committed API secrets — `.env` encapsulation, only `VITE_*` public client keys (**−20 pts** if leaked).
- Mandatory `requestUserInteraction()` — human consent on every mutating WebMCP tool.

| WBS ID | Task | Acceptance criteria | Status |
|---|---|---|---|
| 7.1 | Keep work isolated | All code inside `Lab5/Exercise/`; Lab 4 and Homework folders untouched | [ ] |
| 7.2 | Build and run verification | `client` and `server` install, build and start from README instructions | [ ] |
| 7.3 | Record actual results | Test output, DevTools screenshots and Profiler captures saved under `evidence/`; no invented numbers | [ ] |
| 7.4 | Security review | No secrets in history (`git log -p` grep), token guard on writes, input validation, XSS-safe rendering, consent gate | [ ] |
| 7.5 | Resource review | Observers, sockets, Change Streams and WebMCP tools all cleaned up | [ ] |
| 7.6 | Accessibility review | WCAG 2.2 AA basics: 44×44px targets, 4.5:1 contrast, `aria-live`, keyboard access, reduced motion | [ ] |
| 7.7 | Review documentation | README and `AI_FAILURE_AUDIT.md` reflect implemented behavior and limitations | [ ] |
| 7.8 | Review staged changes | No `.env`, IDE settings, `node_modules` or unrelated files committed | [ ] |
| 7.9 | Push and verify branch | Deliverables visible on the target GitHub branch (`lab-05-release` or as instructed) | [ ] |

## 10. Open questions / source inconsistencies

These differ between slides and need a decision (or instructor confirmation) before marking related items complete:

| # | Topic | Conflict | Proposed default |
|---|---|---|---|
| Q1 | WebSocket verification count | 20+ (Slide 3), 10 (Sprint 3), 15 (Defense), 50 in 2s (Challenge C) | Test the strictest (20+ messages and the 50/2s burst) |
| Q2 | Effect dependency array | `[roomId]` (Ex 2.1) vs `[roomId, dispatch]` (Code Contract, Challenge C) | `[roomId, dispatch]` — `dispatch` is stable, satisfies lint |
| Q3 | Consent API call site | `client.requestUserInteraction()` vs `navigator.modelContext.requestUserInteraction()` | Follow the WebMCP version actually used; record in README |
| Q4 | Tool schema field | `parameters` (Ex 3.1) vs `inputSchema` (Homework 2) | Follow the WebMCP version actually used |
| Q5 | Express 5 error handling | `try/catch + next(err)` (Ex 1.2) vs native rejection handling (Code Contract) | Rely on Express 5 native handling; keep a central error middleware |
| Q6 | Change Stream scope | Insert-only (Ex 2.2) vs insert + update with `updateLookup` (Code Contract) | Messages: insert-only; reels/evidence: insert + update |

## 11. Suggested repository layout

```text
Lab5/
├── Exercise/
│   ├── TASK_DECOMPOSITION.md      # This file
│   ├── project-rules.md
│   ├── AI_FAILURE_AUDIT.md
│   ├── README.md
│   ├── .env.example
│   ├── evidence/                  # Profiler/DevTools screenshots, test output
│   ├── client/
│   │   ├── public/
│   │   │   ├── llms.txt
│   │   │   └── robots.txt
│   │   └── src/
│   │       ├── context/AppProvider.jsx      # Ex 0.1
│   │       ├── reducers/appReducer.js       # Ex 0.1
│   │       ├── components/EvidenceGrid.jsx  # Ex 0.2
│   │       ├── components/ReelCard.jsx      # Ex 1.1
│   │       ├── hooks/useRealtimeRoom.js     # Ex 2.1
│   │       ├── hooks/useEvidenceMcp.js      # Ex 3.1
│   │       ├── agent/sendSupportMessage.js  # Ex 3.2
│   │       └── lib/firebase.js              # Ex 2.1
│   └── server/
│       ├── models/EvidenceReel.js           # Ex 1.2
│       ├── models/Message.js                # Ex 2.2
│       ├── routes/reels.js                  # Ex 1.2
│       ├── routes/messages.js               # Ex 2.2
│       ├── middleware/verifyFirebaseToken.js
│       └── changeStream.js                  # Ex 2.2
└── Homework/                      # Out of scope for this WBS
```

## 12. Instructions for the AI Agent

1. Read this WBS and the Lab 5 slides (Exercises, Sprints, Code Contracts) before coding.
2. Treat Lab 4 as read-only reference; copy what is needed into `Lab5/Exercise/`.
3. Work in block order: Bridge → Part 0 → Sprint 1 → Part 1 → Sprint 2 → Part 2 → Part 3 → Sprint 3, unless explicitly instructed otherwise.
4. Implement tasks incrementally; update checkboxes **only after implementation and verification**, and add a dated line to the matching implementation log.
5. Resolve or record a decision for each item in Section 10 before marking dependent tasks `[x]`.
6. Never hardcode keys; never use deprecated APIs listed in Section 2 (0.3–0.4) or the top-5 hallucination patterns.
7. Log every real AI-generated defect in `AI_FAILURE_AUDIT.md`; do not fabricate entries.
8. Make small, atomic Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`); inspect `git status` and staged diff before each commit.
9. Report test commands, actual results, unresolved issues and deviations from the rubric.

## 13. Implementation log

### Bridge & Part 0 log
- _No entries yet._

### Part 1 log
- _No entries yet._

### Part 2 log
- _No entries yet._

### Part 3 log
- _No entries yet._

### Sprints & Defense log
- _No entries yet._

---

**Progress summary:** Lab 5 Exercise work not started. All WBS items 0.1–7.9 pending. Six source inconsistencies (Section 10) awaiting decision. Lab 4 and Lab 5 Homework not modified.
