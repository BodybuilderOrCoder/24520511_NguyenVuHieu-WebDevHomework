# AI FAILURE AUDIT — LAB 5 / HOMEWORKS 1–3

**Project:** Telemetry Reels, Agentic WebMCP Copilot, Multi-Room Real-Time Chat (React 19 · Express 5 · Mongoose 8 · Zod 4 · Pusher protocol · Firebase v10+ · WebMCP)
**Recorded on:** 2026-12-11
**AI assistant:** Claude Code (Claude Opus 5.5)
**Evidence sources:** real `node --test`, Vitest, Supertest, `oxlint`, `npm audit`, Lighthouse and headless-Chrome (`npm run verify`, `npm run verify:prod`) output from this repository. Every entry happened here and names the commit that fixed it. Nothing is reconstructed or invented.

Part A lists the AI's own defects. Part B lists defects in the slide code contracts that would have become bugs if copied. Part C is the Slide 29 top-5 scan.

## Part A — AI defects found during the homework

| ID | WBS | Category | Severity | Detected by | Fix commit |
|---|---|---|---|---|---|
| AI-01 | 4.3 | Lighthouse options in the wrong place → "desktop" scores were mobile runs | **High** (evidence integrity) | Reading `lhr.configSettings` | `d4a68d0` |
| AI-02 | 3.5 | Layout shifts: CLS 0.18 (Case) / 0.08 (Evidence) | Medium | Lighthouse + `cls-probe.mjs` | `254ad37` |
| AI-03 | 3.5 | 375px: "Evidence" tab label clipped; the overflow check measured only the page | Medium | Looking at the screenshot | `1e1ba18`, `916be3d` |
| AI-04 | 1.11 | 375px: 9:16 reel card 226px wide cut off the HUD and the sign button | Medium | Looking at the screenshot | `7fb8a8d`, `06c3dd1`, `1e050ca` |
| AI-05 | 0.1 | Claimed "npm audit: 0 vulnerabilities" after running only `--omit=dev` | Medium (false claim) | Re-running full `npm audit` | `bd4419f` (message amended before push) |
| AI-06 | 0.1 | Overrode the MongoDB driver without its BSON peer → 23 tests failed | Low (caught at once) | Vitest `BSONVersionError` | `bd4419f` |
| AI-07 | 2.2 | `npm install zod` run in the wrong folder; client imported an undeclared package | Low | Reading the npm error after the green test run | `fd65ef5` |
| AI-08 | 3.5 | Placeholder cards would show forever for an empty archive | Low | Existing exercise test failed | `254ad37` |
| AI-09 | 4.2 | Verify assumed the draft-7 `RateLimit-Policy` header format | Low | `npm run verify` H2-11 FAIL | `595de8a` |
| AI-10 | 3.1 · 1.11 | Two wrong test expectations (sort order; jsdom role of `<search>`) | Low | Vitest | `b7759d4`, `9fa9f6f` |

---

### AI-01 — The "desktop" Lighthouse runs were mobile runs ⚠ evidence integrity

**AI-generated code** (copied from the exercise script):
```js
await lighthouseNavigation(page, url, { formFactor: 'desktop', screenEmulation: { mobile: false, … }, throttlingMethod: 'provided' });
```
**What happened.** The first evidence run reported identical "desktop" and "mobile" numbers for three tabs (e.g. CLS `0.4462048934265456` in both). Reading the saved report showed `configSettings.formFactor: "mobile"` and `screenEmulation.mobile: true` in **both** files.
**Root cause.** The function is Lighthouse's user-flow `navigation(page, url, { config, flags })`. Unknown top-level keys are ignored without an error, so every run used the defaults (mobile, simulated throttling). The AI re-used the exercise script without checking what it produced. **The Lab 5 Exercise report has the same defect**: its "desktop" Lighthouse screenshots are mobile runs (`Lab5/Exercise/docs/evidence/sprint1-dashboard/lighthouse.json` → `formFactor: "mobile"`). That folder is outside this homework's scope and was not changed.
**Fix (`d4a68d0`).** Settings go under `flags`. The script now throws if `lhr.configSettings.formFactor` is not the requested one, and the summary stores the form factor that actually ran.
**Verification.** `lighthouse-summary.json`: every row has `formFactor: desktop` and `mobile` as requested. Scores are 100/100/100/100 for all 4 tabs in both modes.

