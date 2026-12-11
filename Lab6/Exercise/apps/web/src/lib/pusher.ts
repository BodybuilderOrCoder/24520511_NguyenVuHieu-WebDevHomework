import Pusher from 'pusher-js';
import { env } from './env';

/** One client per subscription owner. With VITE_PUSHER_HOST set it talks to the local relay (dev/CI). */
export function createPusherClient(): Pusher {
  if (!env.VITE_PUSHER_KEY) throw new Error('VITE_PUSHER_KEY missing');
  if (env.VITE_PUSHER_HOST) {
    return new Pusher(env.VITE_PUSHER_KEY, {
      cluster: env.VITE_PUSHER_CLUSTER,
      wsHost: env.VITE_PUSHER_HOST,
      wsPort: env.VITE_PUSHER_PORT ?? 6001,
      forceTLS: false,
      enabledTransports: ['ws'],
      disableStats: true,
    });
  }
  return new Pusher(env.VITE_PUSHER_KEY, { cluster: env.VITE_PUSHER_CLUSTER });
}
