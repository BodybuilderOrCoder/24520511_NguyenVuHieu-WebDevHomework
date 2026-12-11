import { ChartNoAxesColumn, Clapperboard, MessagesSquare } from 'lucide-react';
import { ConsentDialog } from './agent/ConsentDialog.jsx';
import { AuthBar } from './components/AuthBar.jsx';
import { ChatWorkspace } from './components/ChatWorkspace.jsx';
import { EvidenceGrid } from './components/EvidenceGrid.jsx';
import { ReelsFeed } from './components/ReelsFeed.jsx';
import { ThemeToggle } from './components/ThemeToggle.jsx';
import { useAppDispatch, useAppState } from './context/appContexts.js';
import { useEvidenceFeed } from './hooks/useEvidenceFeed.js';
import { useEvidenceMcp } from './hooks/useEvidenceMcp.js';
import { useMySignatures } from './hooks/useMySignatures.js';
import { useWebMcpChatTools } from './hooks/useWebMcpChatTools.js';

const TAB_LIST = [
  { id: 'evidence', label: 'Evidence', Icon: ChartNoAxesColumn },
  { id: 'reels', label: 'Reels', Icon: Clapperboard },
  { id: 'chat', label: 'Chat', Icon: MessagesSquare },
];

export default function App() {
  const { theme, activeTab } = useAppState();
  const dispatch = useAppDispatch();
  const { loading, error, retry } = useEvidenceFeed();
  useMySignatures();
  // Agent tools stay registered on every tab (Ex 3.1 / 3.2); they are removed when App unmounts.
  useEvidenceMcp();
  useWebMcpChatTools();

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
        <AuthBar />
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
        {activeTab === 'chat' && <ChatWorkspace />}
      </main>

      <footer className="app-footer">
        <p>UIT S3T Lab 5 homework · all clips, telemetry and ban timelines are sample data for a classroom case study, not real match or KRAFTON records.</p>
      </footer>
      <ConsentDialog />
    </>
  );
}
