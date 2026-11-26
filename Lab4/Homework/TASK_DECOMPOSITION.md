# TASK_DECOMPOSITION.md — Lab 4 Homework

> **Course:** UIT-S3T — Lab 4: Multi-Route SPA Architecture, Context Form Engine & Full-Stack React 19 Systems
> **Scope of this file:** all **Homework** assignments of Lab 4 (3 assignments), including the WBS, WBS Dictionary, commit plan, test plan and Definition of Done.
> **Guiding principle:** *"Generate with AI. Verify with Engineering."*

---

## 0. Note on Homework Numbering

The slides number the homework inconsistently (slides 19 and 20 are both labelled "Homework 1", slide 21 says "Homework 2" while its footer says "Homework 03", and the code-contract slides say "Homework 3" and "Homework 4"). This file uses the following consistent IDs:

| ID in this file | Assignment | Spec slide | Code-contract slide |
|---|---|---|---|
| **HW1** | Production Multi-Route Photo & Evidence Gallery SPA | 19 | 30 (`PhotoGalleryLayout.jsx`) |
| **HW2** | Full-Stack Interactive Card-Swipe Deck — *"Hen Ho Nhung Khong Yeu"* Edition | 20 | 31 (FE `SwipeDeck.jsx`), 32 (BE Express + Mongoose 8) |
| **HW3** | Full-Stack Esports Fair-Play Appeal Tribunal — *Himass & TanVuu Case Study* | 21 | 33 (`FairPlayAppealPortal.jsx`, `useAppealSlaTimer.js`) |

> ⚠️ If the instructor uses different numbers, just rename the labels — the WBS content stays the same.

---

## 1. Working Conventions (apply to every task)

### 1.1 4-Stage Contract-First Loop (mandatory for every work package)

| Stage | What to do | Matching commit |
|---|---|---|
| **[1] Contract** | Write the interface/API spec (props, routes, request/response, schema) in `project-rules.md` or JSDoc | `docs: ...` |
| **[2] Fail Test** | Write an automated test for the contract that **currently fails** | `test: ...` |
| **[3] Implement** | Write the minimal code that makes the test pass | `feat: ...` |
| **[4] Refactor** | Clean up the code while keeping tests green | `refactor: ...` / `fix: ...` |

### 1.2 Atomic Git Commits
- Each commit has a single scope and follows **Conventional Commits** (`feat`, `fix`, `test`, `docs`, `refactor`, `chore`, `perf`; for accessibility use `feat(a11y)` / `fix(a11y)`).
- Never commit `.env`; commit only `.env.example`.

### 1.3 Mandatory Technical Standards (from the Deprecation Audit & Top 5 AI Hallucinations)

| ❌ Forbidden | ✅ Use instead |
|---|---|
| React Router v5: `<Switch>`, `<Redirect>`, `exact`, `component={}`, `activeClassName` | React Router v7: `<Routes>`, `<Route element={}>`, `<Outlet>`, `NavLink className={({isActive}) => ...}` |
| `Component.defaultProps` | Default parameters: `function C({ prop = val })` |
| Material-UI v4, `react-media`, `typeface-roboto` | Semantic / headless HTML, CSS Grid + `@media`, `@font-face` |
| `useEffect` for validation / chained effect waterfalls | Derived state computed synchronously during render (`useMemo` when needed) |
| `didCancel` boolean flags | `AbortController` + `signal.aborted` guard |
| Hardcoded MongoDB URI | `process.env.MONGODB_URI` + guard that throws when missing |
| Mongoose callbacks `.exec((err, doc) => ...)`, `useNewUrlParser` / `useUnifiedTopology` flags | Mongoose 8 `async/await`, `mongoose.connect(uri)` with no flags |
| Icon-only buttons without labels | `aria-label` on every icon-only button (WCAG 2.2 AA) |

### 1.4 Suggested Stack
- **FE:** React 19 + Vite, `react-router` v7, Vitest + React Testing Library + `@testing-library/user-event`, `eslint-plugin-jsx-a11y`, `axe-core` / `vitest-axe`.
- **BE (HW2, HW3):** Node 20+, Express, Mongoose 8, `cors`, `dotenv`, Supertest + Vitest/Jest, `mongodb-memory-server` for tests.

---

## 2. WBS — Work Breakdown Structure

### 2.1 WBS Tree (outline)

