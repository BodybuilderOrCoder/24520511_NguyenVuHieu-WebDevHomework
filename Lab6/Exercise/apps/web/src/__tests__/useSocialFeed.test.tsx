import { act, renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { useSocialFeed } from '../hooks/useSocialFeed';
import { createFakePusher } from './pusherMock';
import type { FakePusher } from './pusherMock';
import { jsonResponse, makePost } from './fixtures';

const fake = vi.hoisted(() => ({ current: null as FakePusher | null, created: 0 }));
const currentFake = () => {
  if (!fake.current) throw new Error('fake pusher not created');
  return fake.current;
};
vi.mock('../lib/pusher', () => ({
  createPusherClient: () => {
    fake.created += 1;
    return fake.current?.client;
  },
}));

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fake.current = createFakePusher();
  fake.created = 0;
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useSocialFeed + usePusherDelta (Sprint 1 delta hook)', () => {
  it('loads once, then prepends live posts without refetching /posts', async () => {
    fetchMock.mockResolvedValue(jsonResponse([makePost(2), makePost(1)]));
    const { result } = renderHook(() => useSocialFeed());
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => fake.current?.emit('inserted', makePost(3)));
    expect(result.current.posts.map((p) => p._id)).toEqual(['post-3', 'post-2', 'post-1']);
    expect(result.current.liveCount).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('deduplicates by _id: local optimistic post + Pusher echo = one card, counted once', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const { result } = renderHook(() => useSocialFeed());
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => result.current.addLocalPost(makePost(7)));
    act(() => fake.current?.emit('inserted', makePost(7)));
    act(() => fake.current?.emit('inserted', makePost(7)));
    expect(result.current.posts.filter((p) => p._id === 'post-7')).toHaveLength(1);
    expect(result.current.liveCount).toBe(0);
  });

  it('drops payloads that fail the Zod schema at the socket boundary', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const { result } = renderHook(() => useSocialFeed());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    act(() => fake.current?.emit('inserted', { _id: 'x', mediaUrl: 'javascript:alert(1)' }));
    act(() => fake.current?.emit('inserted', 'not even an object'));
    expect(result.current.posts).toHaveLength(0);
  });

  it('keeps a post pushed while the initial request is still in flight', async () => {
    let resolve: (r: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => useSocialFeed());
    act(() => fake.current?.emit('inserted', makePost(9)));
    await act(async () => resolve(jsonResponse([makePost(1)])));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.posts.map((p) => p._id)).toEqual(['post-9', 'post-1']);
  });

  it('subscribes posts/inserted once and tears down unbind_all → unsubscribe → disconnect', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const { result, rerender, unmount } = renderHook(() => useSocialFeed());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    rerender();
    rerender();
    const f = currentFake();
    expect(fake.created).toBe(1);
    expect(f.client.subscribe).toHaveBeenCalledExactlyOnceWith('posts');
    expect(f.channel.bind).toHaveBeenCalledExactlyOnceWith('inserted', expect.any(Function));

    unmount();
    expect(f.channel.unbind_all).toHaveBeenCalledTimes(1);
    expect(f.client.unsubscribe).toHaveBeenCalledWith('posts');
    vi.runAllTimers();
    expect(f.client.disconnect).toHaveBeenCalledTimes(1);
  });

  it('StrictMode mount/unmount/mount leaves exactly one live subscription', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const { result } = renderHook(() => useSocialFeed(), { wrapper: StrictMode });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    vi.runAllTimers();
    const f = currentFake();
    // created twice by StrictMode, the first one fully torn down
    expect(f.client.subscribe).toHaveBeenCalledTimes(2);
    expect(f.client.disconnect).toHaveBeenCalledTimes(1);
  });

  it('error state exposes a retry that refetches', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500)).mockResolvedValueOnce(jsonResponse([makePost(1)]));
    const { result } = renderHook(() => useSocialFeed());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('boom');
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.posts).toHaveLength(1);
  });
});
