import Pusher from 'pusher-js';
import { useEffect } from 'react';
import { useAppDispatch } from '../context/appContexts.js';

/** Extra options only when VITE_PUSHER_HOST points at the local Pusher-protocol relay. */
function pusherOptions(env) {
  const options = { cluster: env.VITE_PUSHER_CLUSTER };
  if (env.VITE_PUSHER_HOST) {
    Object.assign(options, {
      wsHost: env.VITE_PUSHER_HOST,
      wsPort: Number(env.VITE_PUSHER_PORT),
      forceTLS: false,
      enabledTransports: ['ws'],
      disableStats: true,
    });
  }
  return options;
}

/**
 * Ex 2.1 — fixes the legacy Slide 16 leak. The effect depends only on [roomId, dispatch]: incoming
 * messages go through the reducer, so the message array is never a dependency and new messages never
 * tear the socket down. Switching rooms or unmounting runs the full three-step cleanup.
 */
export function useRealtimeRoom(roomId) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const pusher = new Pusher(import.meta.env.VITE_PUSHER_KEY, pusherOptions(import.meta.env));
    const channelName = `room-${roomId}`;
    const channel = pusher.subscribe(channelName);
    channel.bind('chat-message', (data) => {
      dispatch({ type: 'APPEND_MESSAGE', payload: data });
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      pusher.disconnect();
    };
  }, [roomId, dispatch]); // NO messages array here
}