```
0. LAB 4 HOMEWORK
├── 0.1 Project Setup & Governance
│   ├── 0.1.1 Initialize repo / monorepo and folder structure
│   ├── 0.1.2 Configure Vite + React 19 + React Router v7
│   ├── 0.1.3 Configure ESLint (jsx-a11y), Prettier, Vitest + RTL
│   ├── 0.1.4 Express server skeleton + Mongoose 8 + .env.example
│   └── 0.1.5 Create project-rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md
│
├── 1. HW1 — Photo & Evidence Gallery SPA
│   ├── 1.1 Contract & Data
│   │   ├── 1.1.1 Define route map & query-param contract
│   │   └── 1.1.2 Create sample photo dataset (id, src, alt, category, width, height)
│   ├── 1.2 Routing & Layout
│   │   ├── 1.2.1 Root layout with <Outlet>, <NavLink>
│   │   ├── 1.2.2 PhotoGalleryLayout + responsive CSS Grid
│   │   └── 1.2.3 404 route / errorElement
│   ├── 1.3 Deep Linking (useSearchParams)
│   │   ├── 1.3.1 Filter by ?category=
│   │   ├── 1.3.2 Open modal via ?photoId=
│   │   └── 1.3.3 Preserve other params when updating
│   ├── 1.4 <dialog> Lightbox
│   │   ├── 1.4.1 showModal()/close() synced with the URL
│   │   ├── 1.4.2 Close via Esc / backdrop / close button → remove photoId from URL
│   │   ├── 1.4.3 Focus management (return focus to thumbnail)
│   │   └── 1.4.4 Previous/next photo navigation (optional)
│   ├── 1.5 Performance
│   │   ├── 1.5.1 React.lazy + <Suspense> for route/lightbox
│   │   ├── 1.5.2 Dimension-matched skeleton (CLS = 0)
│   │   └── 1.5.3 Responsive images: width/height, loading="lazy", srcset, WebP/AVIF
│   ├── 1.6 WCAG 2.2 AA Accessibility
│   └── 1.7 Testing & Lighthouse 100/100
│
├── 2. HW2 — Card-Swipe Deck "Hen Ho Nhung Khong Yeu"
│   ├── 2.1 Contract
│   │   ├── 2.1.1 Profile & Swipe schemas (Mongoose)
│   │   └── 2.1.2 REST contract GET /api/profiles, POST /api/swipe (+ DELETE for undo)
│   ├── 2.2 Backend (Express + Mongoose 8)
│   │   ├── 2.2.1 Env guard + mongoose.connect without deprecated flags
│   │   ├── 2.2.2 Profile, Swipe models
│   │   ├── 2.2.3 GET /api/profiles (.lean())
│   │   ├── 2.2.4 POST /api/swipe (validation + try/catch → 201/400)
│   │   ├── 2.2.5 Undo endpoint (DELETE /api/swipe/:id)
│   │   ├── 2.2.6 CORS + JSON middleware + error handler
│   │   └── 2.2.7 Seed script
│   ├── 2.3 Frontend State
│   │   ├── 2.3.1 Swipe queue (deck) + history stack (LIFO)
│   │   ├── 2.3.2 Undo restores exactly the last swiped card
│   │   └── 2.3.3 Asymmetric score = derived state (no useState/useEffect)
│   ├── 2.4 Input Handling
│   │   ├── 2.4.1 Keyboard: ArrowLeft / ArrowRight / ArrowUp / Backspace
│   │   ├── 2.4.2 Pointer Events: down/move/up + 50px threshold, pointer capture
│   │   └── 2.4.3 Alternative buttons with aria-label
│   ├── 2.5 Data Fetching & Persistence
│   │   ├── 2.5.1 useProfiles() with AbortController
│   │   └── 2.5.2 Persist swipe/undo (optimistic + rollback on error)
│   ├── 2.6 UI/UX & A11y
│   └── 2.7 FE + BE Testing
│
├── 3. HW3 — Esports Fair-Play Appeal Tribunal
│   ├── 3.1 Contract
│   │   ├── 3.1.1 Dossier data model (Himass, TanVuu)
│   │   ├── 3.1.2 Appeal schema + validation rules (shared client/server)
│   │   └── 3.1.3 REST contract /api/dossiers, /api/appeals
│   ├── 3.2 Multi-Route Dossier Navigation
│   │   ├── 3.2.1 Route /dossier/:playerID + master-detail layout
│   │   ├── 3.2.2 useParams + find() + 404 boundary
│   │   └── 3.2.3 Render dossier with <dl>/<dt>/<dd>
│   ├── 3.3 Disproportionality Derived Matrix
│   ├── 3.4 Appeal Form Engine (Context)
│   │   ├── 3.4.1 FormContext + useFormContext
│   │   ├── 3.4.2 Synchronous validateForm(), including cross-field rules
│   │   ├── 3.4.3 InputField (useId, aria-invalid, aria-describedby)
│   │   └── 3.4.4 Submit + ShowData inspector
│   ├── 3.5 Zero-Drift useAppealSlaTimer()
│   │   ├── 3.5.1 Compute remaining time from an absolute deadline
│   │   ├── 3.5.2 visibilitychange resync
│   │   └── 3.5.3 On expiry → lock the form
│   ├── 3.6 Backend (Express + Mongoose 8)
│   ├── 3.7 FE + BE Testing
│   └── 3.8 AI_FAILURE_AUDIT.md (post-mortem)
│
└── 4. Integration, QA & Submission
    ├── 4.1 Run all tests + clean lint, 0 console warnings
    ├── 4.2 DevTools: Slow 3G, verify requests are cancelled
    ├── 4.3 Lighthouse + axe reports (saved in /docs/evidence)
    ├── 4.4 Finalize AI_FAILURE_AUDIT.md
    ├── 4.5 README with run instructions
    └── 4.6 Prepare for Live Defense (4 challenges)
```

### 2.2 WBS Diagram (Mermaid)

