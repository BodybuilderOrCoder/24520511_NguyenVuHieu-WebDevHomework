# AI FAILURE AUDIT — LAB 5 / IN-CLASS EXERCISES

**Project:** Pure Reducer Architecture, Short-Video Reels, Real-Time & Agentic Web (React 19 · Express 5 · Mongoose 8 · Pusher protocol · Firebase v10+ · WebMCP)
**Recorded on:** 2026-11-30 → 2026-12-01
**AI assistant:** Claude Code (Claude Opus 5.5)
**Evidence sources:** real `vitest`, Supertest, `oxlint`, Lighthouse and headless-Chrome (`npm run verify`) output captured during development. Every entry below happened in this repository; each one names the commit that fixed it. Nothing is reconstructed or invented.

| ID | WBS | Category | Severity | Detected by | Fix commit |
|---|---|---|---|---|---|
| AI-01 | 1.6 · Ex 0.1 | Wrong mental model of `<Profiler>` (test) | Low | `vitest` failure | `1dd4fce` |
| AI-02 | 1.8 · 2.12 | Source-scanning tests + broken regex escape | Low | `vitest`, `oxlint no-control-regex` | `b60ab9e`, `a841468` |
| AI-03 | 2.3 / 2.7 · Ex 1.1 | `play().catch()` restarts a paused video | **High** (verification contract) | `npm run verify` S2-1 FAIL | `c156f74` |
| AI-04 | 3.3 · Ex 2.1 | Slide teardown order logs a WebSocket error | Medium | `npm run verify` A-2 FAIL (console) | `38ec7dd` |
| AI-05 | 7.6 · Sprint 2 | Accessibility / CLS regressions on the reels tab | Medium | Lighthouse (A11y 94, CLS 0.126) | `ae5cd35`, `ae14590`, `e740dcf`, `342580b`, `c4b7768` |
| AI-06 | 3.13 · Sprint 3 | History response overwrites pushed messages | Medium | Code review before integration | `8481fc0` |
| AI-07 | 4.12 · Ex 3.2 | Broken AI-written WebMCP tests | Low | `vitest` failure + unhandled rejection | `2fdce30` |
| AI-08 | 7.4 · Process | Silencing a lint rule instead of fixing the code | Medium (rule violation) | Project rule review | reverted before commit |

---

## AI-01 — "The Profiler proves ThemeToggle never renders"

### AI-generated test
```jsx
<Profiler id="ThemeToggle" onRender={(id, phase) => commits.push(phase)}>
  <ThemeToggle theme={theme} />
</Profiler>
// … click "next page" 3 times …
expect(commits).toEqual([]);
```

### Actual result
```text
AssertionError: expected [ 'update', 'update', 'update' ] to deeply equal []
```

### Root cause
The `<Profiler>` element lives in the parent that re-renders on every page change, so the Profiler fiber itself is updated and calls `onRender` even when the memoised `ThemeToggle` bails out. The AI assumed `onRender` only fires when a descendant's body runs. The **component was correct**; the test measured the wrong thing.

### Fix
Count real executions of `ThemeToggle`'s body by spying on its icon (`vi.mock('lucide-react')` → `Moon` counter). The test now asserts both facts: Profiler phases = `['update','update','update']` **and** icon renders = `0`, plus a positive control (a theme click does re-render). No test-only code was added to the component.

### Verification
- [x] `AppProvider.test.jsx` 4/4 · [x] E2E S1-3 theme toggle direction correct

---

## AI-02 — Tests that grep the source matched comments, then a regex lost its `\b`

1. `EvidenceGrid.test.jsx` asserted `not.toMatch(/useEffect/)`; the component's doc comment says *"No useEffect copies a slice into state"* → false failure.
2. `reels.test.js` asserted no `useNewUrlParser|useUnifiedTopology`; `db.js` had a comment naming the removed flags → false failure.
3. While tightening (1), the AI edited the test through a Python string: `"\b"` became a **backspace character (0x08)**. Vitest still passed (the pattern simply matched less), so the broken test was committed (`6099bb6`). `oxlint` caught it: `error eslint(no-control-regex): Unexpected control characters`.

**Fix:** match imports/calls only — `/\buseEffect\s*\(|import[^;]*\buseEffect\b/` — written with `String.raw` (`b60ab9e`); the `db.js` comment was reworded (`a841468`).
**Lesson:** a green test is not proof the test is right — the lint run caught what the test run hid.

---

## AI-03 — `video.play().catch()` restarted reels that had just been paused  ⚠ verification contract

### AI-generated code (`ReelCard.jsx`, first version)
```js
video.play().catch(() => {
  // Unmuted autoplay blocked by the browser: retry muted instead of throwing.
  video.muted = true;
  setMuted(true);
  video.play().catch(() => {});
});
```

### Actual issue
All 9 unit tests passed. The headless-Chrome run failed:
```text
FAIL  S2-1 after rapid scrolling only the visible reel is playing  {"total":14,"playing":[0,6],"visible":6}
```
During fast scrolling the observer calls `play()` and, ~70 ms later, `pause()`. `pause()` rejects the pending `play()` promise with **`AbortError`**, and the catch-all handler treated that as "autoplay blocked" and called `play()` again — so the first reel kept playing offscreen.

### Fix (`c156f74`)
```js
video.play().catch((err) => {
  if (err?.name !== 'NotAllowedError') return; // AbortError = interrupted by pause()
  video.muted = true; setMuted(true); video.play().catch(() => {});
});
```
New unit test: *"does not restart playback when pause() aborts a pending play()"*.

### Verification
- [x] E2E S2-1: `{"playing":[6],"visible":6}` · [x] `ReelCard.test.jsx` 10/10

---

