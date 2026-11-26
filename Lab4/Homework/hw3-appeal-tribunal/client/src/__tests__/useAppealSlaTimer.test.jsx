import { act, renderHook } from '@testing-library/react';
import { useAppealSlaTimer } from '../hooks/useAppealSlaTimer.js';

const START = new Date('2026-11-26T10:00:00.000Z');
const plus = (ms) => new Date(START.getTime() + ms).toISOString();
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function setVisibility(state) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});

afterEach(() => {
  vi.useRealTimers();
  setVisibility('visible');
});

describe('useAppealSlaTimer (zero-drift)', () => {
  it('splits the remaining time into days/hours/minutes/seconds', () => {
    const { result } = renderHook(() => useAppealSlaTimer(plus(2 * DAY + 3 * HOUR + 4 * MINUTE + 5 * SECOND)));
    expect(result.current).toMatchObject({ days: 2, hours: 3, minutes: 4, seconds: 5, isExpired: false });
  });

  it('applies the server clock offset', () => {
    // Server is 1 minute ahead of this machine → one minute less remains.
    const { result } = renderHook(() => useAppealSlaTimer(plus(10 * MINUTE), MINUTE));
    expect(result.current.remainingMs).toBe(9 * MINUTE);
  });

  it('ticks once per second from the clock', () => {
    const { result } = renderHook(() => useAppealSlaTimer(plus(MINUTE)));
    act(() => vi.advanceTimersByTime(3 * SECOND));
    expect(result.current.remainingMs).toBe(57 * SECOND);
  });

  it('does not drift when ticks are delayed (it reads the clock, never count − 1)', () => {
    const { result } = renderHook(() => useAppealSlaTimer(plus(10 * MINUTE)));
    // Simulate a throttled tab: the clock jumps 2 minutes while only one tick gets to run.
    act(() => {
      vi.setSystemTime(new Date(START.getTime() + 2 * MINUTE));
      vi.advanceTimersByTime(SECOND);
    });
    expect(result.current.remainingMs).toBe(8 * MINUTE - SECOND);
  });

  it('resyncs immediately when the tab becomes visible again', () => {
    const { result } = renderHook(() => useAppealSlaTimer(plus(HOUR)));
    setVisibility('hidden');
    act(() => {
      vi.setSystemTime(new Date(START.getTime() + 2 * MINUTE)); // no timers run while hidden
    });
    expect(result.current.remainingMs).toBe(HOUR); // stale until the browser tells us
    act(() => setVisibility('visible'));
    expect(result.current.remainingMs).toBe(HOUR - 2 * MINUTE);
  });

  it('stops at zero and reports isExpired', () => {
    const { result } = renderHook(() => useAppealSlaTimer(plus(2 * SECOND)));
    act(() => vi.advanceTimersByTime(5 * SECOND));
    expect(result.current).toMatchObject({ remainingMs: 0, isExpired: true, seconds: 0 });
    expect(vi.getTimerCount()).toBe(0); // no more ticks after expiry
  });

  it('an already-past deadline is expired on first render', () => {
    const { result } = renderHook(() => useAppealSlaTimer(plus(-DAY)));
    expect(result.current.isExpired).toBe(true);
  });

  it('cleans up its timer and listener on unmount', () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    const { unmount } = renderHook(() => useAppealSlaTimer(plus(HOUR)));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });

  it('restarts from the new deadline when it changes', () => {
    const { result, rerender } = renderHook(({ deadline }) => useAppealSlaTimer(deadline), {
      initialProps: { deadline: plus(HOUR) },
    });
    rerender({ deadline: plus(2 * HOUR) });
    expect(result.current.remainingMs).toBe(2 * HOUR);
  });
});
