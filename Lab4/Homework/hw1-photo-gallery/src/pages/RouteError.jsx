import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

/** errorElement: catches render/loader errors anywhere below the root route. */
export default function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unknown error';

  return (
    <main id="main-content" className="page">
      <section className="notice" role="alert" aria-labelledby="route-error-title">
        <h1 id="route-error-title">Something went wrong</h1>
        <p>{message}</p>
        <p>
          <Link to="/gallery">Back to the gallery</Link>
        </p>
      </section>
    </main>
  );
}
