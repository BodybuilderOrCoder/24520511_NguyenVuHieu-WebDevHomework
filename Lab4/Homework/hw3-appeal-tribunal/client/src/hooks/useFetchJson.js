import { useCallback, useEffect, useState } from 'react';
import { requestJson } from '../api.js';

/**
 * GET a JSON resource. Every request owns an AbortController: changing `path` (e.g. Himass → TanVuu)
 * or unmounting aborts the old request, so a slow stale response can never overwrite the new one.
 * The settled result is tagged with the path + version that produced it; `loading` is derived from that tag.
 *
 * @param {string} path
 * @returns {{ data: any, error: string | null, status: number | null, loading: boolean, retry: () => void }}
 */
export function useFetchJson(path) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ path: null, version: -1, data: null, error: null, status: null });

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        const data = await requestJson(path, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ path, version, data, error: null, status: 200 });
      } catch (err) {
        if (controller.signal.aborted || err.name === 'AbortError') return; // we cancelled it
        setResult({ path, version, data: null, error: err.message || 'Network error', status: err.status ?? null });
      }
    })();

    return () => controller.abort();
  }, [path, version]);

  const retry = useCallback(() => setVersion((v) => v + 1), []);
  const current = result.path === path && result.version === version;

  return {
    data: current ? result.data : null,
    error: current ? result.error : null,
    status: current ? result.status : null,
    loading: !current,
    retry,
  };
}
