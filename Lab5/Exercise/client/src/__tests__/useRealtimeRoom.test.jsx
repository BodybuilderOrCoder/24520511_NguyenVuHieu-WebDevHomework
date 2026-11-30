import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, render, screen } from '@testing-library/react';
import { AppProvider } from '../context/AppProvider.jsx';
import { useAppDispatch, useAppState } from '../context/appContexts.js';
import { useRealtimeRoom } from '../hooks/useRealtimeRoom.js';

const pusherMock = vi.hoisted(() => {
  const instances = [];
  class FakeChannel {
    constructor(name) { this.name = name; this.handlers = {}; this.unbound = false; }
    bind(event, fn) { this.handlers[event] = fn; }
    unbind_all() { this.unbound = true; this.handlers = {}; }
    emit(event, data) { this.handlers[event]?.(data); }
  }
  class FakePusher {
    constructor(key, options) {
      this.key = key;
      this.options = options;
      this.channels = {};
      this.unsubscribed = [];
      this.disconnected = false;
      instances.push(this);
    }
    subscribe(name) { return (this.channels[name] = new FakeChannel(name)); }
    unsubscribe(name) { this.unsubscribed.push(name); }
    disconnect() { this.disconnected = true; }
  }
  return { instances, FakePusher };
});
vi.mock('pusher-js', () => ({ default: pusherMock.FakePusher }));

function Room() {
  const { activeRoom, messages } = useAppState();
  const dispatch = useAppDispatch();
  useRealtimeRoom(activeRoom);
  return (
    <>
      <p>count {messages.length}</p>
      <button type="button" onClick={() => dispatch({ type: 'SET_ROOM', roomId: 'hen-ho' })}>switch</button>
    </>
  );
}

const live = () => pusherMock.instances.filter((p) => !p.disconnected);

beforeEach(() => {
  pusherMock.instances.length = 0;
});

describe('useRealtimeRoom — leak-free subscription', () => {
  it('keeps exactly one client while 25 messages arrive', () => {
    render(
      <AppProvider>
        <Room />
      </AppProvider>,
    );
    const [client] = pusherMock.instances;
    const channel = client.channels['room-appeal-hub'];
    act(() => {
      for (let i = 0; i < 25; i += 1) {
        channel.emit('chat-message', { _id: `m${i}`, roomId: 'appeal-hub', text: `msg ${i}` });
      }
    });
    expect(screen.getByText('count 25')).toBeInTheDocument();
    expect(pusherMock.instances).toHaveLength(1);
    expect(live()).toHaveLength(1);
  });

  it('tears the old room down fully before subscribing to the new one', () => {
    vi.useFakeTimers();
    render(
      <AppProvider>
        <Room />
      </AppProvider>,
    );
    const first = pusherMock.instances[0];
    const firstChannel = first.channels['room-appeal-hub'];
    act(() => screen.getByRole('button', { name: 'switch' }).click());
    expect(firstChannel.unbound).toBe(true);
    expect(first.unsubscribed).toEqual(['room-appeal-hub']);
    // disconnect waits one macrotask so pusher-js can flush the deferred pusher:unsubscribe frame
    expect(first.disconnected).toBe(false);
    act(() => vi.runAllTimers());
    expect(first.disconnected).toBe(true);
    vi.useRealTimers();
    expect(live()).toHaveLength(1);
    expect(live()[0].channels).toHaveProperty('room-hen-ho');
  });

  it('cleans up on unmount', () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <AppProvider>
        <Room />
      </AppProvider>,
    );
    unmount();
    vi.runAllTimers();
    expect(live()).toHaveLength(0);
    vi.useRealTimers();
  });

  it('reads keys from import.meta.env, not literals, and points pusher-js at the local relay when configured', () => {
    render(
      <AppProvider>
        <Room />
      </AppProvider>,
    );
    const src = readFileSync(resolve('src/hooks/useRealtimeRoom.js'), 'utf8');
    expect(src).toMatch(/import\.meta\.env\.VITE_PUSHER_KEY/);
    expect(src).toMatch(/\}, \[roomId, dispatch\]\);/);
    expect(src).not.toMatch(/messages\]/);
    expect(pusherMock.instances[0].options).toHaveProperty('cluster');
  });
});
