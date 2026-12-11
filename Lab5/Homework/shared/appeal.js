import { z } from 'zod';
import { sanitizeText } from './sanitize.js';

// HW2 — one schema for the human form, the WebMCP tool inputSchema and the API.
export const APPEAL_LIMITS = {
  title: { min: 8, max: 120 },
  summary: { min: 20, max: 1000 },
  point: { min: 3, max: 200 },
  points: { min: 1, max: 5 },
};

const text = (name, { min, max }) =>
  z
    .string({ error: `${name} must be text` })
    .min(min, `${name} must be at least ${min} characters`)
    .max(max, `${name} must be at most ${max} characters`);

export const reelIdSchema = z.string({ error: 'reelId must be text' }).regex(/^[a-f\d]{24}$/i, 'reelId must be a 24-character hex id');

/** What a person (or an agent) may write. Numbers are never part of it — the server computes them. */
export const appealBodySchema = z.strictObject({
  title: text('Title', APPEAL_LIMITS.title),
  summary: text('Summary', APPEAL_LIMITS.summary),
  evidencePoints: z
    .array(text('Each evidence point', APPEAL_LIMITS.point), { error: 'evidencePoints must be a list' })
    .min(APPEAL_LIMITS.points.min, `Add at least ${APPEAL_LIMITS.points.min} evidence point`)
    .max(APPEAL_LIMITS.points.max, `At most ${APPEAL_LIMITS.points.max} evidence points`),
});

export const appealDraftSchema = z.strictObject({ reelId: reelIdSchema, ...appealBodySchema.shape });

/** Slide 31 tool input shape: `{ reelId, verifiedData }`. */
export const agentAppealInputSchema = z.strictObject({ reelId: reelIdSchema, verifiedData: appealBodySchema });

const { $schema: _ignored, ...agentJson } = z.toJSONSchema(agentAppealInputSchema);
/** JSON Schema for `registerTool({ inputSchema })`, generated — never hand-copied. */
export const agentAppealJsonSchema = agentJson;

const cleanList = (value) => (Array.isArray(value) ? value.map((item) => (typeof item === 'string' ? sanitizeText(item) : item)) : value);
const cleanString = (value) => (typeof value === 'string' ? sanitizeText(value) : value);

/** Sanitises the free-text fields (only when they are strings, so the schema still reports type errors). */
export function sanitizeAppealBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  const out = { ...body };
  if ('title' in out) out.title = cleanString(out.title);
  if ('summary' in out) out.summary = cleanString(out.summary);
  if ('evidencePoints' in out) out.evidencePoints = cleanList(out.evidencePoints);
  return out;
}

const toIssues = (error) => error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));

/**
 * Sanitise first, then validate, so limits count the text that will actually be stored.
 * @returns {{ ok: true, data: z.infer<typeof appealDraftSchema> } | { ok: false, issues: { path: string, message: string }[] }}
 */
export function parseAppealDraft(raw) {
  const result = appealDraftSchema.safeParse(sanitizeAppealBody(raw));
  return result.success ? { ok: true, data: result.data } : { ok: false, issues: toIssues(result.error) };
}

/** Same as parseAppealDraft for the agent shape `{ reelId, verifiedData }`. */
export function parseAgentAppeal(raw) {
  const cleaned = raw && typeof raw === 'object' ? { ...raw, verifiedData: sanitizeAppealBody(raw.verifiedData) } : raw;
  const result = agentAppealInputSchema.safeParse(cleaned);
  return result.success ? { ok: true, data: result.data } : { ok: false, issues: toIssues(result.error) };
}
