import type { FeedStatus } from '../hooks/useSocialFeed';
import type { Post } from '../types/post';
import { EvidencePostCard } from './EvidencePostCard';

interface PostStreamProps {
  posts: readonly Post[];
  status: FeedStatus;
  error: string | null;
  liveCount: number;
  onRetry: () => void;
}

export function PostStream({ posts, status, error, liveCount, onRetry }: PostStreamProps) {
  return (
    <section className="post-stream" aria-labelledby="feed-heading" aria-busy={status === 'loading'}>
      <h2 id="feed-heading">Evidence feed</h2>
      <p className="post-stream__live" role="status">
        {liveCount > 0 ? `${liveCount} new ${liveCount === 1 ? 'post' : 'posts'} arrived live` : ''}
      </p>
      {status === 'loading' && posts.length === 0 && (
        <ol className="post-stream__list" aria-label="Loading posts">
          {[0, 1].map((n) => (
            <li key={`skeleton-${n}`} className="post-card post-card--skeleton" aria-hidden="true" />
          ))}
        </ol>
      )}
      {status === 'error' && (
        <div className="post-stream__error" role="alert">
          <p>Could not load the feed: {error}</p>
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}
      {status === 'ready' && posts.length === 0 && <p>No evidence has been posted yet.</p>}
      {posts.length > 0 && (
        <ol className="post-stream__list">
          {posts.map((post) => (
            <li key={post._id}>
              <EvidencePostCard post={post} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
