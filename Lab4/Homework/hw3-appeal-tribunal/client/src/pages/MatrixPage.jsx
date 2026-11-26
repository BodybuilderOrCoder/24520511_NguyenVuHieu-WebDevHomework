import { useMemo } from 'react';
import { Link, useOutletContext } from 'react-router';
import { computeMatrix, DISPROPORTION_FACTOR } from '../dossier/matrix.js';

const fixed = (n, digits = 2) => (Number.isFinite(n) ? n.toFixed(digits) : '∞');
const percent = (n) => (Number.isFinite(n) ? `${n > 0 ? '+' : ''}${Math.round(n * 100)}%` : '∞');

export default function MatrixPage() {
  const { list } = useOutletContext();
  // Derived from the fetched dossiers during render (memoised: it only changes when the list does).
  const rows = useMemo(() => (list.data ? computeMatrix(list.data) : []), [list.data]);

  return (
    <article className="panel">
      <h2>Disproportionality matrix</h2>
      <p className="muted">
        Days of ban per severity point, compared with the median of all players. A sanction is flagged when it is more
        than {DISPROPORTION_FACTOR}× the median.
      </p>
      {list.loading && <span className="table-skeleton" aria-hidden="true" />}
      {list.error && (
        <p role="alert" className="error">
          Could not load the dossiers ({list.error}).{' '}
          <button type="button" onClick={list.retry}>
            Retry
          </button>
        </p>
      )}
      {list.data && (
        <figure className="table-scroll">
          <table className="matrix">
            <caption>Disproportionality matrix — sanction days per severity point</caption>
            <thead>
              <tr>
                <th scope="col">Player</th>
                <th scope="col">Total severity</th>
                <th scope="col">Ban (days)</th>
                <th scope="col">Days / point</th>
                <th scope="col">vs median</th>
                <th scope="col">Assessment</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.playerID} className={row.disproportionate ? 'flagged' : undefined}>
                  <th scope="row">
                    <Link to={`/dossier/${row.playerID}`}>{row.displayName}</Link>
                  </th>
                  <td data-label="Total severity">{row.totalSeverity}</td>
                  <td data-label="Ban (days)">{row.sanctionDays}</td>
                  <td data-label="Days / point">{fixed(row.ratio)}</td>
                  <td data-label="vs median">{percent(row.deviation)}</td>
                  <td data-label="Assessment">
                    <span className={row.disproportionate ? 'tag tag-danger' : 'tag tag-ok'}>
                      {row.disproportionate ? '⚠ Disproportionate' : '✓ Within range'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      )}
    </article>
  );
}