### AI-02 — Layout shifts after loading (CLS)

**What happened.** The corrected Lighthouse runs and `scripts/cls-probe.mjs` (which lists `layout-shift` sources) found five causes:
1. the global auth bar was 24px tall while "Checking sign-in…" and 44px tall afterwards;
2. "Loading …" lines took space in the layout and then disappeared;
3. on the Case tab, cards that grow after loading sat **above** the form;
4. the footer was inside the viewport while content was still arriving;
5. the evidence pager jumped down when the grid filled.

**Root cause.** The AI added async panels and a header auth bar without reserving their final space.
**Fix (`254ad37`).**
- The auth bar has a fixed height.
- Loading lines float above the content instead of taking space.
- The analysis card keeps its final structure while loading (values show "—").
- Cards that grow after loading come last.
- The footer starts below the fold.
- Card-sized placeholders show while the archive loads.

**Verification.** Probe: every tab ≤ 0.0015 (1350px) and 0 (412px). Lighthouse CLS ≤ 0.0064.

### AI-03 — A clipped tab label passed the "no overflow" check

**What happened.** At 375px the four tab buttons are about 82px wide each, so the "Evidence" icon and label were cut off. Check H3-6 still passed: it compared `scrollWidth` of the **page** only, and a clipped button does not widen the page.
**Fix.** A 2×2 tab grid below 30rem (`1e1ba18`). H3-6 now also fails when any button or select has `scrollWidth > clientWidth` (`916be3d`). The new check was confirmed to report `["Evidence"]` on the old layout and `[]` on the new one before it was trusted.

### AI-04 — The 9:16 reel card was too narrow on phones

**What happened.** On a 375px phone, the 3-row header plus the toolbar left about 400px of height. A 9:16 card at that height is 226px wide, so "recoil 14.…" and the "Signed (1)" button were cut off by the card's `overflow: hidden`. No check failed, because the controls were cut off by their parent, not by themselves.
**Fix.**
- On phones the card is full width (a phone is already portrait) and the filter bar is two rows (`7fb8a8d`).
- On phones the auth control is an icon-only 44px button whose text label is visually hidden, so the header keeps one row (`06c3dd1`).
- H3-6 fails when a control or HUD value extends sideways past an overflow ancestor (`1e050ca`). Before it was trusted, it was confirmed to list all 14 sign buttons on a forced 226px card and nothing on the new layout.

**Lesson (AI-03 and AI-04).** Both passed every automated check and were found only by looking at the screenshots. Each check was then extended to catch that class of bug.

### AI-05 — "npm audit: 0 vulnerabilities" was not true

The AI ran `npm audit --omit=dev`, saw 0, and wrote "npm audit reports 0 vulnerabilities" in a commit message. A full `npm audit` still listed the critical `mongodb` advisory, through the dev-only `mongodb-memory-server`. The message was amended before anything was pushed (`bd4419f`): production dependencies have 0 advisories, and the remaining one is the local test database.

### AI-06 — Driver override without BSON

`npm audit` reported 2 critical advisories in `mongodb` 6.x, the driver used by Mongoose 8: GHSA-qmhq-mh7j-xr7c (SRV redirect) and GHSA-77w5-j825-v4qm (reply exposure). Only `mongodb` 7.10.0 fixes them, and Slide 33 requires Mongoose 8. The AI first overrode only `mongodb`; 23 tests failed with `BSONVersionError: bson types must be from bson 7.x.x`. Overriding `bson` too fixed it. All 62 server tests pass, including transactions and Change Streams, and both browser runs pass. This is an override Mongoose does not officially support. The README records it so it can be removed when moving to Mongoose 9.

### AI-07 — Undeclared dependency

`npm install -w client zod` was run from `client/src`, failed, and the AI did not read the error because the following test run was green. The tests only passed because npm workspaces hoist the server's `zod`. The client would have imported a package it did not declare. Re-run from the workspace root (`fd65ef5` adds `zod` to `client/package.json`).

### AI-08 — Placeholders for an empty archive

The first CLS fix showed placeholder cards whenever `evidenceList` was empty, so a truly empty archive would have looked like it was loading forever. The exercise test "empty list → empty-state message" caught it. Placeholders now depend on the `loading` flag passed from `App`, and a new test covers both cases (`254ad37`).

### AI-09 — Wrong rate-limit header format in the verify script

