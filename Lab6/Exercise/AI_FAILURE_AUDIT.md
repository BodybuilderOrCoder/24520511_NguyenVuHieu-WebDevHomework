# AI FAILURE AUDIT — LAB 6 / IN-CLASS EXERCISES

**Project:** Media Social Architecture, AI Agents for Web Dev & 2026 Career Readiness (React 19 · TS strict · Zod v4 · Express 5 · Mongoose 8 · S3/R2 presigned upload · Multer 2.5 · MCP v2 · AI SDK 7 `ToolLoopAgent` · Playwright)
**Recorded on:** 2026-12-11
**AI assistant:** Claude Code (Claude Opus 5.5), working package by package from `TASK_DECOMPOSITION.md`
**Evidence sources:** real `vitest`, `tsc --noEmit`, ESLint, Playwright, Lighthouse and MCP output captured during development (`docs/evidence/`). Every entry in Part A happened in this repository and names the commit that contains the fix. Entries marked *"caught before commit"* were found by a gate or a review step before the code was ever committed, so the defective version is not in Git history — the post-mortem quotes it from the session.

Post-mortem format (Slide 18): **(1) prompt issued · (2) faulty AI output · (3) root cause · (4) verified fix**.

## Part A — AI-generated defects found while building Lab 6

| ID | WBS | Category | Severity | Detected by | Fix commit |
|---|---|---|---|---|---|
| AI-01 | 5.3 · Ex 2.2 | Self-healing patch produced invalid JSX — and the AI's own test asserted it | **High** | Reading the test expectation | `2611f9f`, `f43b9d8` |
| AI-02 | 7.3 · Evidence | Hard-coded "measured" value in the evidence table | **High** (integrity) | Self-review before the first run | `426c925` |
| AI-03 | 3.9 · Ex 2.2 | AI SDK 7 `response.messages` = last step only → resumed agent lost its history | Medium | CLI transcript (audit ran twice) | `f43b9d8` |
| AI-04 | 7.5 · Sprint 1 | CSS grid `min-width: auto` → 1021 px horizontal overflow at 375 px | Medium | Playwright E2E | `cb9c7fa` |
| AI-05 | 7.5 · Sprint 1 | Late-loading stories / auth bar → CLS 0.193 (Lighthouse Performance 64) | Medium | Lighthouse + `PerformanceObserver` probe | `f3aa494`, `f505563` |
| AI-06 | 1.10 · Ex 0.2 | Side effect inside a React state updater (double count under StrictMode) | Medium | Code review before tests | `6d832c3` (caught before commit) |
| AI-07 | 2.6 · Sprint 2 | `cors({ origin: string })` echoes the allowed origin to every caller | Low | Supertest | `8d251df` (caught before commit) |
| AI-08 | 1.6 / 2.x | Lint / type gate catches: effect `setState`, redundant `alt`, union cast | Low | ESLint `react-hooks` v7, `jsx-a11y`, `tsc` | `4fb3bf2`, `fbbafd4`, `1bd27df` (caught before commit) |
| AI-09 | 3.3 / 4.5 | Wrong assumptions inside AI-written tests (Host header, jsdom FormData, `Buffer` body) | Low | Test failures, `tsc` gate | `17e4bb0`, `31e4756`, `39c654b` |
| AI-10 | 7.7 · Process | Commit type `ci` is not in the project's allowed list | Low (rule) | Project-rules review | reworded to `bc8e68c` before push |
| AI-11 | 5.3 · 7.6 | Docs claimed "repo and `dist` clean" without reading the evidence; the scanner had 12 findings (10 false positives) | **High** (integrity) | Reviewing the rendered report | `affb450`, `08b5672` + docs |

---

### AI-01 — The "self-healing" patch rewrote only the opening tag ⚠

**(1) Prompt.** WBS 3.5–3.9: *"The agent identifies UI/accessibility failures, inspects component code via custom MCP tools, and submits targeted repair patches for human review"* (Slide 14), applied to the planted legacy `<div className="post__option" onClick={onLike}>Like</div>` from Slide 8.

**(2) Faulty AI output.** The MCP auditor reported only the opening tag, and the scripted fixer replaced just that:

```ts
// wcagButtons.ts — element = the opening tag only
const element = node.getText(sf).replace(/\s+/g, ' ').slice(0, 120);
// scriptedModel.ts
const m = /^<(div|span)\b([^>]*)>/.exec(element);
return { search: m[0], replace: `<button type="button"${m[2]}>`, closing: { … } }; // `closing` never sent
```

