import { useEffect, useEffectEvent } from 'react';
import type { z } from 'zod';
import { createPusherClient } from '../lib/pusher';

/**
 * Sprint 1 — real-time delta hook. Subscribes once per (channel, event), parses every payload with Zod
 * (anything malformed is dropped at the boundary) and hands valid documents to `onDelta`. The callback
 * is an Effect Event, so a new closure on every render never re-subscribes the socket.
 */
export function usePusherDelta<T>(channelName: string, eventName: string, schema: z.ZodType<T>, onDelta: (doc: T) => void) {
  const handle = useEffectEvent((raw: unknown) => {
    const parsed = schema.safeParse(raw);
    if (parsed.success) onDelta(parsed.data);
  });

  useEffect(() => {
    const pusher = createPusherClient();
    const channel = pusher.subscribe(channelName);
    channel.bind(eventName, (raw: unknown) => handle(raw));
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      // Lab 5 AI-04: pusher-js queues the unsubscribe frame; disconnecting in the same tick closes the
      // socket first and logs a WebSocket error. Defer one tick so the frame is flushed.
      setTimeout(() => pusher.disconnect(), 0);
    };
  }, [channelName, eventName, schema]);
}
