import { useCallback, useEffect, useState } from 'react';
import { fetchProfiles } from '../api.js';

/**
 * Loads the deck once per `version`. Each request owns an AbortController; unmounting or retrying
 * aborts the previous one, and an aborted request never writes state or shows an error.
 * `loading` is derived from which request the stored result belongs to — no setState in the effect body.
 */
export function useProfiles() {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ version: -1, data: [], error: null });

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        const profiles = await fetchProfiles(controller.signal);
        if (!controller.signal.aborted) setResult({ version, data: profiles, error: null });
      } catch (err) {
        if (!controller.signal.aborted && err.name !== 'AbortError') {
          setResult({ version, data: [], error: err.message || 'Network error' });
        }
      }
    })();

    return () => controller.abort();
  }, [version]);

  const retry = useCallback(() => setVersion((v) => v + 1), []);
  const loading = result.version !== version;

  return { data: result.data, loading, error: loading ? null : result.error, retry };
}
