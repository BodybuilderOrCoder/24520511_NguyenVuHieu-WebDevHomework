import { Link, Outlet, useParams } from 'react-router';
import { useFetchJson } from '../hooks/useFetchJson.js';

/** Loads one dossier for `:playerID` (abortable) and hands it to the child route via Outlet context. */
export default function DossierRoute() {
  const { playerID } = useParams();
  const { data, error, status, loading, retry } = useFetchJson(`/api/dossiers/${encodeURIComponent(playerID)}`);

  if (loading) {
    return <article className="panel panel-skeleton" aria-busy="true" aria-label="Loading dossier" />;
  }

  if (status === 404) {
    return (
      <section className="panel" role="alert">
        <p>
          <strong>404</strong> — No dossier for player "{playerID}".
        </p>
        <p>
          <Link to="/dossier">Back to the matrix</Link>
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <p role="alert" className="error">
        Could not load the dossier ({error}).{' '}
        <button type="button" onClick={retry}>
          Retry
        </button>
      </p>
    );
  }

  return <Outlet context={{ dossier: data }} />;
}
