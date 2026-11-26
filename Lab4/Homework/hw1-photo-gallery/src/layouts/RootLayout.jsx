import { NavLink, Outlet } from 'react-router';

const navClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link');

const links = [
  { to: '/gallery', label: 'Gallery' },
  { to: '/about', label: 'About' },
];

export default function RootLayout() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <p className="brand">Lab 4 · HW1</p>
        <nav aria-label="Main">
          <ul className="nav-list">
            {links.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to} className={navClass}>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main-content" className="page" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>Illustrations generated for this coursework · React 19 + React Router v7</p>
      </footer>
    </>
  );
}
