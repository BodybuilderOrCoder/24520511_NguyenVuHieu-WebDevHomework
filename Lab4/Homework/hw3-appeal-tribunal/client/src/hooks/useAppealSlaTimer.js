import { useEffect, useState } from 'react';

const SECOND = 1000;

/** @param {number} ms */
export function splitDuration(ms) {
  const totalSeconds = Math.floor(Math.max(0, ms) / SECOND);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
  };
}

/**
 * Zero-drift countdown to an absolute deadline.
 * The remaining time is always recomputed from the clock — `deadline − (Date.now() + serverOffsetMs)` —
 * never decremented, so throttled or skipped ticks cannot accumulate error.
 * Ticks are aligned to the next whole second; `visibilitychange` resyncs immediately when the tab
 * comes back (browsers throttle timers in hidden tabs).
 *
 * @param {string} deadline  ISO 8601
 * @param {number} [serverOffsetMs]  serverNow − clientNow (from GET /api/time)
 */
export function useAppealSlaTimer(deadline, serverOffsetMs = 0) {
  const deadlineMs = Date.parse(deadline);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timerId = null;

    const schedule = () => {
      const current = Date.now();
      setNow(current);
      if (deadlineMs - (current + serverOffsetMs) <= 0) return; // expired: stop ticking
      timerId = setTimeout(schedule, SECOND - (current % SECOND));
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timerId);
      schedule();
    };

    const initial = Date.now();
    if (deadlineMs - (initial + serverOffsetMs) > 0) {
      timerId = setTimeout(schedule, SECOND - (initial % SECOND));
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [deadlineMs, serverOffsetMs]);

  // Derived during render from the last clock reading — rendering stays pure (no Date.now() here).
  const remainingMs = Number.isFinite(deadlineMs) ? Math.max(0, deadlineMs - (now + serverOffsetMs)) : 0;
  return { remainingMs, ...splitDuration(remainingMs), isExpired: remainingMs === 0 };
}