H2-11 expected `RateLimit-Policy: 1000;w=60` (draft-7). `express-rate-limit` with `standardHeaders: 'draft-8'` sends `"1000-in-1min"; q=1000; w=60`. The limiter was working (`r=883` remaining). The test was wrong, so it was fixed (`595de8a`).

### AI-10 — Wrong test expectations

- `hw3.test.js` expected payload keys sorted as `roomId, role`; JavaScript's default sort gives `role, roomId`. The test was fixed before commit `b7759d4`.
- RTL could not find `getByRole('search')` because jsdom's role table does not map `<search>` yet. The unit test queries the element instead, and the real role is checked in Chrome (verify H1-1 uses the `aria/Filter reels[role="search"]` selector).

### Non-defect notes

- **`oxc/no-async-endpoint-handlers` is off for the server.** It is an Express 4 rule. Express 5 forwards rejected async handlers to the error middleware, as the 400/404 `HttpError` tests in `hw1.test.js` show. The reason is written next to the setting in `server/.oxlintrc.json`. No other rule was relaxed.
- **Lighthouse reports LCP as `null`** for every run (`lcpMs` in the summary). The scores are still computed; the in-page CLS probe is the second measurement.

## Part B — Slide code contracts that are wrong or unsafe

| Slide | Contract | Problem | What this repo does |
|---|---|---|---|
| 30 | `voterHash = sha256(req.ip + req.user.uid)` | The same person on Wi-Fi and on 4G gets two hashes, so they can sign twice. Behind a proxy every user has the proxy's IP. A plain hash of a known uid can be recomputed by anyone. | `HMAC-SHA256(VOTER_HASH_SECRET, uid)`; the server refuses to start without the secret |
| 30 | Insert signature, then `$inc` as two writes | A crash between them leaves a signature without its count | One transaction; E11000 → 409 with no increment (verify H1-7: 1×201 + 49×409, then +50 for 50 users) |
| 19 / 30 | `PATCH …/endorse` vs `POST …/signatures` | Two endpoints for one action | Both, sharing one handler and one transaction |
| 31 | `import { client } from '@webmcp/runtime'` | `npm view @webmcp/runtime` → **E404**: the package does not exist | The client is the 2nd argument of `execute(input, client)` |
| 27 / 31 | `parameters: { roomId: 'string', … }` | Not JSON Schema, so agents get no types or limits | `inputSchema` generated from Zod (`z.toJSONSchema`) and parsed again on every call |
| 31 | `stageAppealPayload(reelId, verifiedData)` | Trusts numbers the agent sends as "verified" | Agent sends text only (strict schema rejects `fpsMean`); the server writes `metricsSnapshot` from its own telemetry |
| 31 | `requestUserInteraction({ reason })` result ignored | The tool continues whatever the user answered | Cancel throws `Action canceled by user` and sends nothing (verify H2-6) |
| 32 | `.chat-drawer[aria-expanded="true"]` | `aria-expanded` belongs on the button that controls the drawer, not on the drawer | `aria-expanded` + `aria-controls` on the toggle; the drawer uses `data-open` |
| 32 | `import admin from 'firebase-admin'; admin.auth()` | Namespaced API | Modular `firebase-admin/app` + `firebase-admin/auth` |
| 21 | "Live full-stack deployment" | Needs the student's cloud accounts | Production mode is verified locally (`npm run verify:prod` 7/7); see README "Deploy" |

## Part C — Slide 29 top-5 hallucination scan (homework code, tests excluded)

| # | Pattern searched | Code matches |
|---|---|---|
| 01 | `useEffect(…, [… messages …])` | 0 — `useRealtimeRoom` deps are `[roomId, dispatch]` |
| 02 | `firebase.initializeApp`, `firebase.auth()`, `firebase/compat` | 0 (1 hit is the comment in `lib/firebase.js` naming the legacy API) |
| 03 | Mongoose callbacks, `useNewUrlParser`, `useUnifiedTopology` | 0 |
| 04 | `react-ticker`, `@material-ui`, `react-virtualized`, `styled-components`, `phosphor-react`, `@webmcp/runtime` in manifests/lockfile | 0 |
| 05 | Mutating tool without consent | 0 — both `readOnlyHint: false` tools call `confirmWithHuman(client, …)` before any request |

`.env` is gitignored and was never committed (`git log --all -- Lab5/Homework/.env` → 0 commits).
