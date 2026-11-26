import { Link, useOutletContext } from 'react-router';
import AppealForm from '../form/AppealForm.jsx';
import { useAppealSlaTimer } from '../hooks/useAppealSlaTimer.js';
import { useServerClockOffset } from '../hooks/useServerClockOffset.js';
import { formatDateTime } from './format.js';

const pad = (n) => String(n).padStart(2, '0');
const HOUR = 3_600_000;

/** Milestones only — announcing every second would flood screen readers. */
function milestone({ isExpired, remainingMs }) {
  if (isExpired) return 'The appeal window has closed.';
  if (remainingMs <= 10 * 60_000) return 'Less than 10 minutes left to appeal.';
  if (remainingMs <= HOUR) return 'Less than 1 hour left to appeal.';
  return '';
}

export default function AppealPage() {
  const { dossier } = useOutletContext();
  const offsetMs = useServerClockOffset();
  const timer = useAppealSlaTimer(dossier.appealDeadline, offsetMs);

  return (
    <article className="panel" aria-labelledby="appeal-title">
      <h2 id="appeal-title">Appeal — {dossier.displayName}</h2>
      <p className="muted">
        Sanction: {dossier.sanction.type}, {dossier.sanction.durationDays} days.{' '}
        <Link to="..">Back to the dossier</Link>
      </p>

      <section className={timer.isExpired ? 'sla sla-expired' : 'sla'} aria-label="Appeal window">
        <p role="timer" className="sla-clock">
          {timer.isExpired
            ? 'Appeal window closed'
            : `${timer.days}d ${pad(timer.hours)}:${pad(timer.minutes)}:${pad(timer.seconds)} left`}
        </p>
        <p className="muted">
          Deadline <time dateTime={dossier.appealDeadline}>{formatDateTime(dossier.appealDeadline)}</time> (synced with
          the server clock)
        </p>
        <p className="visually-hidden" aria-live="polite">
          {milestone(timer)}
        </p>
      </section>

      {/* key: a fresh form per player, so values never leak between dossiers. */}
      <AppealForm key={dossier.playerID} dossier={dossier} expired={timer.isExpired} />
    </article>
  );
}
