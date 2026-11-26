import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

/** errorElement: catches render errors anywhere below the root route. */
export default function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unknown error';

  return (
    <main id="main-content" className="page">
      <h1>Esports Fair-Play Appeal Tribunal</h1>
      <section className="panel" role="alert">
        <h2>Something went wrong</h2>
        <p>{message}</p>
        <p>
          <Link to="/dossier">Back to the dossiers</Link>
        </p>
      </section>
    </main>
  );
}
