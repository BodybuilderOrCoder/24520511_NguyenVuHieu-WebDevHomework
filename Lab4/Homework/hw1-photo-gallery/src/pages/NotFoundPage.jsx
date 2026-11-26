import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <section className="notice" role="alert" aria-labelledby="not-found-title">
      <h1 id="not-found-title">404 — Page not found</h1>
      <p>This address does not match any page of the gallery.</p>
      <p>
        <Link to="/gallery">Back to the gallery</Link>
      </p>
    </section>
  );
}
