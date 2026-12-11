import { useEffect, useState } from 'react';
import { useAppDispatch } from '../context/appContexts.js';
import { fetchMessages } from '../lib/api.js';

/**
 * Loads the last 50 messages of a room once per room. The request is aborted when the room changes,
 * and `loading` is derived from which room the last settled result belongs to.
 */
export function useRoomHistory(roomId) {
  const dispatch = useAppDispatch();
  const [settled, setSettled] = useState({ roomId: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    fetchMessages(roomId, controller.signal)
      .then((messages) => {
        dispatch({ type: 'MESSAGES_LOADED', roomId, payload: messages });
        setSettled({ roomId, error: null });
      })
      .catch((err) => {
        if (!controller.signal.aborted) setSettled({ roomId, error: err.message });
      });
    return () => controller.abort();
  }, [roomId, dispatch]);

  const loading = settled.roomId !== roomId;
  return { loading, error: loading ? null : settled.error };
}
