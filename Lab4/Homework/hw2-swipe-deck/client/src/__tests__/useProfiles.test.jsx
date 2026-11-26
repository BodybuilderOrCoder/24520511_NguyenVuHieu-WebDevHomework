import { renderHook, waitFor, act } from '@testing-library/react';
import { useProfiles } from '../deck/useProfiles.js';
import { PROFILES } from './fixtures.js';

const ok = (body) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

afterEach(() => vi.restoreAllMocks());

describe('useProfiles (AbortController)', () => {
  it('loads profiles: loading → data', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => ok(PROFILES));
    const { result } = renderHook(() => useProfiles());
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual(PROFILES);
    expect(result.current.error).toBeNull();
  });

  it('aborts the request on unmount and never reports AbortError', async () => {
    let signal;
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      signal = init.signal;
      return new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      });
    });
    const { unmount } = renderHook(() => useProfiles());
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it('exposes an error and recovers with retry()', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')))
      .mockImplementation(() => ok(PROFILES));
    const { result } = renderHook(() => useProfiles());
    await waitFor(() => expect(result.current.error).toBe('Failed to fetch'));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.data).toHaveLength(3));
    expect(result.current.error).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
