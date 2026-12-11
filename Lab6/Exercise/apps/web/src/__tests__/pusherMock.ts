import { vi } from 'vitest';

type Handler = (data: unknown) => void;

/** Minimal pusher-js stand-in recording every lifecycle call. */
export function createFakePusher() {
  const handlers = new Map<string, Handler[]>();
  const channel = {
    bind: vi.fn((event: string, handler: Handler) => handlers.set(event, [...(handlers.get(event) ?? []), handler])),
    unbind_all: vi.fn(() => handlers.clear()),
  };
  const client = {
    subscribe: vi.fn(() => channel),
    unsubscribe: vi.fn(),
    disconnect: vi.fn(),
  };
  const emit = (event: string, data: unknown) => handlers.get(event)?.forEach((h) => h(data));
  return { client, channel, emit };
}
export type FakePusher = ReturnType<typeof createFakePusher>;
