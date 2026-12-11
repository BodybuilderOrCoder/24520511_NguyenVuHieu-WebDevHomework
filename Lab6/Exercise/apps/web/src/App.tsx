import { useState } from 'react';
import { AuthBar } from './components/AuthBar';
import { AuthDialog } from './components/AuthDialog';
import { AvatarForm } from './components/AvatarForm';
import { EvidenceUploadForm } from './components/EvidenceUploadForm';
import { PostStream } from './components/PostStream';
import { StoriesStrip } from './components/StoriesStrip';
import { useAuthUser } from './hooks/useAuthUser';
import { useSocialFeed } from './hooks/useSocialFeed';
import { useStories } from './hooks/useStories';

export default function App() {
  const { user, ready } = useAuthUser();
  const feed = useSocialFeed();
  const { stories, failed, loading: storiesLoading } = useStories();
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className="site-header">
        <div className="site-header__brand">
          <p className="site-header__tag">S3T Lab 6 · Community dossier</p>
          <h1>#JusticeForHimassTanVuu — Social Evidence Feed</h1>
        </div>
        <AuthBar user={user} ready={ready} onSignIn={() => setAuthOpen(true)} />
      </header>
      <main id="main-content" className="layout">
        <StoriesStrip stories={stories} failed={failed} loading={storiesLoading} />
        <div className="layout__columns">
          <div className="layout__side">
            <EvidenceUploadForm signedIn={Boolean(user)} onPosted={feed.addLocalPost} onRequestSignIn={() => setAuthOpen(true)} />
            {user && (
              <section className="profile-panel" aria-labelledby="profile-heading">
                <h2 id="profile-heading">Your profile</h2>
                <AvatarForm />
              </section>
            )}
          </div>
          <PostStream posts={feed.posts} status={feed.status} error={feed.error} liveCount={feed.liveCount} onRetry={feed.retry} />
        </div>
      </main>
      <footer className="site-footer">
        <p>Classroom case study for UIT S3T Lab 6. All posts, stories and images are synthetic sample data.</p>
      </footer>
      <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}
