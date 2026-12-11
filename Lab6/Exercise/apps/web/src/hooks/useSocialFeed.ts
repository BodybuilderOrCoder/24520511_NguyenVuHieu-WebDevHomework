import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPosts } from '../lib/api';
import { mergeFeed, prependUnique } from '../lib/feed';
import { type Post, PostSchema } from '../types/post';
import { usePusherDelta } from './usePusherDelta';

export type FeedStatus = 'loading' | 'ready' | 'error';

/**
 * Ex 0.2 — one GET for the initial page, then only deltas. A Pusher `inserted` event is merged with
 * `_id` deduplication; the feed is never refetched because something changed.
 * State updaters stay pure (StrictMode runs them twice); the "new posts" counter is driven from the event
 * handler with a ref of ids already shown.
 */
export function useSocialFeed() {
  const [posts, setPosts] = useState<readonly Post[]>([]);
  const [status, setStatus] = useState<FeedStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [liveCount, setLiveCount] = useState(0);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    const controller = new AbortController();
    fetchPosts(controller.signal)
      .then((history) => {
        for (const post of history) seen.current.add(post._id);
        setPosts((current) => mergeFeed(history, current));
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Could not load the feed');
        setStatus('error');
      });
    return () => controller.abort();
  }, [attempt]);

  usePusherDelta('posts', 'inserted', PostSchema, (doc) => {
    if (!seen.current.has(doc._id)) {
      seen.current.add(doc._id);
      setLiveCount((n) => n + 1);
    }
    setPosts((prev) => prependUnique(prev, doc));
  });

  /** For the author's own post: shown immediately; the later Pusher echo is deduplicated by `_id`. */
  const addLocalPost = useCallback((post: Post) => {
    seen.current.add(post._id);
    setPosts((prev) => prependUnique(prev, post));
  }, []);

  const retry = useCallback(() => {
    setStatus('loading');
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  return { posts, status, error, retry, addLocalPost, liveCount };
}