```mermaid
flowchart TD
    ROOT["0. Lab 4 Homework"]
    ROOT --> S["0.1 Setup & Governance"]
    ROOT --> H1["1. HW1 Photo Gallery SPA"]
    ROOT --> H2["2. HW2 Card-Swipe Deck"]
    ROOT --> H3["3. HW3 Appeal Tribunal"]
    ROOT --> Q["4. Integration, QA & Submission"]

    H1 --> H1a["1.1 Contract & Data"]
    H1 --> H1b["1.2 Routing & Layout"]
    H1 --> H1c["1.3 Deep Linking"]
    H1 --> H1d["1.4 Lightbox dialog"]
    H1 --> H1e["1.5 Performance"]
    H1 --> H1f["1.6 WCAG 2.2 AA"]
    H1 --> H1g["1.7 Test & Lighthouse"]

    H2 --> H2a["2.1 Contract"]
    H2 --> H2b["2.2 Backend Mongoose 8"]
    H2 --> H2c["2.3 State: Queue + LIFO + Score"]
    H2 --> H2d["2.4 Keyboard / Pointer"]
    H2 --> H2e["2.5 Fetch & Persist"]
    H2 --> H2f["2.6 UI & A11y"]
    H2 --> H2g["2.7 Test"]

    H3 --> H3a["3.1 Contract"]
    H3 --> H3b["3.2 Dossier Routing"]
    H3 --> H3c["3.3 Derived Matrix"]
    H3 --> H3d["3.4 Form Engine"]
    H3 --> H3e["3.5 SLA Timer"]
    H3 --> H3f["3.6 Backend"]
    H3 --> H3g["3.7 Test"]
    H3 --> H3h["3.8 AI Failure Audit"]
```

### 2.3 Estimates & Dependencies

| WBS | Work package | Estimate | Depends on |
|---|---|---|---|
| 0.1 | Setup & Governance | 2h | — |
| 1 | HW1 Photo Gallery | 8h | 0.1 |
| 2 | HW2 Swipe Deck | 10h | 0.1 |
| 3 | HW3 Appeal Tribunal | 12h | 0.1 (reuses the Form Engine from in-class Sprint 2) |
| 4 | Integration, QA & Submission | 4h | 1, 2, 3 |
| | **Total** | **~36h** | |

**Suggested order:** 0.1 → HW1 → HW2 → HW3 → 4. HW1 is frontend-only, so do it first to lock in Router v7; HW2 lays the Mongoose 8 backend foundation; HW3 combines everything (routing + form + hook + backend).

---

## 3. WBS Dictionary — Work Package Details

### 0.1 Project Setup & Governance

| ID | Task | Output | Acceptance Criteria |
|---|---|---|---|
| 0.1.1 | Initialize repo & structure | Folder tree in section 6 | `git log` contains an `init:` commit |
| 0.1.2 | Vite + React 19 + `react-router` v7 | `package.json` | `npm run dev` runs with no warnings |
| 0.1.3 | ESLint jsx-a11y, Prettier, Vitest + RTL | Config files | `npm test` runs (0 tests) |
| 0.1.4 | Express skeleton + Mongoose 8 + `.env.example` | `server/` | Server throws a clear error if `MONGODB_URI` is missing |
| 0.1.5 | Governance docs | `project-rules.md`, `TASK_DECOMPOSITION.md`, `AI_FAILURE_AUDIT.md` | Present in repo root |

**Commits:** `init: scaffold lab 4 homework`, `chore: configure eslint, vitest and rtl`, `chore: add express + mongoose 8 skeleton and .env.example`, `docs: add project rules and task decomposition`

---

### HW1 — Production Multi-Route Photo & Evidence Gallery SPA

**Core requirements (slides 19, 30):**
1. Deep linking with `useSearchParams()` for category filters **and** modal photo views.
2. Lightbox using the native HTML `<dialog>` element.
3. Full WCAG 2.2 AA compliance and a 100/100 Lighthouse Performance score.

#### 1.1 Contract & Data

| ID | Task | Details | AC |
|---|---|---|---|
| 1.1.1 | Route & query contract | `/gallery` (list), `?category=<slug>` (filter), `?photoId=<id>` (open lightbox); `*` → 404 | Documented in `project-rules.md` |
| 1.1.2 | Dataset | `photos.js`: `{ id, src, alt, category, width, height, caption }`, ≥ 12 photos, ≥ 3 categories | Every photo has descriptive `alt` text and width/height |

#### 1.2 Routing & Layout

| ID | Task | AC |
|---|---|---|
| 1.2.1 | `RootLayout` with a `<nav>` using `NavLink className={({isActive}) => ...}` and `<Outlet />` | No `<Switch>`, `exact`, or `activeClassName` |
| 1.2.2 | `PhotoGalleryLayout` with CSS Grid `repeat(auto-fill, minmax(…, 1fr))` + `@media` | Responsive from 320px to 1920px, no horizontal overflow |
| 1.2.3 | `*` route and `errorElement` | Unknown URLs show a 404 page with `role="alert"` |

#### 1.3 Deep Linking

