# Lab 4 — Homework (HW1, HW2, HW3)

See `TASK_DECOMPOSITION.md` (WBS), `project-rules.md` (contracts), `AI_FAILURE_AUDIT.md` (verified AI defects) and `24520511_NguyenVuHieu.pdf` (evidence report).

| Folder | Assignment | Client | API |
|---|---|---|---|
| `hw1-photo-gallery/` | Multi-route Photo & Evidence Gallery (deep links, `<dialog>` lightbox) | :5173 | — |
| `hw2-swipe-deck/` | Card-swipe deck "Hẹn Hò Nhưng Không Yêu" (LIFO undo, derived score) | :5174 | :3001 |
| `hw3-appeal-tribunal/` | Fair-Play Appeal Tribunal (`/dossier/:playerID`, context form, SLA timer) | :5175 | :3002 |
| `shared/` | `appealRules.js` — validation used by both the HW3 client and server | | |

## Run

```bash
npm install            # in every client/ and server/ folder (and hw1-photo-gallery/)

# API with a real MongoDB
cp .env.example .env   # inside hw2-swipe-deck/server or hw3-appeal-tribunal/server, set MONGODB_URI
npm run seed && npm start

# …or without installing MongoDB (in-memory, seeded, data lost on exit)
npm run dev:memory

# Client
npm run dev
```

The servers refuse to start without `MONGODB_URI` (`Error: MONGODB_URI missing`).

## Verify

```bash
npm test && npm run lint && npm run build     # every package
python scripts/generate-images.py             # regenerate gallery photos / avatars
node scripts/evidence-homework.mjs            # screenshots + Lighthouse → docs/evidence (needs Chrome)
node scripts/build-report.mjs                 # → 24520511_NguyenVuHieu.pdf
```

| Package | Tests |
|---|---|
| hw1-photo-gallery | 21 |
| hw2-swipe-deck/client · server | 35 · 16 |
| hw3-appeal-tribunal/client · server | 62 · 12 |
