import { Link, useOutletContext } from 'react-router';
import { formatDateTime, totalSeverity } from './format.js';

export default function DossierDetail() {
  const { dossier } = useOutletContext();

  return (
    <article className="panel" aria-labelledby="dossier-title">
      <h2 id="dossier-title">{dossier.displayName}</h2>
      <dl className="facts" data-testid="dossier-facts">
        <dt>Player ID</dt>
        <dd>
          <code>{dossier.playerID}</code>
        </dd>
        <dt>Team</dt>
        <dd>{dossier.team}</dd>
        <dt>Sanction</dt>
        <dd>
          {dossier.sanction.type} · {dossier.sanction.durationDays} days
        </dd>
        <dt>Issued</dt>
        <dd>
          <time dateTime={dossier.sanction.issuedAt}>{formatDateTime(dossier.sanction.issuedAt)}</time>
        </dd>
        <dt>Appeal deadline</dt>
        <dd>
          <time dateTime={dossier.appealDeadline}>{formatDateTime(dossier.appealDeadline)}</time>
        </dd>
        <dt>Total severity</dt>
        <dd>{totalSeverity(dossier)} points</dd>
      </dl>

      <h3>Violations</h3>
      <ol className="violations">
        {dossier.violations.map((v) => (
          <li key={v.evidenceUrl}>
            <span>{v.type}</span>
            <span className="severity">Severity {v.severity}/5</span>
            <a href={v.evidenceUrl} rel="noreferrer noopener" target="_blank">
              Evidence<span className="visually-hidden"> for {v.type} (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ol>

      <p>
        <Link className="button-link" to="appeal">
          File an appeal for {dossier.displayName}
        </Link>
      </p>
    </article>
  );
}