| ID | Task | AC |
|---|---|---|
| 1.3.1 | Filter: read `searchParams.get('category')`; the filtered list is **derived** (no separate state) | Reload keeps the filter; copying the URL into a new tab shows the same results |
| 1.3.2 | Modal: `selectedPhotoId = searchParams.get('photoId')` | Opening `?photoId=p3` directly opens the lightbox on the correct photo |
| 1.3.3 | Update params with an updater function, **preserving other params** | Opening a photo while filtered keeps `category`; closing only removes `photoId` |
| 1.3.4 | Invalid `photoId` | Dialog does not open, or a message is shown; no crash |

> ⚠️ The slide 30 contract uses `onClose={() => setSearchParams({})}` — this **also wipes `category`**. Fix:
> ```js
> setSearchParams(prev => { const p = new URLSearchParams(prev); p.delete('photoId'); return p; });
> ```
> Log this in `AI_FAILURE_AUDIT.md` if the AI generates it exactly as on the slide.

#### 1.4 `<dialog>` Lightbox

| ID | Task | AC |
|---|---|---|
| 1.4.1 | `useRef` + `useEffect([selectedPhotoId])` calling `showModal()`/`close()` (this syncs with a system outside React — a legitimate use of an effect) | Check `dialog.open` before calling to avoid `InvalidStateError` |
| 1.4.2 | Close via Esc, close button (`aria-label="Close"`), backdrop click | All three remove `photoId` from the URL via the `close` event |
| 1.4.3 | Focus: on open, focus the close button; on close, return focus to the clicked thumbnail | Verified with Tab/Shift+Tab; focus never escapes behind the modal |
| 1.4.4 | (Optional) Prev/Next with ←/→ | Updates `photoId` in the URL with `replace: true` to avoid flooding history |
| 1.4.5 | Browser Back button | Pressing Back while the modal is open closes it |

#### 1.5 Performance (target: Lighthouse 100)

| ID | Task | AC |
|---|---|---|
| 1.5.1 | `React.lazy(() => import('./Lightbox'))` + `<Suspense fallback={<Skeleton/>}>` | Separate chunk in the build output |
| 1.5.2 | Dimension-matched skeleton with `aria-busy="true"`, `aria-live="polite"` | CLS = 0 |
| 1.5.3 | Images: `width`/`height`, `loading="lazy"` (except the LCP image), `decoding="async"`, `srcset/sizes`, WebP/AVIF | LCP < 2.5s, TBT ≈ 0 |
| 1.5.4 | Fonts via `@font-face` + `font-display: swap`, preload the main font | No `typeface-roboto` |
| 1.5.5 | Measure on `npm run build && npm run preview` (never on the dev server) | Lighthouse screenshot saved at `docs/evidence/hw1-lighthouse.png` |

#### 1.6 WCAG 2.2 AA Accessibility

- Landmarks: `<header>`, `<nav aria-label>`, `<main>`; one `<h1>` per page.
- Thumbnails are `<button>` or `<a>` (no `div onClick`) with an accessible name.
- Category filter: button group with `aria-pressed`, or NavLinks with `aria-current`.
- Contrast ≥ 4.5:1; visible focus ring (WCAG 2.4.11 *Focus Not Obscured*); targets ≥ 24×24px (2.5.8).
- `prefers-reduced-motion` disables animations.
- **AC:** Lighthouse Accessibility 100, axe 0 violations.

#### 1.7 Testing

| Test | Type |
|---|---|
| Rendering `/gallery?category=evidence` shows only photos in that category | RTL |
| Clicking a thumbnail → URL has `photoId`, dialog is `open` | RTL (mock `showModal` in jsdom) |
| Closing the dialog → `photoId` removed, `category` kept | RTL |
| Non-existent `photoId` in URL → no crash | RTL |
| Unknown route → 404 | RTL |
| axe reports no violations | vitest-axe |

**HW1 commit plan:**
```
docs(hw1): define gallery route and search-param contract
test(hw1): add failing tests for category filter deep link
feat(hw1): add gallery layout with router v7 outlet and css grid
feat(hw1): sync category filter with useSearchParams
test(hw1): add failing tests for photo lightbox deep link
feat(hw1): native dialog lightbox driven by photoId param
fix(hw1): preserve other search params when closing lightbox
perf(hw1): lazy-load lightbox with dimension-matched skeleton
feat(hw1): wcag 2.2 aa focus management and labels
docs(hw1): add lighthouse and axe evidence
```

**HW1 Definition of Done:** all tests green · Lighthouse 100 Performance & 100 Accessibility (production build) · 0 console warnings · deep links work after reload.

---

### HW2 — Full-Stack Interactive Card-Swipe Deck *"Hen Ho Nhung Khong Yeu"*

**Core requirements (slides 20, 31, 32):**
1. Dual Keyboard/Pointer event listener for swipe-queue operations.
2. LIFO Undo Stack restoring swiped cards in sequence.
3. Asymmetric score calculated purely as derived state.
4. Persistence layer: Express + Mongoose 8 async/await.

#### 2.1 Contract

