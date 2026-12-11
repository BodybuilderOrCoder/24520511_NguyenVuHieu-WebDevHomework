import type { Post } from '../types/post';

/**
 * Delta merge for one incoming post (Slide 23 / Challenge B). Atomic inside a `setPosts(prev => …)`
 * updater: if the optimistic copy or an earlier event already added this `_id`, the same array is
 * returned so React skips the render and no duplicate card mounts.
 */
export function prependUnique(prev: readonly Post[], doc: Post): readonly Post[] {
  return prev.some((p) => p._id === doc._id) ? prev : [doc, ...prev];
}

/**
 * Merges the initial GET /api/v2/posts response with posts that arrived over Pusher while the request
 * was in flight (Lab 5 AI-06: never let history overwrite pushed items). Newest first, unique by `_id`.
 */
export function mergeFeed(history: readonly Post[], current: readonly Post[]): readonly Post[] {
  const byId = new Map<string, Post>();
  for (const post of [...current, ...history]) if (!byId.has(post._id)) byId.set(post._id, post);
  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
