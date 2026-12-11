import { parseAppealDraft } from '@lab5hw/shared/appeal';
import { Bot, Save, TriangleAlert } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useAppDispatch, useAppState } from '../context/appContexts.js';
import { useAuthUser } from '../hooks/useAuthUser.js';
import { useResource } from '../hooks/useResource.js';
import { fetchBanComparison, fetchCaseTimeline, fetchMyAppeals, fetchTelemetry, postAppeal } from '../lib/api.js';
import { currentIdToken } from '../lib/firebase.js';

const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' });
const fmt = (iso) => `${dateTime.format(new Date(iso))} UTC`;

function BanTimeline() {
  const { loading, data, error } = useResource('timeline', fetchCaseTimeline);
  return (
    <section className="case-card" aria-labelledby="timeline-heading">
      <h3 id="timeline-heading">Sample ban timeline</h3>
      {loading && <p className="status-line">Loading timeline…</p>}
      {error && <p className="status-line error" role="alert">Could not load the timeline: {error}</p>}
      {data && (
        <>
          <p className="disclaimer">{data.disclaimer}</p>
          <ol className="timeline">
            {data.events.map((event) => (
              <li key={`${event.at}-${event.type}`} className={`timeline-${event.type}`}>
                <time dateTime={event.at}>{fmt(event.at)}</time>
                <span>{event.detail}</span>
                {event.matchId && <span className="match-id">{event.matchId}</span>}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function verdictText(comparison) {
  if (comparison.verdict === 'handcam-covers-flag') {
    const s = comparison.sampleAtFlag;
    return `The handcam recording covers the flagged moment (${(comparison.offsetMs / 1000).toFixed(2)} s in): ${s.fps} fps, recoil ${s.recoilDeg}°, ${s.badge}.`;
  }
  if (comparison.verdict === 'flag-outside-recording') {
    return `The flag is ${(comparison.offsetMs / 1000).toFixed(1)} s from the start of the recording — outside this 15 s clip.`;
  }
  return 'The sample ban log has no automated flag for this match.';
}

function ReelAnalysis({ clips, reelId, onSelect }) {
  const id = useId();
  const { loading, data, error } = useResource(reelId, (signal) => Promise.all([fetchTelemetry(reelId, signal), fetchBanComparison(reelId, signal)]));
  const [telemetry, comparison] = data ?? [];
  // The card keeps the same structure while loading ("—" values), so its height never jumps (CLS 0).
  const s = telemetry?.summary;
  const v = (value, unit = '') => (s ? `${value}${unit}` : '—');
  return (
    <section className="case-card" aria-labelledby="analysis-heading" aria-busy={loading}>
      <h3 id="analysis-heading">Telemetry vs ban log</h3>
      <label htmlFor={`${id}-reel`}>Reel</label>
      <select id={`${id}-reel`} value={reelId ?? ''} onChange={(e) => onSelect(e.target.value)}>
        {clips.map((clip) => (
          <option key={clip._id} value={clip._id}>
            {clip.title} · {clip.matchId}
          </option>
        ))}
      </select>
      <dl className="case-stats">
        <div><dt>Mean</dt><dd>{v(s?.fpsMean, ' fps')}</dd></div>
        <div><dt>Stability</dt><dd>{v(s?.stabilityPct, '%')}</dd></div>
        <div><dt>Recoil</dt><dd>{s ? `${s.recoilMeanDeg}° (max ${s.recoilMaxDeg}°)` : '—'}</dd></div>
        <div><dt>Desync max</dt><dd>{v(s?.desyncMaxMs, ' ms')}</dd></div>
        <div><dt>Frame Δ p95</dt><dd>{v(s?.frameDeltaP95Ms, ' ms')}</dd></div>
        <div><dt>Badge</dt><dd>{v(s?.badge)}</dd></div>
      </dl>
      {error ? (
        <p className="verdict status-line error" role="alert">Could not load telemetry: {error}</p>
      ) : (
        <p className={`verdict${comparison ? ` verdict-${comparison.verdict}` : ''}`}>{comparison ? verdictText(comparison) : 'Loading telemetry…'}</p>
      )}
    </section>
  );
}

const EMPTY = { title: '', summary: '', points: '' };
const FIELD_ORDER = ['title', 'summary', 'evidencePoints'];

function AppealDraftForm({ clip, authStatus }) {
  const signedIn = authStatus === 'signed-in';
  const dispatch = useAppDispatch();
  const id = useId();
  const refs = { title: useRef(null), summary: useRef(null), evidencePoints: useRef(null) };
  const [values, setValues] = useState(EMPTY);
  const [attempted, setAttempted] = useState(false);
  const [send, setSend] = useState({ pending: false, error: null, saved: false });

  // Derived validation (shared Zod schema, the same one the agent tool and the API use). No effect.
  const evidencePoints = values.points.split('\n').map((p) => p.trim()).filter(Boolean);
  const draft = { reelId: clip?._id ?? '', title: values.title, summary: values.summary, evidencePoints };
  const result = parseAppealDraft(draft);
  const issues = attempted && !result.ok ? result.issues : [];
  const errorFor = (field) => issues.find((issue) => issue.path === field)?.message;

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setSend((s) => ({ ...s, saved: false }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (send.pending) return;
    setAttempted(true);
    if (!result.ok) {
      const first = FIELD_ORDER.find((field) => result.issues.some((issue) => issue.path === field));
      refs[first]?.current?.focus();
      return;
    }
    setSend({ pending: true, error: null, saved: false });
    try {
      await postAppeal({ ...result.data, source: 'human' }, await currentIdToken());
      setValues(EMPTY);
      setAttempted(false);
      setSend({ pending: false, error: null, saved: true });
      dispatch({ type: 'APPEAL_STAGED' });
    } catch (err) {
      setSend({ pending: false, error: err.message, saved: false });
    }
  };

  const field = (name, label, Tag, props = {}) => {
    const error = errorFor(name);
    return (
      <div className="form-field">
        <label htmlFor={`${id}-${name}`}>{label}</label>
        <Tag
          id={`${id}-${name}`}
          ref={refs[name]}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${id}-${name}-error` : undefined}
          disabled={!signedIn}
          {...props}
        />
        {error && (
          <p id={`${id}-${name}-error`} className="field-error">
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <form className="case-card appeal-form" aria-labelledby={`${id}-heading`} noValidate onSubmit={onSubmit}>
      <h3 id={`${id}-heading`}>Draft a community appeal</h3>
      <p className="form-hint">For: {clip ? clip.title : '—'}. The server attaches its own telemetry numbers.</p>
      {field('title', 'Title', 'input', { value: values.title, onChange: set('title') })}
      {field('summary', 'Summary', 'textarea', { value: values.summary, onChange: set('summary'), rows: 3 })}
      {field('evidencePoints', 'Evidence points (one per line)', 'textarea', { value: values.points, onChange: set('points'), rows: 3 })}
      {authStatus === 'signed-out' && <p className="form-hint">Sign in with Google to save a draft.</p>}
      <button type="submit" className="primary" disabled={!signedIn || send.pending}>
        <Save aria-hidden="true" size={18} /> Save draft
      </button>
      {send.saved && <output className="form-ok">Draft saved — it is listed under My drafts.</output>}
      {send.error && (
        <p className="field-error" role="alert">
          Could not save: {send.error}
        </p>
      )}
    </form>
  );
}

function MyAppeals({ uid, version }) {
  const { loading, data, error } = useResource(uid ? `${uid}:${version}` : null, (signal) =>
    currentIdToken().then((token) => fetchMyAppeals(token, signal)),
  );
  return (
    <section className="case-card" aria-labelledby="drafts-heading">
      <h3 id="drafts-heading">My drafts</h3>
      {!uid && <p className="form-hint">Sign in to see your drafts.</p>}
      {loading && <p className="status-line">Loading drafts…</p>}
      {error && <p className="status-line error" role="alert">Could not load drafts: {error}</p>}
      {data?.length === 0 && <p className="form-hint">No drafts yet.</p>}
      {data?.length > 0 && (
        <ul className="draft-list">
          {data.map((appeal) => (
            <li key={appeal._id}>
              <p className="draft-title">
                <strong>{appeal.title}</strong>
                {appeal.source === 'agent' && (
                  <span className="role-badge">
                    <Bot aria-hidden="true" size={14} /> agent-drafted
                  </span>
                )}
              </p>
              <p className="draft-meta">
                {appeal.status} · <time dateTime={appeal.createdAt}>{fmt(appeal.createdAt)}</time> · server snapshot {appeal.metricsSnapshot?.fpsMean} fps{' '}
                {appeal.metricsSnapshot?.badge} · {appeal.metricsSnapshot?.verdict}
              </p>
              {appeal.flags?.length > 0 && (
                <p className="draft-flags">
                  <TriangleAlert aria-hidden="true" size={14} /> Flagged: {appeal.flags.join(', ')}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** HW2 human interface for the same actions the agent tools expose (dual interface, Slide 20). */
export function CaseFile() {
  const { evidenceList, appealsVersion } = useAppState();
  const { status, user } = useAuthUser();
  const [selected, setSelected] = useState(null);
  const reelId = selected ?? evidenceList[0]?._id ?? null; // derived default, no effect
  const clip = evidenceList.find((c) => c._id === reelId);

  return (
    <section className="case-container" aria-labelledby="case-heading">
      <h2 id="case-heading">Case file</h2>
      {/* Fixed-height cards first, cards that grow after loading last: growth only pushes content below. */}
      <div className="case-grid">
        <ReelAnalysis clips={evidenceList} reelId={reelId} onSelect={setSelected} />
        <AppealDraftForm clip={clip} authStatus={status} />
        <BanTimeline />
        <MyAppeals uid={user?.uid ?? null} version={appealsVersion} />
      </div>
    </section>
  );
}
