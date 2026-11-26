import SwipeDeck from './deck/SwipeDeck.jsx';
import { useProfiles } from './deck/useProfiles.js';

function DeckSkeleton() {
  // Same box as a real card (4:5 photo + body) so the swap causes no layout shift.
  return (
    <section className="deck-layout" aria-busy="true" aria-live="polite" aria-label="Loading profiles">
      <section className="deck-column">
        <span className="swipe-card skeleton-card" />
      </section>
    </section>
  );
}

export default function App() {
  const { data, loading, error, retry } = useProfiles();

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <p className="brand">Lab 4 · HW2</p>
        <p className="tagline">React 19 · Express 5 · Mongoose 8</p>
      </header>
      <main id="main-content" className="page" tabIndex={-1}>
        <h1>Hẹn Hò Nhưng Không Yêu — Swipe Deck</h1>
        {loading ? (
          <DeckSkeleton />
        ) : error ? (
          <p role="alert" className="error">
            Could not load profiles ({error}).{' '}
            <button type="button" onClick={retry}>
              Retry
            </button>
          </p>
        ) : (
          <SwipeDeck profiles={data} />
        )}
      </main>
    </>
  );
}