## AI-04 — The slide's teardown (`unsubscribe(); disconnect();`) logs a console error

### Code (copied from Slide 26 contract)
```js
return () => { channel.unbind_all(); pusher.unsubscribe(name); pusher.disconnect(); };
```

### Actual issue
Socket count was correct (1 active across 20 messages), but `npm run verify` failed the console check:
```text
FAIL  A-2 Console: 0 errors  {"console":["[error] WebSocket is already in CLOSING or CLOSED state."]}
```
A probe showed one error on **every** room switch and tab change. Reading `node_modules/pusher-js/dist/web/pusher.js`: `TransportConnection.send()` wraps `socket.send` in `util.defer(...)` = `setTimeout(0)`. `unsubscribe()` therefore only *queues* the `pusher:unsubscribe` frame, `disconnect()` closes the socket synchronously, and the queued frame is then sent into a closing socket.

### Fix (`38ec7dd`)
```js
channel.unbind_all();                       // still synchronous: no stale dispatch into the next room
pusher.unsubscribe(channelName);
setTimeout(() => pusher.disconnect(), 0);   // same queue → the unsubscribe frame is flushed first
```
Unit test updated with fake timers (disconnect happens after one macrotask).

### Verification
- [x] E2E A-2: 0 console errors · [x] S3-7: room switch → created 2, active 1 · [x] S3-8: 50-message burst, 1 active socket

---

## AI-05 — Lighthouse regressions on the reels tab

| Lighthouse finding | Cause | Fix |
|---|---|---|
| `aria-prohibited-attr` (A11y 94) | `aria-label` on the ticker `<p>` | Visually-hidden text node + `aria-hidden` marquee (`ae5cd35`) |
| `heading-order` | Reel titles (`h3`) without an `h2` on that tab | Hidden `h2` "Handcam reels" |
| `aria-required-children` | **The AI's own fix** put that `h2` *inside* `role="feed"`, which may only contain articles | Heading moved just outside the feed (`ae14590`) |
| CLS 0.126 | "Loading evidence…" line above the feed disappeared and shifted the 100dvh feed | Status line is `position: fixed` on the reels tab (`e740dcf`) |
| Controls cut off (screenshot review) | Feed was `100dvh` *below* a 64 px header | Page locked to `100dvh` on the reels tab, feed fills the rest (`342580b`) |
| Captions covering the title | `<track default>` | Track kept, not shown by default (`c4b7768`) |

**Verification:** final Lighthouse — reels `Performance 100 · Accessibility 100 · Best Practices 100 · SEO 100 · CLS 0`.

---

## AI-06 — History response could overwrite messages pushed meanwhile

The first `MESSAGES_LOADED` replaced `state.messages`. If a Change-Stream push arrived while `GET /messages` was in flight (the hook subscribes and fetches at the same time), the push would be lost. Caught in review while wiring `useRoomHistory`; reproduced with a new reducer test, fixed by merging history with already-pushed messages by `_id` (`8481fc0`).

---

## AI-07 — Broken AI-written WebMCP tests

| Test | Problem | Fix |
|---|---|---|
| "registers nothing without WebMCP" | `Object.create(navigator)` inherited the `modelContext` stubbed in `beforeEach` → 2 tools registered | `vi.unstubAllGlobals()` and assert `'modelContext' in navigator === false` |
| Cancel tests | `await expect(pending).rejects` attached **after** the click → `Unhandled Errors: Action canceled by user` | Create the expectation before clicking, await it after |

---

## AI-08 — Widening a lint allow-list to hide warnings (process failure)

To silence `no-underscore-dangle` on `window.__agent` in the verify script, the AI added `"__agent"` to `.oxlintrc.json`. That breaks `project-rules.md` §A ("Disabling rules to hide warnings" is banned). The change was **reverted before commit** and the globals renamed to `labAgent` / `labAgentRun`; `oxlint` passes with the original rule.

---

## Top-5 hallucination patterns (Slide 29) — searched in code

| Pattern | Search | Result |
|---|---|---|
| 01 Reactive-loop WebSocket `[…, messages]` | `grep "messages\]"` + unit test on the deps line | Not present; deps are `[roomId, dispatch]` |
| 02 Firebase v8 namespace | `grep "firebase\.(auth|initializeApp)("` | Only in a comment that documents the replacement |
| 03 Mongoose callbacks / removed flags | `reels.test.js` source hygiene tests | Not present |
| 04 Dead UI packages | `package.json` grep for `react-ticker`, `@material-ui/core`, `styled-components`, `phosphor-react` | None installed (CSS marquee, `lucide-react`) |
| 05 Unguarded agent mutation | E2E W-3/W-4 | Cancel → 0 POST; Approve → exactly 1 POST |

## Non-defect notes

- **WebMCP in Chrome:** the Chrome used for verification (`docs/verification.json`) exposes neither `document.modelContext` nor `navigator.modelContext`. The tools were exercised through an injected test harness with the W3C-draft shape (`registerTool` + `unregisterTool` + `AbortSignal`). This proves our registration, validation and consent logic, not a real browser agent.
- **Pusher:** verification used the local Pusher-protocol relay (`server/realtime/pusherRelay.js`) with the real `pusher-js` client. Pusher Channels is selected automatically when `PUSHER_APP_ID` is set, but was not tested against the cloud service (no account keys).
- **Firebase:** sign-in and token verification used the Firebase **Auth Emulator** (`demo-lab5`), with the real modular SDK and real `firebase-admin.verifyIdToken`.
- **Test-script issues (not app defects):** the emulator's Material buttons ignore Puppeteer coordinate clicks (switched to DOM clicks with retry); `waitForFunction` polls with `requestAnimationFrame`, which never fires in a background tab (switched to `polling: 100`).
