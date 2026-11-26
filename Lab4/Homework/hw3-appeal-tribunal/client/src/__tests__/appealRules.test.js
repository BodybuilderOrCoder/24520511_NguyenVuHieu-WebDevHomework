import { normalizeAppeal, OUTCOMES, REASON_MIN, validateAppeal } from '@shared/appealRules.js';

const VALID = {
  contactEmail: 'himass.appeals@example.com',
  reason: 'The chat messages were quoted without context; the referee report confirms no warning was issued.',
  evidenceUrl: 'https://evidence.example.org/himass/full-chat-log',
  requestedOutcome: 'overturn',
  proposedDurationDays: '',
  agreeTerms: true,
};
const ctx = { sanctionDays: 30 };

describe('validateAppeal (shared client/server rules)', () => {
  it('accepts a complete, valid appeal', () => {
    expect(validateAppeal(VALID, ctx)).toEqual({});
  });

  it('reports every required field on an empty form', () => {
    expect(Object.keys(validateAppeal({}, ctx)).sort()).toEqual(
      ['agreeTerms', 'contactEmail', 'evidenceUrl', 'reason', 'requestedOutcome'].sort()
    );
  });

  it.each(['', 'himass', 'a@b', 'a b@c.com'])('rejects email %j', (contactEmail) => {
    expect(validateAppeal({ ...VALID, contactEmail }, ctx).contactEmail).toBeDefined();
  });

  it(`requires at least ${REASON_MIN} characters of reason (trimmed)`, () => {
    expect(validateAppeal({ ...VALID, reason: 'x'.repeat(REASON_MIN - 1) }, ctx).reason).toMatch(/50/);
    expect(validateAppeal({ ...VALID, reason: `   ${'x'.repeat(REASON_MIN - 1)}   ` }, ctx).reason).toBeDefined();
    expect(validateAppeal({ ...VALID, reason: 'x'.repeat(REASON_MIN) }, ctx).reason).toBeUndefined();
  });

  it.each(['not a url', 'ftp://files.example.org/a', 'javascript:alert(1)'])('rejects evidence URL %j', (evidenceUrl) => {
    expect(validateAppeal({ ...VALID, evidenceUrl }, ctx).evidenceUrl).toBeDefined();
  });

  it('only accepts the outcome enum', () => {
    expect(OUTCOMES).toEqual(['overturn', 'reduce', 'clarify']);
    expect(validateAppeal({ ...VALID, requestedOutcome: 'pardon' }, ctx).requestedOutcome).toBeDefined();
  });

  it('agreeTerms must be exactly true (not the string "true")', () => {
    expect(validateAppeal({ ...VALID, agreeTerms: false }, ctx).agreeTerms).toBeDefined();
    expect(validateAppeal({ ...VALID, agreeTerms: 'true' }, ctx).agreeTerms).toBeDefined();
  });

  describe('cross-field: reduce ⇒ 0 ≤ proposedDurationDays < sanction days', () => {
    const reduce = (proposedDurationDays) => validateAppeal({ ...VALID, requestedOutcome: 'reduce', proposedDurationDays }, ctx);

    it.each(['', '30', '45', '-1', '2.5', 'ten'])('rejects %j when the sanction is 30 days', (value) => {
      expect(reduce(value).proposedDurationDays).toBeDefined();
    });

    it.each(['0', '7', '29', 29])('accepts %j', (value) => {
      expect(reduce(value).proposedDurationDays).toBeUndefined();
    });

    it('ignores proposedDurationDays for other outcomes', () => {
      expect(validateAppeal({ ...VALID, proposedDurationDays: '999' }, ctx)).toEqual({});
    });

    it('uses the sanction from the context, so the limit follows the dossier', () => {
      expect(validateAppeal({ ...VALID, requestedOutcome: 'reduce', proposedDurationDays: '20' }, { sanctionDays: 14 }).proposedDurationDays).toMatch(/14/);
    });
  });
});

describe('normalizeAppeal', () => {
  it('trims strings, converts days to a number and drops unknown keys', () => {
    expect(
      normalizeAppeal({ ...VALID, contactEmail: '  a@b.co ', requestedOutcome: 'reduce', proposedDurationDays: '7', isAdmin: true })
    ).toEqual({
      contactEmail: 'a@b.co',
      reason: VALID.reason,
      evidenceUrl: VALID.evidenceUrl,
      requestedOutcome: 'reduce',
      proposedDurationDays: 7,
      agreeTerms: true,
    });
  });

  it('stores proposedDurationDays as null unless the outcome is reduce', () => {
    expect(normalizeAppeal({ ...VALID, proposedDurationDays: '5' }).proposedDurationDays).toBeNull();
  });
});
