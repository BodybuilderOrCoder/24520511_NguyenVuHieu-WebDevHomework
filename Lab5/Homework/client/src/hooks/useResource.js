import { useEffect, useEffectEvent, useState } from 'react';

/**
 * Loads `load(signal)` once per `key` and aborts it when the key changes or the component unmounts.
 * `null` key = nothing to load. `loading` is derived (which key the last settled result belongs to), so
 * the effect never calls setState synchronously and a stale response can never show for a newer key.
 * @template T
 * @param {string | null} key
 * @param {(signal: AbortSignal) => Promise<T>} load
 */
export function useResource(key, load) {
  const [settled, setSettled] = useState({ key: null, data: null, error: null });
  const run = useEffectEvent((signal) => load(signal));

  useEffect(() => {
    if (key === null) return undefined;
    const controller = new AbortController();
    run(controller.signal).then(
      (data) => setSettled({ key, data, error: null }),
      (err) => {
        if (!controller.signal.aborted) setSettled({ key, data: null, error: err.message });
      },
    );
    return () => controller.abort();
  }, [key]);

  const current = settled.key === key;
  return { loading: key !== null && !current, data: current ? settled.data : null, error: current ? settled.error : null };
}
