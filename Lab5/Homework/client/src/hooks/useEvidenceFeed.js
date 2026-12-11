import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch } from '../context/appContexts.js';
import { fetchReels } from '../lib/api.js';

/**
 * Loads the evidence archive once (and again on retry). `loading` is derived from a version tag
 * instead of calling setState synchronously in the effect (Lab 4 AI-01). The request is aborted on unmount.
 */
export function useEvidenceFeed() {
  const dispatch = useAppDispatch();
  const [version, setVersion] = useState(0);
  const [settled, setSettled] = useState({ version: -1, error: null });

  useEffect(() => {
    const controller = new AbortController();
    fetchReels(controller.signal)
      .then((clips) => {
        dispatch({ type: 'EVIDENCE_LOADED', payload: clips });
        setSettled({ version, error: null });
      })
      .catch((err) => {
        if (!controller.signal.aborted) setSettled({ version, error: err.message });
      });
    return () => controller.abort();
  }, [version, dispatch]);

  const retry = useCallback(() => setVersion((v) => v + 1), []);
  const loading = settled.version !== version;
  return { loading, error: loading ? null : settled.error, retry };
}
