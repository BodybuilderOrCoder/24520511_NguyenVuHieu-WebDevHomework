import { useState } from 'react';
import { normalizeAppeal, OUTCOME_LABELS, OUTCOMES, REASON_MIN, validateAppeal } from '@shared/appealRules.js';
import { postAppeal } from '../api.js';
import { FormContext } from './FormContext.js';
import InputField from './InputField.jsx';
import ShowData from './ShowData.jsx';
import './form.css';

const INITIAL_VALUES = {
  contactEmail: '',
  reason: '',
  evidenceUrl: '',
  requestedOutcome: '',
  proposedDurationDays: '',
  agreeTerms: false,
};
const FIELD_ORDER = Object.keys(INITIAL_VALUES);
const OUTCOME_OPTIONS = OUTCOMES.map((value) => ({ value, label: OUTCOME_LABELS[value] }));

function focusFirst(form, errors) {
  const first = FIELD_ORDER.find((field) => errors[field]);
  if (first) form.elements.namedItem(first)?.focus();
}

/**
 * Context-driven appeal form. Validation is derived synchronously during render from the shared
 * rules — no effect hooks anywhere in the form tree. Errors show after blur or after the first submit.
 *
 * @param {{ dossier: { playerID: string, sanction: { durationDays: number } }, expired?: boolean }} props
 */
export default function AppealForm({ dossier, expired = false }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [touched, setTouched] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | submitting | success | closed
  const [submitError, setSubmitError] = useState(null);
  const [submitted, setSubmitted] = useState(null);

  // ── Derived during render ─────────────────────────────────────────────
  const sanctionDays = dossier.sanction.durationDays;
  const clientErrors = validateAppeal(values, { sanctionDays });
  const isValid = Object.keys(clientErrors).length === 0;
  const visibleErrors = {};
  for (const field of FIELD_ORDER) {
    if (serverErrors[field]) visibleErrors[field] = serverErrors[field];
    else if (clientErrors[field] && (submitAttempted || touched[field])) visibleErrors[field] = clientErrors[field];
  }
  const locked = expired || status === 'closed';

  function handleChange(event) {
    const { name, type, value, checked } = event.target;
    setValues((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    // A server error describes the old value — drop it once the user edits that field.
    setServerErrors((prev) => {
      if (!(name in prev)) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  function handleBlur(event) {
    const { name } = event.target;
    setTouched((prev) => (prev[name] ? prev : { ...prev, [name]: true }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (locked || status === 'submitting') return; // double-submit guard
    const form = event.currentTarget;
    setSubmitAttempted(true);
    setSubmitError(null);

    if (!isValid) {
      focusFirst(form, clientErrors);
      return;
    }

    setStatus('submitting');
    try {
      const saved = await postAppeal({ playerID: dossier.playerID, ...normalizeAppeal(values) });
      setSubmitted(saved);
      setStatus('success');
    } catch (err) {
      if (err.status === 400 && err.body?.errors) {
        setServerErrors(err.body.errors);
        setStatus('idle');
        focusFirst(form, err.body.errors);
      } else if (err.status === 409) {
        setStatus('closed');
        setSubmitError(err.message);
      } else {
        setStatus('idle');
        setSubmitError(`Could not submit the appeal: ${err.message}. Please try again.`);
      }
    }
  }

  if (status === 'success' && submitted) {
    return <ShowData data={submitted} />;
  }

  return (
    <FormContext.Provider value={{ values, errors: visibleErrors, handleChange, handleBlur }}>
      <form className="appeal-form" noValidate onSubmit={handleSubmit}>
        <fieldset disabled={locked} className="appeal-fieldset">
          <legend>Appeal details</legend>
          <InputField label="Contact email" name="contactEmail" type="email" autoComplete="email" required />
          <InputField
            label="Reason for appeal"
            name="reason"
            as="textarea"
            rows={5}
            required
            hint={`At least ${REASON_MIN} characters — ${values.reason.trim().length} so far.`}
          />
          <InputField
            label="Evidence URL"
            name="evidenceUrl"
            type="url"
            inputMode="url"
            required
            hint="A full https:// link to a VOD, log or screenshot."
          />
          <InputField label="Requested outcome" name="requestedOutcome" as="select" options={OUTCOME_OPTIONS} required />
          {values.requestedOutcome === 'reduce' && (
            <InputField
              label="Proposed ban length (days)"
              name="proposedDurationDays"
              inputMode="numeric"
              required
              hint={`Current ban: ${sanctionDays} days.`}
            />
          )}
          <InputField label="I confirm this statement is truthful and complete" name="agreeTerms" type="checkbox" />
          <p>
            <button type="submit">{status === 'submitting' ? 'Submitting…' : 'Submit appeal'}</button>
          </p>
        </fieldset>
        {submitError && (
          <p role="alert" className="form-error">
            {submitError}
          </p>
        )}
      </form>
    </FormContext.Provider>
  );
}
