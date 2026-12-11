import Pusher from 'pusher';
import { createPusherRelay } from './pusherRelay.ts';

export interface Broadcaster {
  mode: 'pusher' | 'local-relay';
  trigger: (channel: string, event: string, data: unknown) => Promise<unknown>;
  stats: () => object;
  close: () => Promise<void>;
}

/**
 * Transport chosen from the environment — never from hardcoded keys.
 *  - PUSHER_APP_ID set → Pusher Channels (secret stays in the API's process.env).
 *  - otherwise         → local Pusher-protocol relay on PUSHER_RELAY_PORT.
 */
export async function createBroadcaster(env: NodeJS.ProcessEnv = process.env): Promise<Broadcaster> {
  const key = env.PUSHER_KEY ?? env.VITE_PUSHER_KEY;
  if (!key) throw new Error('VITE_PUSHER_KEY missing — copy .env.example to .env');
  if (env.PUSHER_APP_ID) {
    const pusher = new Pusher({
      appId: env.PUSHER_APP_ID,
      key,
      secret: env.PUSHER_SECRET ?? '',
      cluster: env.PUSHER_CLUSTER ?? env.VITE_PUSHER_CLUSTER ?? 'ap1',
      useTLS: true,
    });
    return {
      mode: 'pusher',
      trigger: (channel, event, data) => pusher.trigger(channel, event, data),
      stats: () => ({ mode: 'pusher' }),
      close: async () => {},
    };
  }
  const relay = await createPusherRelay({ port: Number(env.PUSHER_RELAY_PORT ?? 6001), key });
  return { mode: 'local-relay', trigger: relay.trigger, stats: relay.stats, close: relay.close };
}