| ID | Task | Details |
|---|---|---|
| 2.1.1 | Mongoose schemas | `Profile { name, age, bio, photoUrl, tags[] }`; `Swipe { profileId: ObjectId ref Profile, direction: enum['left','right','up'], createdAt }` |
| 2.1.2 | REST contract | `GET /api/profiles` → `200 Profile[]` · `POST /api/swipe` body `{ profileId, direction }` → `201 Swipe` / `400 { error }` · `DELETE /api/swipe/:id` → `204` / `404` |
| 2.1.3 | Asymmetric scoring table | e.g. `right (LIKE) = +10`, `left (NOPE) = −5`, `up (SUPER) = +25` — documented in `project-rules.md` |

#### 2.2 Backend

| ID | Task | AC |
|---|---|---|
| 2.2.1 | `if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI missing')`; `await mongoose.connect(uri)` with no flags | `grep` finds no `useNewUrlParser`, `useUnifiedTopology`, or hardcoded URI |
| 2.2.2 | Models with validators (`required`, `enum`) | Mongoose rejects invalid data on its own |
| 2.2.3 | `GET /api/profiles` uses `await Profile.find().lean()` | Returns plain JSON |
| 2.2.4 | `POST /api/swipe` with `try/catch`; validate `profileId` is a valid, existing ObjectId and `direction` is in the enum | 201 when valid; 400 when missing/invalid; server never crashes |
| 2.2.5 | `DELETE /api/swipe/:id` for undo | 204 / 404 |
| 2.2.6 | `cors({ origin: process.env.CLIENT_ORIGIN })`, `express.json()`, 4-argument error middleware | No unhandled promise rejections |
| 2.2.7 | `npm run seed` creates ≥ 10 profiles | Idempotent (clear then reseed) |

> ⚠️ Do not use Mongoose 5-style callbacks (`.exec((err, doc) => …)`) — they were removed in Mongoose 8.

#### 2.3 Frontend State

| ID | Task | AC |
|---|---|---|
| 2.3.1 | Minimal state: `profiles` (from API) + `history` (array of `{ profileId, direction, swipeId }`) | No separate state for `score`, `currentIndex`, or `remaining` |
| 2.3.2 | Derived: `remaining = profiles.filter(p => !swipedIds.has(p.id))`, `current = remaining[0]` | Computed during render |
| 2.3.3 | `swipe(dir)`: push onto `history` | No-op when the deck is empty |
| 2.3.4 | `undoLastSwipe()`: pop the last entry (LIFO) → the card **reappears on top of the deck** | Three consecutive undos restore cards in exact reverse order |
| 2.3.5 | `score = history.reduce(...)` using the table in 2.1.3 | No `useEffect` updating the score |

> ⚠️ The slide 31 contract only does `slice(0, -1)` on history but doesn't explain how the card returns to the deck. With the "deck = profiles − swipedIds" design above, the card comes back automatically when popped from history — which is exactly why the deck should not be stored as separate state.

#### 2.4 Input Handling

| ID | Task | AC |
|---|---|---|
| 2.4.1 | Keyboard: `ArrowLeft`→left, `ArrowRight`→right, `ArrowUp`→up, `Backspace`→undo; `e.preventDefault()` for arrow keys/Backspace | Container has `tabIndex={0}` and an `aria-label`/key hint; keys are ignored while focus is in an input |
| 2.4.2 | Pointer Events: `pointerdown` stores coordinates + `setPointerCapture`; `pointermove` updates the transform (card drag); `pointerup` checks threshold `|dx| > 50` or `dy < −50` | **Guard `startPos === null`** (bug in slide 31 — `startPos.x` throws if `pointerup` fires without `pointerdown`); `pointercancel` resets |
| 2.4.3 | CSS `touch-action: pan-y` on the card | Horizontal swipes on mobile don't scroll the page |
| 2.4.4 | Alternative ✕ / ★ / ♥ / ↶ buttons with `aria-label` | WCAG 2.5.7 *Dragging Movements*: every drag action has a single-click alternative |

#### 2.5 Data Fetching & Persistence

| ID | Task | AC |
|---|---|---|
| 2.5.1 | `useProfiles()`: `AbortController`, `signal.aborted` guard in `try/catch/finally`, returns `{ data, loading, error }` | Unmounting mid-request produces no warnings; StrictMode double-mount doesn't send duplicate requests |
| 2.5.2 | Swipe: optimistic push → `POST /api/swipe` → store returned `swipeId`; on error → rollback + notify | With the server down, the UI rolls back without crashing |
| 2.5.3 | Undo: pop → `DELETE /api/swipe/:swipeId` | DB matches the UI after any swipe/undo sequence |

#### 2.6 UI/UX & A11y
- Card shows photo (`alt`), name, age, bio; tilt effect based on `dx`.
- `aria-live="polite"` region announcing "Liked X", "Undone", and the current score.
- Empty-deck state: "No more profiles — Hen Ho Nhung Khong Yeu 💔", with undo still available.
- `prefers-reduced-motion`.

#### 2.7 Testing

| Test | Type |
|---|---|
| `computeScore(history)` with combinations of left/right/up | Unit (pure function) |
| Swipe 3 times → undo 3 times → deck back to initial state, score = 0 | RTL |
| ArrowRight/ArrowLeft/ArrowUp/Backspace trigger the correct actions | RTL + user-event |
| Pointer down→up with dx = 80 → right; dx = 20 → no change | RTL (`fireEvent.pointerDown/Up`) |
| `pointerup` without `pointerdown` → no throw | RTL |
| `GET /api/profiles` 200; `POST /api/swipe` 201 / 400 (missing field, bad enum, bad id); `DELETE` 204/404 | Supertest + mongodb-memory-server |
| Server startup without `MONGODB_URI` → throws | Unit |

