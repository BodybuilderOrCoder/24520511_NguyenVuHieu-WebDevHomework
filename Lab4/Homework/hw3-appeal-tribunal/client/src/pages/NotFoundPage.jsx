import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <section className="panel" role="alert" aria-labelledby="not-found-title">
      <h2 id="not-found-title">404 — Page not found</h2>
      <p>This address does not match any page of the tribunal.</p>
      <p>
        <Link to="/dossier">Go to the dossiers</Link>
      </p>
    </section>
  );
}
