# Exercise 3.2 — Job-winning web developer skills in 2026, mapped to this repository

Slide 16 groups 2026 hiring signals into "commoditized by AI" and six "high-verification differentiators".
The statistics below are **quoted from Slide 16 as given in the lab**; they were not independently re-verified
for this exercise. What *is* verified is the right-hand column: each differentiator points at code and at a
check that ran (`docs/evidence/`).

| Slide 16 figure | Source cited on the slide |
|---|---|
| −19 % entry-level (ages 22–25) hiring in AI-exposed software roles | Stanford Digital Economy Lab, Aug 2026 |
| 69.3 % of developers often meet plausible-but-incorrect AI code | Stack Overflow Developer Survey 2026 |
| 48 % of tech leads trust AI-authored PRs only with automated tests | slide text |

## What is commoditized — and how this lab avoids stopping there

| Commoditized | Where this lab goes past it |
|---|---|
| Untyped CRUD endpoints | Zod at every boundary (`apps/api/src/schemas.ts`, `apps/web/src/types/*.ts`), magic-byte checks, identity only from the verified token |
| "Vibe coding" (accepting plausible output) | `AI_FAILURE_AUDIT.md` — 11 real defects, three of them High, each caught by a test, gate or review rather than by reading |
| Basic `useEffect` boilerplate | Effect-free derived state, `useEffectEvent` for socket callbacks, pure updaters (AI-06) |

## The six differentiators → evidence in this repo

| # | Differentiator (Slide 16) | Concrete artefact | Proof that it works |
|---|---|---|---|
| 1 | Strict typing & runtime schemas | `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`); `PostSchema`, `SignRequestSchema`, MCP `inputSchema`/`outputSchema` | `npm run typecheck` 0 errors; `schemas.test.ts`; malformed socket payloads dropped (`useSocialFeed.test.tsx`) |
| 2 | Modern component architecture | React 19 `createRoot`, native `<dialog>`, `useId`, `useEffectEvent`; Vite 8 | `main.test.tsx`; 0 console warnings in E2E |
| 3 | Robust backend & security | Express 5 async errors, Mongoose 8, presigned SigV4 PUT (120 s, content-type + length bound), Multer 2.5 + magic bytes, Bearer guard, CORS allow-list, 127.0.0.1-bound MCP with Origin 403 | `api-guards.json` 11/11; `storage.test.ts` (expired / tampered / wrong type → 403); `mcp-http-security.json` |
| 4 | Automated CI/CD & observability | `.github/workflows/lab6-exercise-ci.yml`: tsc → ESLint → Vitest → build + bundle leak check → Playwright; Lighthouse + in-page Web Vitals | `docs/evidence/ci/local-ci.log` (103 Vitest + 13 Playwright tests, exit 0); Lighthouse 100/100/100/100, CLS 0 |
| 5 | AI verification discipline | `AGENTS.md`, `AI_FAILURE_AUDIT.md`, Slide 29 scan, bug-reproduction tests (AI-01, AI-03, AI-04) | `top5-hallucination-scan.txt`; every audit entry names its fix commit |
| 6 | MCP tooling & accessibility | MCP v2 server (`check_env_leaks`, `audit_wcag_buttons`), bounded `ToolLoopAgent`, Playwright MCP snapshot; WCAG 2.2 AA feed | `mcp-tool-results.json` (planted defects → `isError: true`); `playwright-mcp-report.json` 0 unnamed buttons/images; 44 px targets |

## Interview preparation checklist (AI-assisted coding rounds)

- Explain the upload boundary without notes (see `docs/live-defense.md`, Phase 1).
- When an AI proposes a fix, ask: *what test would fail before and pass after?* — then write it first.
- Read AI output for the five recurring traps: deprecated APIs from training data (Zod 3 forms, MCP v1, AI SDK 5 `response.messages`), unchecked `response.ok`, side effects in pure functions, tests derived from the implementation, numbers that were never measured.
- Keep one command that proves the repo is healthy: `npm run ci`.