**HW2 commit plan:**
```
docs(hw2): define profile/swipe schema and rest contract
test(hw2): add failing supertest specs for profiles and swipe api
feat(hw2): mongoose 8 models and env-guarded connection
feat(hw2): async/await GET /api/profiles and POST /api/swipe
feat(hw2): DELETE /api/swipe/:id for undo persistence
test(hw2): add failing tests for lifo undo and asymmetric score
feat(hw2): swipe deck state with lifo undo and derived score
feat(hw2): keyboard and pointer swipe listeners
fix(hw2): guard pointerup without pointerdown
feat(hw2): optimistic persistence with rollback
feat(hw2): accessible fallback buttons and live region
```

**HW2 Definition of Done:** FE + BE tests green · score is not state · LIFO undo is correct · no secrets in the repo · no deprecated Mongoose flags/callbacks · fully usable with the keyboard alone.

---

### HW3 — Full-Stack Esports Fair-Play Appeal Tribunal *(Himass & TanVuu)*

**Core requirements (slides 21, 33):**
1. Dynamic dossier navigation via `/dossier/:playerID`.
2. Context-driven Appeal Form Engine with real-time field validation.
3. `useAppealSlaTimer()` zero-drift countdown hook synchronized against the system clock.
4. Submit a complete `AI_FAILURE_AUDIT.md` architecture analysis.

#### 3.1 Contract

| ID | Task | Details |
|---|---|---|
| 3.1.1 | Dossier model | `{ playerID: 'himass' \| 'tanvuu', displayName, team, violations: [{ type, severity (1–5), evidenceUrl }], sanction: { type, durationDays, issuedAt }, appealDeadline (ISO) }` |
| 3.1.2 | Appeal schema + rules | `{ playerID, contactEmail, reason (≥ 50 chars), evidenceUrl (valid URL), requestedOutcome (enum), agreeTerms (true) }`; cross-field: if `requestedOutcome = 'reduce'` then `proposedDurationDays < sanction.durationDays` is required |
| 3.1.3 | Shared rules | `shared/appealRules.js` used by both client & server → **validation parity** |
| 3.1.4 | REST contract | `GET /api/dossiers` · `GET /api/dossiers/:playerID` (404 if not found) · `POST /api/appeals` (201 / 400 / 409 if past the SLA deadline) · `GET /api/time` returns `{ now }` for clock sync |

#### 3.2 Multi-Route Dossier Navigation

| ID | Task | AC |
|---|---|---|
| 3.2.1 | Nested routes: `/dossier` (layout + sidebar NavLinks) → `:playerID` (detail) → `:playerID/appeal` (form) | Use **one** dynamic route — **do not** hardcode `/dossier/himass`, `/dossier/tanvuu` as on slide 33 |
| 3.2.2 | `useParams()` + fetch/find → 404 boundary with `role="alert"` | `/dossier/unknown` shows 404 |
| 3.2.3 | Detail rendered with `<dl>/<dt>/<dd>` | Semantic markup, no div tables |
| 3.2.4 | Fetch dossier through a hook with `AbortController` | Rapidly switching Himass ↔ TanVuu on Slow 3G: old requests show *(canceled)*, no stale data displayed |

#### 3.3 Disproportionality Derived Matrix

> The slides don't define a formula. **Assumption (documented in `project-rules.md`):** the matrix compares violation severity against sanction severity across players.

| ID | Task | AC |
|---|---|---|
| 3.3.1 | Pure function `computeMatrix(dossiers)` → per row: `totalSeverity`, `sanctionDays`, `ratio = sanctionDays / totalSeverity`, `deviation` from the median | Unit-tested with fixed data |
| 3.3.2 | Computed during render (`useMemo` if expensive), **not** `useEffect` + `setState` | No duplicated state |
| 3.3.3 | Rendered as a `<table>` with `<caption>` and `<th scope>`; "disproportionate" rows flagged with text + color (not color alone) | axe 0 violations |

#### 3.4 Appeal Form Engine (Context)

| ID | Task | AC |
|---|---|---|
| 3.4.1 | `FormContext` + `FormProvider` + `useFormContext()` (throws when used outside the Provider) | — |
| 3.4.2 | `errors = validateForm(values, rules)`, `isValid = Object.keys(errors).length === 0` — computed **synchronously during render** | **0 `useEffect`** in the form tree (verified via grep / custom ESLint rule) |
| 3.4.3 | Per-field `touched`: show errors only after blur or after the first submit | No errors shown when the form first opens |
| 3.4.4 | `InputField`: `useId()`, `<label htmlFor>`, `aria-invalid`, `aria-describedby` → `<span id role="alert">` | Screen readers announce errors |
| 3.4.5 | Support textarea, select, checkbox | — |
| 3.4.6 | Submit: block if `!isValid` → focus the first invalid field; if valid → `POST /api/appeals`; show `<ShowData />` as a `<dl>` | Server 400 errors are mapped back to fields |

