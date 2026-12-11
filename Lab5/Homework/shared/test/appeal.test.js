import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentAppealJsonSchema, agentAppealInputSchema, APPEAL_LIMITS, parseAppealDraft } from '../appeal.js';

const reelId = '0123456789abcdef01234567';
const good = {
  reelId,
  title: 'Handcam covers the flagged spray',
  summary: 'The handcam POV shows steady 60 fps and normal recoil at the flagged moment.',
  evidencePoints: ['Stable 60 fps', 'Recoil within regional baseline'],
};

test('a valid draft parses and comes back sanitised', () => {
  const result = parseAppealDraft({ ...good, title: ` ${good.title}​ ` });
  assert.equal(result.ok, true);
  assert.equal(result.data.title, good.title);
});

test('length limits apply after sanitising (zero-width padding does not count)', () => {
  const result = parseAppealDraft({ ...good, title: `abc​​​​​​` });
  assert.equal(result.ok, false);
  assert.deepEqual(result.issues.map((i) => i.path), ['title']);
  assert.match(result.issues[0].message, new RegExp(`at least ${APPEAL_LIMITS.title.min}`));
});

test('unknown keys, bad ids and too many points are rejected with readable issues', () => {
  const result = parseAppealDraft({ ...good, reelId: 'nope', evidencePoints: Array(6).fill('point'), endorsements: 999 });
  assert.equal(result.ok, false);
  const paths = result.issues.map((i) => i.path).sort();
  assert.deepEqual(paths, ['', 'evidencePoints', 'reelId']);
});

test('agent input is { reelId, verifiedData } and strict', () => {
  const { reelId: id, ...body } = good;
  assert.equal(agentAppealInputSchema.safeParse({ reelId: id, verifiedData: body }).success, true);
  assert.equal(agentAppealInputSchema.safeParse({ reelId: id, verifiedData: { ...body, fpsMean: 60 } }).success, false);
});

test('JSON Schema for WebMCP inputSchema is generated from the same Zod schema', () => {
  assert.equal(agentAppealJsonSchema.type, 'object');
  assert.equal(agentAppealJsonSchema.additionalProperties, false);
  assert.deepEqual(agentAppealJsonSchema.required.sort(), ['reelId', 'verifiedData']);
  const verified = agentAppealJsonSchema.properties.verifiedData;
  assert.equal(verified.additionalProperties, false);
  assert.equal(verified.properties.evidencePoints.maxItems, APPEAL_LIMITS.points.max);
  assert.equal(agentAppealJsonSchema.$schema, undefined);
});
