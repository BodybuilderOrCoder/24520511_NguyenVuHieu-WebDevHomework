import { useId, useState } from 'react';
import type { PostProps } from '../types/post';
import { Icon } from './Icon';

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

/**
 * Sprint 1 post card. Legacy `<div className="post__option">` click targets are real <button>s:
 * toggles expose `aria-pressed`, names come from `aria-label` that starts with the visible text
 * (WCAG 2.5.3 label-in-name), and the visible text never flips with the state.
 */
export function EvidencePostCard({ post }: PostProps) {
  const titleId = useId();
  const [liked, setLiked] = useState(false);
  const [verified, setVerified] = useState(false);
  const [shareStatus, setShareStatus] = useState('');

  async function share() {
    const data = { title: `Evidence from ${post.username}`, text: post.caption, url: post.mediaUrl };
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share(data);
        setShareStatus('Shared');
      } else {
        await navigator.clipboard.writeText(post.mediaUrl);
        setShareStatus('Link copied to clipboard');
      }
    } catch (err) {
      setShareStatus(err instanceof DOMException && err.name === 'AbortError' ? '' : 'Could not share this evidence');
    }
  }

  return (
    <article className="post-card" aria-labelledby={titleId}>
      <header className="post-card__header">
        <h3 id={titleId} className="post-card__author">
          {post.username}
        </h3>
        <time className="post-card__time" dateTime={post.createdAt}>
          {dateFormat.format(new Date(post.createdAt))} UTC
        </time>
      </header>
      <figure className="post-card__figure">
        <img
          className="post-card__media"
          src={post.mediaUrl}
          alt={`Evidence posted by ${post.username}`}
          width={640}
          height={400}
          loading="lazy"
          decoding="async"
        />
        <figcaption className="post-card__caption">{post.caption}</figcaption>
      </figure>
      <footer className="post-card__actions">
        <button type="button" className="action" aria-pressed={liked} aria-label={`Like evidence from ${post.username}`} onClick={() => setLiked((v) => !v)}>
          <Icon name="heart" /> Like
        </button>
        <button
          type="button"
          className="action"
          aria-pressed={verified}
          aria-label={`Verify evidence from ${post.username}`}
          onClick={() => setVerified((v) => !v)}
        >
          <Icon name="check" /> Verify
        </button>
        <button type="button" className="action" aria-label={`Share evidence from ${post.username}`} onClick={() => void share()}>
          <Icon name="share" /> Share
        </button>
        <p className="post-card__status" role="status">
          {shareStatus}
        </p>
      </footer>
    </article>
  );
}