#### 3.5 `useAppealSlaTimer()` — Zero-Drift

| ID | Task | AC |
|---|---|---|
| 3.5.1 | Input: `deadline` (ISO). Fetch `serverOffset = serverNow − Date.now()` once from `GET /api/time` | — |
| 3.5.2 | `remaining = deadline − (Date.now() + serverOffset)`; **never** decrement `count − 1` per tick | No accumulated error |
| 3.5.3 | Tick with `setTimeout` aligned to the next second boundary (or a 1s `setInterval` that always recomputes from the clock) | Drift < 1s after 10 minutes |
| 3.5.4 | On `visibilitychange` → when `visible`, recompute immediately (and resync the offset) | Hide the tab for 2 minutes, return: display is correct instantly |
| 3.5.5 | Cleanup: clear timer + remove listener on unmount / deadline change | No leaks under StrictMode |
| 3.5.6 | Returns `{ remainingMs, days, hours, minutes, seconds, isExpired }`; on expiry → lock form, show notice | Server also enforces the deadline → 409 |
| 3.5.7 | A11y: timer uses `role="timer"`; **no** per-second `aria-live` (too noisy) — announce milestones only (1h, 10 min, expired) | — |

#### 3.6 Backend

| ID | Task | AC |
|---|---|---|
| 3.6.1 | `Dossier`, `Appeal` models (Mongoose 8) + seed Himass & TanVuu | — |
| 3.6.2 | Endpoints per 3.1.4, `async/await` + try/catch / error middleware | No unhandled rejections |
| 3.6.3 | `POST /api/appeals` reuses `shared/appealRules.js` | Same input → same errors on client and server |
| 3.6.4 | CORS whitelist, `express.json({ limit: '10kb' })`, env guard | — |

#### 3.7 Testing

| Test | Type |
|---|---|
| `validateForm` for every rule + cross-field | Unit |
| `computeMatrix` with fixed data | Unit |
| `useAppealSlaTimer` with `vi.useFakeTimers()` + `vi.setSystemTime()`; simulate a time jump while the tab is hidden | renderHook |
| `/dossier/himass` and `/dossier/tanvuu` render correctly; `/dossier/x` → 404 | RTL + MemoryRouter |
| Invalid input → error shown with `aria-invalid="true"`; fixing it → error disappears in the same render | RTL |
| `POST /api/appeals` 201 / 400 / 409 | Supertest |

#### 3.8 AI_FAILURE_AUDIT.md (worth 15% of the Lab grade)

Log each entry using this template:

```md
### AF-03 — useEffect validation loop
- **Context/Prompt:** ...
- **AI-generated code:** (short excerpt)
- **Symptom:** Maximum update depth exceeded / 5 renders per keystroke
- **Category:** Hallucinated API | Deprecated API | Effect loop | Security | A11y
- **How it was caught (Engineering Verification):** test X failed / React DevTools Profiler / grep
- **Fix:** moved to derived state ...
- **Lesson / rule added to project-rules.md:** ...
```

Minimum checklist (Top 5 from slide 29): Router v5 `<Switch>` · `useEffect` validation loops · hardcoded DB secrets · removed Mongoose callbacks · icon buttons missing `aria-label`. Add any failures found during the homework itself (e.g. `setSearchParams({})` wiping all params, null `startPos`, a `count − 1` countdown that drifts).

**HW3 commit plan:**
```
docs(hw3): define dossier/appeal contract and shared validation rules
test(hw3): add failing tests for dossier routing and 404 boundary
feat(hw3): dynamic /dossier/:playerID routes with abortable fetch
test(hw3): add failing tests for disproportionality matrix
feat(hw3): derived disproportionality matrix table
test(hw3): add failing tests for appeal form validation
feat(hw3): context-driven appeal form engine without useEffect
feat(hw3): accessible input fields and ShowData inspector
test(hw3): add failing tests for zero-drift sla timer
feat(hw3): useAppealSlaTimer with absolute clock and visibilitychange resync
feat(hw3): express + mongoose 8 dossier and appeal endpoints
docs(hw3): add AI_FAILURE_AUDIT post-mortem
```

**HW3 Definition of Done:** dynamic routes work · form has 0 `useEffect` · client validation = server validation · timer doesn't drift after the tab is hidden · Slow 3G evidence shows requests being cancelled · `AI_FAILURE_AUDIT.md` complete.

---

### 4. Integration, QA & Submission

| ID | Task | AC |
|---|---|---|
| 4.1 | `npm run lint && npm test` in every package | 0 errors, 0 warnings; clean browser console |
| 4.2 | DevTools Network → Slow 3G, switch routes/channels rapidly | Screenshot of *(canceled)* requests saved in `docs/evidence/` |
| 4.3 | Lighthouse (HW1 must hit 100/100) + axe for all 3 assignments | HTML/PNG reports saved |
| 4.4 | Finalize `AI_FAILURE_AUDIT.md` | ≥ 5 entries with evidence |
| 4.5 | `README.md`: prerequisites, `cp .env.example .env`, `npm run seed`, `npm run dev` | Someone else can clone and run it |
| 4.6 | Prepare for the Live Defense (3 minutes) | See section 5 |

