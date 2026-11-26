/**
 * Appeal validation rules shared by the React form (HW3 client) and POST /api/appeals (HW3 server).
 * One module → validation parity: the same input always produces the same errors on both sides.
 * Pure functions only — no DOM, no Node APIs.
 */

export const OUTCOMES = ['overturn', 'reduce', 'clarify'];

export const OUTCOME_LABELS = {
  overturn: 'Overturn the sanction',
  reduce: 'Reduce the ban length',
  clarify: 'Clarify the ruling',
};

export const REASON_MIN = 50;
export const REASON_MAX = 2000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const WHOLE_NUMBER = /^\d+$/;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * @param {Record<string, unknown>} values  raw form values (strings + boolean checkbox) or a JSON body
 * @param {{ sanctionDays: number }} context  the dossier being appealed — needed by the cross-field rule
 * @returns {Partial<Record<'contactEmail'|'reason'|'evidenceUrl'|'requestedOutcome'|'proposedDurationDays'|'agreeTerms', string>>}
 */
export function validateAppeal(values, { sanctionDays }) {
  const errors = {};
  const email = text(values.contactEmail);
  const reason = text(values.reason);
  const evidenceUrl = text(values.evidenceUrl);

  if (!EMAIL_PATTERN.test(email)) {
    errors.contactEmail = 'Enter a valid email address.';
  }

  if (reason.length < REASON_MIN) {
    errors.reason = `Explain the appeal in at least ${REASON_MIN} characters (${reason.length}/${REASON_MIN}).`;
  } else if (reason.length > REASON_MAX) {
    errors.reason = `Keep the reason under ${REASON_MAX} characters.`;
  }

  if (!isHttpUrl(evidenceUrl)) {
    errors.evidenceUrl = 'Enter a full http(s) link to your evidence.';
  }

  if (!OUTCOMES.includes(values.requestedOutcome)) {
    errors.requestedOutcome = 'Choose the outcome you are asking for.';
  }

  // Cross-field rule: a reduction must be shorter than the current sanction.
  if (values.requestedOutcome === 'reduce') {
    const days = String(values.proposedDurationDays ?? '').trim();
    if (!WHOLE_NUMBER.test(days) || Number(days) >= sanctionDays) {
      errors.proposedDurationDays = `Enter a whole number of days less than ${sanctionDays} (the current ban).`;
    }
  }

  if (values.agreeTerms !== true) {
    errors.agreeTerms = 'You must confirm the statement is truthful.';
  }

  return errors;
}

/** Picks the contract fields only and converts them to their stored types. Call after validateAppeal. */
export function normalizeAppeal(values) {
  const reduce = values.requestedOutcome === 'reduce';
  return {
    contactEmail: text(values.contactEmail),
    reason: text(values.reason),
    evidenceUrl: text(values.evidenceUrl),
    requestedOutcome: values.requestedOutcome,
    proposedDurationDays: reduce ? Number(String(values.proposedDurationDays).trim()) : null,
    agreeTerms: values.agreeTerms === true,
  };
}
