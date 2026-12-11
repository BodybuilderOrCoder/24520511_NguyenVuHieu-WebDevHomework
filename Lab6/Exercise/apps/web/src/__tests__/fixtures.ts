import type { Post } from '../types/post';

export const makePost = (n: number, overrides: Partial<Post> = {}): Post => ({
  _id: `post-${n}`,
  authorUid: `uid-${n}`,
  username: `Reviewer ${n}`,
  caption: `Caption ${n}`,
  mediaUrl: `http://cdn.test/evidence/uid-${n}/${n}.png`,
  createdAt: new Date(Date.UTC(2026, 11, 1, 0, n)).toISOString(),
  ...overrides,
});

/** fetch mock that behaves like a real Response: ok + status + json (Slide 29 hallucination #5). */
export const jsonResponse = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;
