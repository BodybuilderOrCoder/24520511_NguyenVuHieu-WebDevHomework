import { useEffect, useState } from 'react';
import { fetchStories } from '../lib/api';
import type { Story } from '../types/post';

export function useStories() {
  const [stories, setStories] = useState<Story[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetchStories(controller.signal)
      .then(setStories)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  return { stories, failed, loading };
}
