import { NavLink, Outlet } from 'react-router';
import { useFetchJson } from '../hooks/useFetchJson.js';

const navClass = ({ isActive }) => (isActive ? 'side-link active' : 'side-link');

/** Master-detail layout: the sidebar is built from GET /api/dossiers, the detail renders in <Outlet />. */
export default function DossierLayout() {
  const list = useFetchJson('/api/dossiers');

  return (
    <section className="master-detail">
      <nav className="sidebar" aria-label="Dossiers">
        <ul>
          <li>
            <NavLink to="/dossier" end className={navClass}>
              Disproportionality matrix
            </NavLink>
          </li>
          {list.loading && <li className="side-skeleton" aria-hidden="true" />}
          {list.data?.map((dossier) => (
            <li key={dossier.playerID}>
              <NavLink to={`/dossier/${dossier.playerID}`} className={navClass}>
                {dossier.displayName}
              </NavLink>
            </li>
          ))}
        </ul>
        {list.error && (
          <output className="side-error">
            Player list unavailable ({list.error}).{' '}
            <button type="button" className="link-button" onClick={list.retry}>
              Reload list
            </button>
          </output>
        )}
      </nav>
      <section className="detail">
        <Outlet context={{ list }} />
      </section>
    </section>
  );
}
