import { mergeFeed, prependUnique } from '../lib/feed';
import { makePost } from './fixtures';

describe('prependUnique (Challenge B: atomic _id dedupe)', () => {
  it('prepends a new post', () => {
    const prev = [makePost(1)];
    expect(prependUnique(prev, makePost(2)).map((p) => p._id)).toEqual(['post-2', 'post-1']);
  });

  it('returns the SAME array when the _id is already present (optimistic copy + Pusher echo)', () => {
    const prev = [makePost(2), makePost(1)];
    expect(prependUnique(prev, makePost(2, { caption: 'echo' }))).toBe(prev);
  });

  it('two racing updaters for the same post still mount exactly one card', () => {
    let state: readonly ReturnType<typeof makePost>[] = [makePost(1)];
    const incoming = makePost(9);
    state = prependUnique(state, incoming); // optimistic insert after POST /posts
    state = prependUnique(state, incoming); // Change Stream echo over Pusher
    expect(state.filter((p) => p._id === 'post-9')).toHaveLength(1);
  });
});

describe('mergeFeed (history vs pushed during the request)', () => {
  it('keeps posts pushed while GET /posts was in flight and sorts newest first', () => {
    const pushed = [makePost(30)];
    const history = [makePost(20), makePost(10)];
    expect(mergeFeed(history, pushed).map((p) => p._id)).toEqual(['post-30', 'post-20', 'post-10']);
  });

  it('does not duplicate a post that is both in history and already pushed', () => {
    const merged = mergeFeed([makePost(5), makePost(4)], [makePost(5)]);
    expect(merged.map((p) => p._id)).toEqual(['post-5', 'post-4']);
  });
});
