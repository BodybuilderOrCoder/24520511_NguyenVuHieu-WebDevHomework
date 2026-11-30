import { ChartNoAxesColumn, Clapperboard, MessagesSquare } from 'lucide-react';
import { EvidenceGrid } from './components/EvidenceGrid.jsx';
import { ReelsFeed } from './components/ReelsFeed.jsx';
import { ThemeToggle } from './components/ThemeToggle.jsx';
import { useAppDispatch, useAppState } from './context/appContexts.js';
import { useEvidenceFeed } from './hooks/useEvidenceFeed.js';

const TAB_LIST = [
  { id: 'evidence', label: 'Evidence', Icon: ChartNoAxesColumn },
  { id: 'reels', label: 'Reels', Icon: Clapperboard },
  { id: 'chat', label: 'Chat', Icon: MessagesSquare },
];

export default function App() {
  const { theme, activeTab } = useAppState();
  const dispatch = useAppDispatch();
  const { loading, error, retry } = useEvidenceFeed();

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="app-header">
        <h1>#JusticeForHimassTanVuu</h1>
        <nav className="tab-nav" aria-label="Sections">
          {TAB_LIST.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={activeTab === id}
              onClick={() => dispatch({ type: 'SET_TAB', tab: id })}
            >
              <Icon aria-hidden="true" size={18} />
              {label}
            </button>
          ))}
        </nav>
        <ThemeToggle theme={theme} />
      </header>

      <main id="main-content" className={`app-main tab-${activeTab}`}>
        {loading && <p className="status-line">Loading evidence…</p>}
        {error && (
          <p className="status-line error" role="alert">
            Could not load evidence: {error}{' '}
            <button type="button" onClick={retry}>
              Retry
            </button>
          </p>
        )}
        {activeTab === 'evidence' && <EvidenceGrid />}
        {activeTab === 'reels' && <ReelsFeed />}
      </main>

      <footer className="app-footer">
        <p>UIT S3T Lab 5 exercise · sample telemetry for a classroom case study, not real match data.</p>
      </footer>
    </>
  );
}
