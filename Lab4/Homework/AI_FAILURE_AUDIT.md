# AI_FAILURE_AUDIT.md — Lab 4 Homework

Every entry below was reproduced and verified during the homework (test output quoted as printed). Nothing is invented.

### AF-01 — `setSearchParams({})` wipes every query param (HW1)
- **Source:** code contract on slide 30 (`onClose={() => setSearchParams({})}`).
- **Symptom:** closing the lightbox on `/gallery?category=landscape&photoId=p5` also removes `category`.
- **Category:** Router state / data loss.
- **How it was caught:** swapped the contract in temporarily → `gallery.test.jsx › closing removes only photoId and keeps category` failed: `AssertionError: expected null to be 'landscape'` (1 failed | 20 passed).
- **Fix:** `setSearchParams(prev => withParam(prev, 'photoId', null))` (`src/gallery/searchParams.js`) — 21/21 pass.
- **Rule added:** param updates always go through an updater that copies `prev` (project-rules.md §C).

### AF-02 — `pointerup` without `pointerdown` crashes, and the AI-written test could not see it (HW2)
- **Source:** slide 31 reads `startPos.x` with no null guard; the first test I generated used `expect(() => fireEvent.pointerUp(...)).not.toThrow()`.
- **Symptom:** `TypeError: Cannot read properties of null (reading 'x')` — but the suite still reported **35/35 pass**, because React reports handler errors through `reportError`, so `fireEvent` never throws.
- **Category:** Null dereference + false-positive test.
- **How it was caught:** removed the guard on purpose and read the console output instead of trusting the green result.
- **Fix:** guard `if (start.current === null) return;` in `SwipeCard.jsx`; test now listens for the window `error` event → without the guard: `expected [ …(1) ] to deeply equal []` (1 failed | 34 passed); with it: 35/35.

### AF-03 — "count − 1" countdown drifts (HW3)
- **Source:** the common `setInterval(() => setRemaining(r => r - 1000))` pattern.
- **Symptom:** a delayed tick or a hidden tab loses time; the timer keeps running after expiry and ignores a new deadline.
- **How it was caught:** ran the naive version against `useAppealSlaTimer.test.jsx` (fake timers + `vi.setSystemTime`) → 5 failed | 4 passed: `expected 599000 to be 479000` (2-minute drift), `expected 3600000 to be 3480000` (no `visibilitychange` resync), `expected 1 to be +0` (timer still scheduled after expiry).
- **Fix:** `remaining = deadline − (Date.now() + serverOffset)` recomputed every tick, ticks aligned to the second, resync on `visibilitychange` → 9/9 pass.

### AF-04 — `role="status"` instead of `<output>` (HW1)
- **Symptom / caught by:** Oxlint `jsx-a11y(prefer-tag-over-role)` error at `GalleryPage.jsx:59`. The same mistake was already logged in the Lab 4 exercise (AI-05) — the AI repeated it.
- **Fix:** `<output className="notice">` (implicit `role="status"`). Lint 0 warnings.

### AF-05 — Contract text and test helpers written inconsistently by the AI (HW1, HW2)
- **HW1:** the component used curly quotes `“{photoId}”` while the contract/test expects `Photo "nope" was not found` → test failed on `toHaveTextContent`.
- **HW2:** the score-panel title was a second `<h2>` (`Found multiple elements with the role "heading"`) and the test helper compared `"Minh Anh, 22"` with `"Minh Anh"` (8 failed).
- **Fix:** straight quotes per contract; panel title became `<h3>` (correct heading order); the helper compares only the name. Components that were correct were not changed to fit a wrong test.

### AF-06 — Impure render in the first SLA-timer draft (HW3)
- **Symptom:** the draft read `Date.now()` during render (`Math.max(now, Date.now() - 1000)`), breaking React's pure-render rule.
- **How it was caught:** self-review against project rules (no failing test — recorded honestly as a review catch).
- **Fix:** remaining time is derived only from the `now` state set by the timer.

### AF-07 — Mobile matrix hid the flag column (HW3)
- **Symptom:** at 375 px the 6-column table scrolled inside its wrapper, so "vs median" and the "Disproportionate" flag were off screen. No page-level horizontal scroll, so the automated overflow check passed.
- **How it was caught:** reviewing `docs/evidence/hw3/mobile-375px.png` by eye, not by a test.
- **Fix:** under 560 px each row becomes a card; the column name comes from `data-label` (`td::before`). Re-captured: every column is visible.

### AF-08 — A comment broke the "0 effect hooks in the form tree" guard; `tabIndex` on a scroll wrapper (HW3)
- **Symptom:** the guard test (`import.meta.glob(... '?raw')` + regex) failed on a *comment* in `AppealForm.jsx` that contained the word "useEffect"; Oxlint `jsx-a11y(no-noninteractive-tabindex)` flagged `tabIndex={0}` on the table wrapper.
- **Fix:** reworded the comment (the code had no effect hook); removed `tabIndex` and kept a `<figure>` wrapper. 62/62 tests, lint 0.
