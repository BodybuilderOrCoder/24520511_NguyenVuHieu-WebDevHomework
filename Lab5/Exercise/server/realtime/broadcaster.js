import Pusher from 'pusher';
import { createPusherRelay } from './pusherRelay.js';

/**
 * Picks the transport from the environment — never from hardcoded keys.
 *  - PUSHER_APP_ID set → Pusher Channels (secret stays in process.env on the server).
 *  - otherwise         → local Pusher-protocol relay on PUSHER_RELAY_PORT for development.
 */
export async function createBroadcaster(env = process.env) {
  const key = env.PUSHER_KEY || env.VITE_PUSHER_KEY;
  if (env.PUSHER_APP_ID) {
    const pusher = new Pusher({
      appId: env.PUSHER_APP_ID,
      key,
      secret: env.PUSHER_SECRET,
      cluster: env.PUSHER_CLUSTER || env.VITE_PUSHER_CLUSTER,
      useTLS: true,
    });
    return {
      mode: 'pusher',
      trigger: (channel, event, data) => pusher.trigger(channel, event, data),
      stats: () => ({ mode: 'pusher' }),
      close: async () => {},
    };
  }
  if (!key) throw new Error('VITE_PUSHER_KEY missing — copy .env.example to .env');
  const relay = await createPusherRelay({ port: Number(env.PUSHER_RELAY_PORT || 6001), key });
  return { mode: 'local-relay', ...relay };
}