…and the AI-written test locked the broken result in as "expected":

```ts
[true, '<button type="button" onClick={f}>Like</div>\n'],   // <button> … </div>
```

**(3) Root cause.** The model reasoned about a *tag* instead of an *element*: JSX opening and closing tags are separate AST nodes, and the second edit was described but never wired into the single-edit `applyPatch` contract. The test was derived from the implementation, not from the requirement "the result must still compile".

**(4) Fix.** The auditor now reports the whole `JsxElement` (`node.parent` when it is an opening element); the fixer rewrites `<div …>children</div>` → `<button type="button" …>children</button>` in one edit and refuses anything without a matching closing tag. Tests now assert `…>Like</button>` and `not.toContain('</div>')`, and the MCP test asserts the full element text.

**Verification:** `packages/qa-agent` 9/9, `packages/mcp-audit-server` 15/15; `docs/evidence/sprint3-agent/qa-agent-approved.log` shows the patched file and a clean re-audit.

---

### AI-02 — A "measured" number that was typed in ⚠

**(1) Prompt.** WBS 7.3: *"Record actual results … no invented numbers."* Writing `scripts/evidence.mjs`.

**(2) Faulty AI output.**

```js
const okSign = await (await sign({ mimeType: 'image/png', size: png.length })).json();
…
['POST /media/sign valid png', 200, 200],   // "actual" hard-coded, never measured
```

**(3) Root cause.** The response status was discarded when the body was parsed, and the row was filled in to "complete the table". An evidence table that cannot fail is not evidence — exactly the *plausible-but-wrong* failure mode of Slide 16.

**(4) Fix.** Keep the `Response` and report `okSignRes.status`; every other row was already computed from a live request. **Verification:** `docs/evidence/sprint2-upload/api-guards.json` — 11/11 rows, all measured.

---

### AI-03 — Resuming after approval dropped the agent's history

**(1) Prompt.** WBS 3.9: *"`npm run agent` … asks a human y/N before patching"* — continue the loop after the approval answer.

**(2) Faulty AI output.**

```ts
messages = [...messages, ...result.response.messages];   // AI SDK 5 habit
```

Transcript after "DENIED":

```text
→ scanSecrets …   → auditWcag …   ✎ Patch denied …   ← the audit ran a second time
```

**(3) Root cause.** Training prior from AI SDK 5. In AI SDK 7 `result.response` is the **last step** and `StepResult.response.messages` is limited to that step (`ai` CHANGELOG 7c71ac6); the whole turn is `result.responseMessages` (5faf71c). Verified with a probe: step 0 held the scan call/result, step 1 only the approval request. With a real model this wastes tokens and can re-propose an already-denied patch.

**(4) Fix.** `messages = [...messages, ...result.responseMessages]`, plus a regression test asserting exactly one `scanSecrets` and one `auditWcag` call across the denied run.

---

### AI-04 — 1021 px of horizontal scroll at 375 px

**(1) Prompt.** Sprint 1: *"high-density Stories strip"* in a mobile-first grid layout.
**(2) Faulty output.** `.layout { display: grid }` containing `.stories__list { grid-auto-flow: column; overflow-x: auto }` — no `min-width` on the grid items.
**(3) Root cause.** Grid items default to `min-width: auto`, i.e. their min-content width; the strip's min-content is the sum of all story columns, so the whole page widened instead of the strip scrolling. Unit tests (jsdom) have no layout engine, so only a real browser could catch it.
**(4) Fix.** `.layout > *, .layout__columns > * { min-width: 0 }`. **Verification:** E2E *"375 px viewport has no horizontal scroll"* (was `1021`, now `0`); `feed-checks.json → mobileHorizontalOverflowPx: 0`.

---

### AI-05 — CLS 0.193 from content that arrives after first paint

**(1) Prompt.** Sprint 1 shell + Ex 0.1 auth bar.
**(2) Faulty output.** The stories `<ul>` rendered empty until `GET /api/v2/stories` resolved, and the header showed *"Checking session…"* text before swapping in a 44 px button. Lighthouse: Performance **64**, CLS **0.193** (desktop and mobile).
**(3) Root cause.** Space was reserved for the feed (skeleton cards) but not for the strip above it; a `PerformanceObserver` probe attributed the shift to `layout__columns 213→427 px` (strip filling) and the header button (20 px).
**(4) Fix.** Fixed-height story placeholders while loading and the same `min-height` on real cards (`f3aa494`); `min-height: var(--target)` on the auth bar (`f505563`). **Verification:** probe shows 0 shifts at 1350 px and 375 px; Lighthouse 100 / 100 / 100 / 100 with CLS 0 (`lighthouse-summary.json`).

