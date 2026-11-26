import { Outlet } from 'react-router';

export default function AppLayout() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <p className="brand">Lab 4 · HW3</p>
        <h1>Esports Fair-Play Appeal Tribunal</h1>
      </header>
      <main id="main-content" className="page" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>Simulated case data for Lab 4 coursework — not real rulings or real sanctions.</p>
      </footer>
    </>
  );
}
