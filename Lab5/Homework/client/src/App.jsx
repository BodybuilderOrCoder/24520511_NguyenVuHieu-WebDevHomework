import { ChartNoAxesColumn, Clapperboard, FileSearch, MessagesSquare } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { ConsentDialog } from './agent/ConsentDialog.jsx';
import { AuthBar } from './components/AuthBar.jsx';
import { ChatWorkspace } from './components/ChatWorkspace.jsx';
import { EvidenceGrid } from './components/EvidenceGrid.jsx';
import { ReelsFeed } from './components/ReelsFeed.jsx';
import { ThemeToggle } from './components/ThemeToggle.jsx';
import { useAppDispatch, useAppState } from './context/appContexts.js';
import { useEvidenceFeed } from './hooks/useEvidenceFeed.js';
import { useMySignatures } from './hooks/useMySignatures.js';
import { useWebMcpCopilot } from './hooks/useWebMcpCopilot.js';

// The case file (and the Zod schema it validates with) loads only when the tab is opened.
const CaseFile = lazy(() => import('./components/CaseFile.jsx').then((m) => ({ default: m.CaseFile })));

const TAB_LIST = [
  { id: 'evidence', label: 'Evidence', Icon: ChartNoAxesColumn },
  { id: 'reels', label: 'Reels', Icon: Clapperboard },
  { id: 'case', label: 'Case', Icon: FileSearch },
  { id: 'chat', label: 'Chat', Icon: MessagesSquare },
];

export default function App() {
  const { theme, activeTab } = useAppState();
  const dispatch = useAppDispatch();
  const { loading, error, retry } = useEvidenceFeed();
  useMySignatures();
  // HW2 copilot tools stay registered on every tab; they are removed when App unmounts.
  useWebMcpCopilot();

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
        {activeTab === 'evidence' && <EvidenceGrid loading={loading} />}
        {activeTab === 'reels' && <ReelsFeed />}
        {activeTab === 'case' && (
          <Suspense fallback={<p className="status-line">Loading case file…</p>}>
            <CaseFile />
          </Suspense>
        )}
        {activeTab === 'chat' && <ChatWorkspace />}
      </main>

      <footer className="app-footer">
        <p>UIT S3T Lab 5 homework · all clips, telemetry and ban timelines are sample data for a classroom case study, not real match or KRAFTON records.</p>
      </footer>
      <ConsentDialog />
    </>
  );
}
