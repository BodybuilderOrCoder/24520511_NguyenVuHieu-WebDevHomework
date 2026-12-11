# Live defense & AI-assisted interview preparation (Block 5, Slide 18 / Slide 28)

Three 60-second phases. Notes below are rehearsal material — the defense itself is done without them.

## Phase 1 — Architectural scoping (no AI, 60 s)

**Upload boundary in one breath.** The browser never sends image bytes to Express. It asks
`POST /api/v2/media/sign` with a Firebase ID token and `{ mimeType, size }`; the API verifies the token (401),
validates with Zod (jpeg/png/webp, ≤ 5 MB → else 400), derives the key from the *verified* uid
(`evidence/<uid>/<uuid>.png`) and returns a SigV4 presigned PUT that expires in **120 s** and binds `host`,
`content-type` and `content-length`. The browser PUTs the File directly to R2/S3 (XHR for progress). Then it
sends only `{ caption, mediaUrl }` to `POST /api/v2/posts`; the API checks the URL is under `CDN_BASE_URL`
inside the caller's own prefix, reads the first 12 bytes over the CDN and checks the magic bytes, then stores
the pointer in MongoDB. The Change Stream broadcasts the insert over Pusher.

**Why GridFS is gone.** `gridfs-stream` is dead on driver v6+; 255 KB BSON chunks load the database pool and
RAM; binaries in MongoDB cannot be CDN-cached or transformed; every byte crosses the app server.

**Why short-lived presigned URLs stop arbitrary writes.** The signature covers method, bucket/key, expiry and
the signed headers. The secret never leaves the API. A leaked URL can write exactly one object, of one type and
size, into one key, for two minutes — and the key path is chosen by the server from the verified uid.

## Phase 2 — Bounded AI debugging (screen share, 60 s)

Rehearsed injected faults and where the guard lives:

| Injected fault | Symptom | Where to look | Proving test |
|---|---|---|---|
| Delta race: `setPosts(prev => [doc, ...prev])` without dedupe (Challenge B) | Duplicate card after optimistic post + Pusher echo | `apps/web/src/lib/feed.ts` `prependUnique` | `feed.test.ts` "two racing updaters …", E2E "second tab receives the delta once" |
| MCP tool returns text only / stdout `console.log` (Challenge C) | Client parse error, missing `structuredContent` | `packages/mcp-audit-server/src/server.ts` | `stdio.test.ts` "every stdout line is a JSON-RPC 2.0 frame", schema assertions |
| `inputSchema: z.object({ dir: z.number() })` | Agent calls fail validation | same | `stdio.test.ts` invalid input → `isError` frame, process keeps serving |
| Removed `res.ok` check (Challenge D) | 401 body treated as data | `apps/web/src/lib/api.ts` | `api.test.ts` 401 / 500 cascades |
| `useEffect(..., [user, username])` | `onAuthStateChanged` re-subscribes per keystroke | `apps/web/src/hooks/useAuthUser.ts` | `AuthDialog.test.tsx` "subscribes ONCE …" |

Procedure: reproduce → ask the AI for a hypothesis → **check it against the failing test, not against its
explanation** → patch → run the one test, then `npm run ci`.

## Phase 3 — Ownership (60 s)

- **Types:** Zod schemas are the source of truth; `z.infer` types; `exactOptionalPropertyTypes` forces honest optionals.
- **Teardown:** `unbind_all()` → `unsubscribe()` → `disconnect()` deferred one tick (Lab 5 AI-04); `AbortController` on every fetch; object URLs revoked.
- **Guards:** Bearer before Multer parses anything; `fileFilter` + magic bytes; MCP tools confined to their root; `applyPatch` only after a human "yes".
- **History:** atomic Conventional Commits per WBS package; failures and their fix commits are in `AI_FAILURE_AUDIT.md`.

## Slide 28 challenge bank → code

| Challenge | Answer in this repo |
|---|---|
| A — upload security (GHSA-qvfw-j98x-7q72) | `multer@2.5.0` (lockfile), `limits { fileSize: 5 MB, files: 1, fields: 0, parts: 1 }`, sync `fileFilter`, `matchesDeclaredType()` on the buffer; tests in `api.test.ts` |
| B — Pusher change-stream race | `prependUnique` / `mergeFeed` + `seen` ref; tests above |
| C — MCP JSON-RPC contract | `outputSchema` + `structuredContent`, stdout purity test, lint bans `console.log` in the server |
| D — 90-second PR audit | `response.ok` (api.ts), stale closure avoided with `useEffectEvent` (usePusherDelta.ts), Zod on `req.body` (schemas.ts) |