---

## 4. Requirement Traceability Matrix

| Requirement from slides | WBS | Test / Evidence |
|---|---|---|
| HW1: Deep linking with `useSearchParams` (filter + modal) | 1.3 | RTL deep-link tests |
| HW1: Native `<dialog>` lightbox | 1.4 | RTL + manual keyboard check |
| HW1: WCAG 2.2 AA + Lighthouse 100 | 1.5, 1.6 | Lighthouse report, axe |
| HW2: Dual Keyboard/Pointer listener | 2.4 | RTL keyboard/pointer tests |
| HW2: LIFO Undo Stack | 2.3.4, 2.5.3 | RTL undo test |
| HW2: Asymmetric score as derived state | 2.3.5 | Unit `computeScore` |
| HW2: Express + Mongoose 8 async/await | 2.2 | Supertest |
| HW3: `/dossier/:playerID` | 3.2 | RTL routing tests |
| HW3: Context form with real-time validation | 3.4 | RTL form tests |
| HW3: Zero-drift `useAppealSlaTimer` | 3.5 | renderHook + fake timers |
| HW3: `AI_FAILURE_AUDIT.md` | 3.8, 4.4 | File in repo |
| General: Contract-first, atomic commits | 1.1, all commit plans | `git log --oneline` |
| General: No secrets, `.env.example` | 0.1.4, 2.2.1 | `git grep mongodb+srv` returns nothing |

---

## 5. Live Defense Preparation (Block 5)

| Challenge | Applies to | Approach |
|---|---|---|
| URL Search Params Sync | HW1 (filter/pagination), HW3 (dossier filter) | Move local state into `useSearchParams`, derive from the URL |
| Cross-Field Validation | HW3 (`requestedOutcome` ↔ `proposedDurationDays`) | Rules take `(value, allValues)` in `validateForm`, still no `useEffect` |
| Auto-Retry Backoff | HW2 `useProfiles`, HW3 dossier fetch | Retry loop with `delay = base * 2^n` + jitter; an awaitable sleep that listens to `signal`; stop immediately when aborted |
| Protected Route Guard | HW3 (only signed-in players can submit appeals) | `<RequireAuth>` component → `<Navigate to="/login" state={{ from: location }} replace />` |

Have answers ready for why you chose **local state** (card drag position), **URL state** (filter, photoId), **context** (form), and **persistent state** (swipes, appeals in MongoDB).

---

## 6. Suggested Repository Structure

```
repository-root/
├── project-rules.md
├── TASK_DECOMPOSITION.md
├── AI_FAILURE_AUDIT.md
├── .env.example            # MONGODB_URI=, CLIENT_ORIGIN=http://localhost:5173, PORT=3001
├── README.md
├── docs/evidence/          # Lighthouse, axe, Slow 3G screenshots, error logs
├── shared/
│   └── appealRules.js
├── hw1-photo-gallery/
│   └── src/ (routes/, components/, data/photos.js, __tests__/)
├── hw2-swipe-deck/
│   ├── client/src/ (SwipeDeck.jsx, useSwipeDeck.js, useProfiles.js, score.js, __tests__/)
│   └── server/ (server.js, models/, routes/, seed.js, __tests__/)
└── hw3-appeal-tribunal/
    ├── client/src/ (routes/, form/, hooks/useAppealSlaTimer.js, matrix.js, __tests__/)
    └── server/ (server.js, models/, routes/, seed.js, __tests__/)
```

---

## 7. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Lighthouse below 100 due to heavy images | HW1 loses points | Optimize images up front (WebP/AVIF, real dimensions), measure on a production build in incognito mode |
| jsdom has no `showModal` on `<dialog>` | Tests fail | Mock `HTMLDialogElement.prototype.showModal/close` in `setupTests` |
| Pointer events are hard to test | Low HW2 coverage | Extract direction logic into a pure `resolveSwipe(dx, dy)` function for unit tests |
| Flaky timer tests | Unreliable CI | Use `vi.useFakeTimers()` + `vi.setSystemTime()`, never real time |
| AI generates React Router v5 / Mongoose 5 code | Build errors, audit penalties | ESLint `no-restricted-imports`, grep before every commit, log in the audit |
| Leaked MongoDB URI | Security | `.env` in `.gitignore`; use `mongodb-memory-server` for tests |

---

## 8. Progress Tracker (update as you go)

| WBS | Status | Commit / Notes |
|---|---|---|
| 0.1 Setup | ☑ | `init(hw)`, `docs(hw)` — 5 packages, `.env.example` per server |
| 1 HW1 Photo Gallery | ☑ | 21 tests · Lighthouse 100/100/100/100 · CLS 0 |
| 2 HW2 Swipe Deck | ☑ | client 35 + server 16 tests · Lighthouse 100 · rollback verified |
| 3 HW3 Appeal Tribunal | ☑ | client 62 + server 12 tests · Lighthouse 100 · Slow 3G: 4 canceled / 1 × 200 |
| 4 QA & Submission | ☑ | `docs/evidence/`, `AI_FAILURE_AUDIT.md` (8 entries), `24520511_NguyenVuHieu.pdf` |
