# UIT S3T — Lab 4 Homework: AI Governance Rules & Contracts

> **Lab:** Lab 4 — Multi-Route SPA, Context Form Engine & Full-Stack React 19 Systems
> **Scope:** HW1 (Photo & Evidence Gallery) · HW2 (Card-Swipe Deck) · HW3 (Fair-Play Appeal Tribunal)
> **Companion files:** `TASK_DECOMPOSITION.md` (WBS) · `AI_FAILURE_AUDIT.md` (verified AI defects) · `README.md` (run instructions)

The general rules of the course (`../../project-rules.md`) and of the Lab 4 exercise (`../Exercise/project-rules.md`) still apply. This file adds the **contracts** each homework is built and tested against.

## A. Stack

| Layer | Allowed | Banned |
|---|---|---|
| Client | React 19 · Vite 8 · React Router **v7** (`react-router`) | `react-router-dom@5`, `<Switch>`, `<Redirect>`, `exact`, `activeClassName`, `defaultProps`, Material-UI v4, `react-media`, `typeface-roboto` |
| Server | Node 24 · Express 5 · `cors` · **Mongoose 8** (`async/await`) | Hardcoded `MONGODB_URI`, `useNewUrlParser` / `useUnifiedTopology`, `.exec((err, doc) => …)` callbacks |
| Tests | Vitest 5 · React Testing Library · user-event · jsdom · axe-core · Supertest · mongodb-memory-server | Tests that hit a real database or real time |
| Lint | Oxlint (`react`, `jsx-a11y`, `oxc`) | Disabling rules to hide warnings |

## B. Ports & environment

| App | Client | API | `.env` keys |
|---|---|---|---|
| HW1 | `http://localhost:5173` | — | — |
| HW2 | `http://localhost:5174` | `http://localhost:3001` | `PORT`, `CLIENT_ORIGIN`, `MONGODB_URI` |
| HW3 | `http://localhost:5175` | `http://localhost:3002` | `PORT`, `CLIENT_ORIGIN`, `MONGODB_URI` |

`connectDb()` throws `Error('MONGODB_URI missing')` when the variable is not set. Only `.env.example` is committed.

## C. HW1 contract — Photo & Evidence Gallery

| Item | Contract |
|---|---|
| Routes | `/` → redirect to `/gallery` · `/gallery` · `/about` · `*` → 404 page with `role="alert"` |
| Query params | `?category=<evidence\|landscape\|architecture>` filters the grid · `?photoId=<id>` opens the lightbox |
| Param updates | Always through an updater `prev => new URLSearchParams(prev)` so other params are **preserved**. Never `setSearchParams({})` |
| Photo | `{ id: 'p1'…'p12', src, srcSet, alt, caption, category, width, height }` — every photo has a descriptive `alt` and real `width`/`height` |
| Lightbox | Native `<dialog>` opened with `showModal()` (guarded by `dialog.open`). Esc, close button (`aria-label="Close"`) and backdrop click all remove only `photoId`. ←/→ change `photoId` with `{ replace: true }`. Focus returns to the thumbnail of the photo that was showing |
| Unknown `photoId` | The dialog does not open; an alert explains it and offers to clear the parameter |

## D. HW2 contract — Card-Swipe Deck "Hen Ho Nhung Khong Yeu"

| Item | Contract |
|---|---|
| `Profile` | `{ name: String req, age: Number req (18–99), bio: String req, photoUrl: String req, tags: [String] }` |
| `Swipe` | `{ profileId: ObjectId ref Profile req, direction: enum ['left','right','up'] req, createdAt }` |
| `GET /api/profiles` | `200 [{ id, name, age, bio, photoUrl, tags }]` (`.lean()`) |
| `POST /api/swipe` | body `{ profileId, direction }` → `201 { id, profileId, direction, createdAt }` · `400 { error }` (missing field, bad enum, malformed id) · `404 { error }` (profile does not exist) |
| `DELETE /api/swipe/:id` | `204` · `404 { error }` |
| `GET /api/swipes` | `200 Swipe[]` — used to prove the DB matches the UI after swipe/undo |
| Asymmetric score | `right` (LIKE) **+10** · `left` (NOPE) **−5** · `up` (SUPER) **+25** · `score = history.reduce(...)`, never state |
| State | Only `profiles` (from API) and `history` (`[{ key, profileId, direction, swipeId }]`). `remaining`, `current`, `score` are derived during render |
| Input | `ArrowLeft` → left · `ArrowRight` → right · `ArrowUp` → up · `Backspace` → undo. Pointer: `|dx| > 50` → left/right, `dy < −50` → up. Every drag has a button alternative with `aria-label` |

## E. HW3 contract — Esports Fair-Play Appeal Tribunal

> The dossiers are **simulated coursework data** for the case study named in the slides, not real rulings. The UI says so.

| Item | Contract |
|---|---|
| `Dossier` | `{ playerID: 'himass'\|'tanvuu', displayName, team, violations: [{ type, severity 1–5, evidenceUrl }], sanction: { type, durationDays, issuedAt }, appealDeadline: ISO }` |
| `Appeal` | `{ playerID, contactEmail, reason (50–2000 chars), evidenceUrl (http/https URL), requestedOutcome ∈ ['overturn','reduce','clarify'], proposedDurationDays, agreeTerms: true }` |
| Cross-field rule | `requestedOutcome === 'reduce'` ⇒ `proposedDurationDays` is a whole number with `0 ≤ value < sanction.durationDays` |
| Validation parity | `shared/appealRules.js` → `validateAppeal(values, { sanctionDays })` is imported by **both** the client form and `POST /api/appeals` |
| REST | `GET /api/dossiers` · `GET /api/dossiers/:playerID` (`404`) · `POST /api/appeals` (`201` / `400 { errors }` / `404` / `409` after the deadline) · `GET /api/time` → `{ now }` |
| Routes | `/dossier` (layout + matrix) · `/dossier/:playerID` (one dynamic route) · `/dossier/:playerID/appeal` · unknown id → 404 with `role="alert"` |
| Disproportionality matrix | Per player: `totalSeverity = Σ severity`, `ratio = sanctionDays / totalSeverity`, `deviation = ratio / median(ratio) − 1`. A row is **disproportionate** when `ratio > 1.5 × median`. Flagged with text, not colour alone |
| SLA timer | `remainingMs = deadline − (Date.now() + serverOffset)`; recomputed from the clock on every tick and on `visibilitychange`; never `count − 1`. On expiry the form locks and the server answers `409` |

## F. Definition of Done (every homework)

- [ ] `npm test` passes in every package; `npm run lint` → 0 warnings, 0 errors; `npm run build` succeeds
- [ ] Browser console has 0 warnings/errors; Lighthouse Accessibility 100 and Best Practices 100
- [ ] 375 px viewport has no horizontal scroll; everything works with the keyboard alone
- [ ] `grep` for banned APIs returns nothing; no secrets in the repo
- [ ] Every verified AI defect is logged in `AI_FAILURE_AUDIT.md` — evidence is never invented

> AI can generate code. Developers are responsible for proving that it is correct.