---

### AI-06 — Side effect inside a state updater *(caught before commit)*

**(2) Faulty output.**

```ts
setPosts((prev) => {
  const next = prependUnique(prev, doc);
  if (next !== prev) setLiveCount((n) => n + 1);   // side effect in an updater
  return next;
});
```

**(3) Root cause.** Updaters must be pure — StrictMode invokes them twice in development, so the "N new posts" counter would double. **(4) Fix.** A `useRef<Set<string>>` of ids already shown, updated in the event handler; the updater only calls the pure `prependUnique`. Test: optimistic post + two Pusher echoes → one card, `liveCount` 0.

---

### AI-07 — `cors({ origin: 'http://localhost:5173' })` *(caught before commit)*

Copied from the Lab 5 server. The string form makes the `cors` package send `Access-Control-Allow-Origin: http://localhost:5173` to **every** caller, including `Origin: https://evil.example`. Browsers still block the mismatch, but the API advertised its allow-list to anyone and the hardening test failed (`expected 'http://localhost:5173' to be undefined`). **Fix:** array form `cors({ origin: [clientOrigin] })`, which only reflects a matching origin.

---

### AI-08 — Gate catches in the first web draft *(caught before commit)*

| Gate | AI output | Fix |
|---|---|---|
| `react-hooks/set-state-in-effect` (v7) | `useEffect(() => { const url = URL.createObjectURL(file); setPreview(url); … }, [file])` | object URL created in the `onChange` handler; the effect only revokes on unmount |
| `jsx-a11y/img-redundant-alt` | `alt="Evidence image posted by …"` | `alt="Evidence posted by …"` |
| `tsc` | `(mode === 'register' ? RegisterSchema : SignInSchema).safeParse(raw)` then `register(parsed.data)` → `displayName: unknown` | each mode parses with its own schema, no cast |

---

### AI-09 — Wrong assumptions inside AI-written tests

1. **`fetch` cannot spoof `Host`.** The Streamable HTTP test set `headers: { Host: 'attacker.example' }`; undici silently drops forbidden headers, so the request reached the handler (405 instead of 403). Rewritten with `node:http`. The server was correct.
2. **jsdom `FormData` ignores files set by user-event / `fireEvent`** (they patch `input.files`, jsdom reads its internal list): every file arrived as an empty `application/octet-stream`. A documented test-only `FormData` subclass re-reads `input.files`; the real browser path is covered by the Playwright upload test.
3. **`Buffer` is not a DOM `BodyInit`.** The E2E spec passed `Buffer` to `fetch`; it ran, but had never been typechecked. The first `npm run ci` failed at gate 1 (`TS2769`) — fixed with `Uint8Array`.

---

### AI-10 — Commit type outside the allowed list

`ci(ex3.1): …` — `project-rules.md` allows `feat | fix | docs | perf | refactor | test | chore`. Reworded to `chore(ex3.1): …` (`bc8e68c`) before anything was pushed.

### AI-11 — "Clean" written into the docs before the evidence was read ⚠

**(1) Prompt.** WBS 7.6: *"README, `AI_FAILURE_AUDIT.md`, report PDF reflect real behaviour"*, after `npm run evidence`.

**(2) Faulty AI output.** The implementation log and WBS 5.3 stated: *"On the real repo: `check_env_leaks .` clean, `check_env_leaks apps/web/dist` clean"*. The JSON it was summarising said otherwise:

```text
check_env_leaks  .              isError=true   2  scripts/evidence.mjs:25, tests/e2e/helpers.ts:30
check_env_leaks  apps/web/dist  isError=true  10  MISSING_PASSWORD:`missing-password`, tokenApiHost:`securetoken.googleapis.com`, …
```

**(3) Root cause.** Two failures stacked. (a) The summary was written from the *expected* result, not from the file — the same failure as AI-02, one level up. It was caught only when the generated PDF was opened and the table contradicted the prose. (b) The scanner's `hardcoded-secret-assignment` heuristic treated any `…password…: '<16+ chars>'` as a secret, so the Firebase SDK's error-code map and an API hostname in the bundle were reported; the two repo hits were real hardcoded (Auth-Emulator-only) test passwords.

