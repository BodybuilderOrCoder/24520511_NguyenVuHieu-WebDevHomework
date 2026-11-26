const LABELS = {
  id: 'Appeal ID',
  playerID: 'Player',
  status: 'Status',
  contactEmail: 'Contact email',
  requestedOutcome: 'Requested outcome',
  proposedDurationDays: 'Proposed ban (days)',
  evidenceUrl: 'Evidence',
  reason: 'Reason',
  createdAt: 'Received at',
};

/** Inspector for the appeal the server accepted — one <dt>/<dd> pair per field. */
export default function ShowData({ data = {} }) {
  const rows = Object.entries(LABELS).filter(([key]) => data[key] !== undefined && data[key] !== null);
  return (
    <section className="inspector" aria-labelledby="inspector-title">
      <h3 id="inspector-title">Appeal received</h3>
      <dl className="data-list" data-testid="show-data">
        {rows.map(([key, label]) => (
          <div key={key} className="data-row">
            <dt>{label}</dt>
            <dd>{String(data[key])}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
