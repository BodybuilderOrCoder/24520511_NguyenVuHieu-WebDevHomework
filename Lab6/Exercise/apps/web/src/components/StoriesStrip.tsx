import { useState } from 'react';
import type { Story, StoryProps } from '../types/post';

const timeFormat = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

function StoryCard({ story }: StoryProps) {
  const [reviewed, setReviewed] = useState(false);
  return (
    <article className={`story story--${story.severity}`}>
      <p className="story__player">{story.player}</p>
      <p className="story__headline">{story.headline}</p>
      <p className="story__meta">
        <span className="story__severity">{story.severity}</span> ·{' '}
        <time dateTime={story.loggedAt}>{timeFormat.format(new Date(story.loggedAt))} UTC</time>
      </p>
      <button type="button" className="action action--small" aria-pressed={reviewed} aria-label={`Reviewed: ${story.headline}`} onClick={() => setReviewed((v) => !v)}>
        Reviewed
      </button>
    </article>
  );
}

/**
 * Sprint 1 — high-density incident log strip. A horizontal list on wide screens, swipeable on mobile.
 * While loading it renders fixed-height placeholders so the feed below never jumps (Lighthouse CLS).
 */
export function StoriesStrip({ stories, failed, loading }: { stories: readonly Story[]; failed: boolean; loading: boolean }) {
  return (
    <section className="stories" aria-labelledby="stories-heading" aria-busy={loading}>
      <h2 id="stories-heading">Incident stories</h2>
      {failed && <p role="alert">Incident stories are unavailable right now.</p>}
      <ul className="stories__list">
        {loading &&
          [0, 1, 2].map((n) => <li key={`story-skeleton-${n}`} className="story story--skeleton" aria-hidden="true" />)}
        {stories.map((story) => (
          <li key={story._id}>
            <StoryCard story={story} />
          </li>
        ))}
      </ul>
    </section>
  );
}