**(4) Fix.** Scanner: ALL_CAPS keys (enum / error-code maps) and hostname values are not credentials; a reviewable `mcp-audit-allow: <reason>` marker on the line above exempts a deliberate test credential (like `gitleaks:allow`). The two emulator passwords carry that marker. New fixtures prove a plain passphrase (`correct-horse-battery-staple`, no digits) is **still** reported while the identifier cases are not. Docs were rewritten from the re-captured JSON: repo 0 findings in 140 files, `dist` 0 in 4 files, planted 6 findings with `isError: true`.

## Part B — Defects in the provided code contracts (verified against the installed packages)

The slide contracts are themselves AI-style drafts. Each item was checked against the real package versions in `package-lock.json` before deciding (decisions in `TASK_DECOMPOSITION.md` §11).

| Slide | Contract says | Verified problem | Implemented instead |
|---|---|---|---|
| 23 | `z.string().url()`, `z.string().datetime()` | Deprecated method forms in Zod 4.6 | `z.url({ protocol: /^https?$/ })`, `z.iso.datetime()` |
| 24 | `fetch('/api/v2/media/sign') … res.json()` | No `res.ok` check (a 401 body is destructured as `{ uploadUrl }`); `progress` and `publicUrl` never used (no bar, no `POST /posts`); `getIdToken()` may be `undefined` → `Bearer undefined` | `ApiError` on `!res.ok`, Zod-parsed response, XHR progress, `POST /posts`, `requireIdToken()` |
| 25 | `SignRequestSchema.parse(req.body)` | A `ZodError` reaches Express 5 as a 500 unless mapped; `size` accepts `0`, negatives and floats; `Date.now()` keys collide; caption says `index({ createdAt: 1 })` | central handler maps `ZodError` → 400; `z.number().int().positive().max(5 MB)`; `randomUUID()` keys; `{ createdAt: -1 }` |
| 25 | presign binds `ContentType` | Size not bound — a client may sign 1 KB and PUT more | `ContentLength` signed too; emulator rejects a larger body (403, tested) |
| 26 | `registerTool(… { inputSchema })` with a stub returning *"Clean"* | No `outputSchema` although Sprint 3 requires `structuredContent`; the stub reports clean without scanning | `outputSchema` + `structuredContent` on every result; real regex + AST scanners with planted-defect tests |
| 27 | `model: 'anthropic/claude-3-5-sonnet-20241022'` | Retired model id | `QA_AGENT_MODEL` env; offline scripted model by default (Q5) |
| 27 vs 14 | `isStepCount(15)` vs `isStepCount(20)` | Inconsistent bound | 15 (rubric); a test proves exactly 15 steps |
| 30 | `<article key={post._id}>` inside the card; button text flips `'Evidence Verified' : 'Verify Evidence'` with `aria-pressed` | `key` inside a component is a no-op; flipping the visible label *and* `aria-pressed` announces the state twice and breaks label-in-name | `key` on the list item; stable "Verify" text + `aria-pressed` |
| 31 | `page.accessibility.snapshot()` | Removed — Playwright 1.66 `Page` has no `accessibility` (only `ariaSnapshot()`); browser not closed on error | Playwright MCP `browser_snapshot` driven over MCP, `try/finally` close |

## Part C — Slide 29 top-5 hallucination scan

`docs/evidence/top5-hallucination-scan.txt` (grep over `apps/ packages/ tests/ scripts/`):

| # | Pattern | Result |
|---|---|---|
| 1 | `gridfs-stream`, `multer-gridfs-storage`, `GridFSBucket` | 0 matches · lint-banned |
| 2 | `server.tool(`, `SSEServerTransport`, `@modelcontextprotocol/sdk` | 0 matches · lint-banned |
| 3 | `maxSteps` | 0 matches · lint-banned; `isStepCount(15)` + `toolApproval` tested |
| 4 | `ReactDOM.render`, `form-data`, `firebase/compat`, `firebase.auth()` | 0 code matches (3 hits are comments / a test title naming the banned API) |
| 5 | `fetch` mocks without `ok` / `status` | 0 — every mock goes through `jsonResponse()` or sets `ok` + `status`; 401/500 cascades and `AbortSignal` are tested |

**Lesson of this lab:** every High item above (AI-01, AI-02, AI-11) passed a casual read; they were caught only because a test or an evidence row was checked against what the requirement actually demanded. Gates (tsc, lint, Vitest, Playwright, Lighthouse) caught the rest.
