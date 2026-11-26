import { useEffect, useState } from 'react';
import { requestJson } from '../api.js';

/**
 * serverNow − clientNow, measured once from GET /api/time (midpoint of the round trip).
 * Falls back to 0 (trust the local clock) if the request fails — the server still enforces the deadline.
 */
export function useServerClockOffset() {
  const [offsetMs, setOffsetMs] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const sentAt = Date.now();

    requestJson('/api/time', { signal: controller.signal })
      .then(({ now }) => {
        const receivedAt = Date.now();
        const serverNow = Date.parse(now);
        if (!controller.signal.aborted && Number.isFinite(serverNow)) {
          setOffsetMs(Math.round(serverNow - (sentAt + receivedAt) / 2));
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  return offsetMs;
}
