import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from '../context/AppProvider.jsx';
import { AuthBar } from '../components/AuthBar.jsx';
import { ChatWorkspace } from '../components/ChatWorkspace.jsx';

const authMock = vi.hoisted(() => ({ user: null, listeners: new Set() }));
vi.mock('../lib/firebase.js', () => ({
  auth: {},
  signInWithGoogle: vi.fn(async () => {}),
  signOutUser: vi.fn(async () => {}),
  currentIdToken: vi.fn(async () => (authMock.user ? 'id-token-abc' : null)),
}));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (auth, cb) => {
    authMock.listeners.add(cb);
    cb(authMock.user);
    return () => authMock.listeners.delete(cb);
  },
}));
const pusherMock = vi.hoisted(() => ({ channels: {} }));
vi.mock('pusher-js', () => ({
  default: class {
    subscribe(name) {
      const handlers = {};
      pusherMock.channels[name] = { emit: (e, d) => handlers[e]?.(d) };
      return { bind: (e, fn) => (handlers[e] = fn), unbind_all() {} };
    }
    unsubscribe() {}
    disconnect() {}
  },
}));

const { signInWithGoogle } = await import('../lib/firebase.js');

const history = {
  'appeal-hub': [{ _id: 'h1', roomId: 'appeal-hub', text: 'Frame 1204 desync logged', senderName: 'Viewer A', role: 'member', createdAt: '2026-11-30T10:00:00.000Z' }],
  'hen-ho': [{ _id: 'h2', roomId: 'hen-ho', text: 'Tactical room open', senderName: 'Khiem', role: 'member', createdAt: '2026-11-30T10:01:00.000Z' }],
};
let fetchMock;
beforeEach(() => {
  authMock.user = null;
  pusherMock.channels = {};
  fetchMock = vi.fn(async (url, init = {}) => {
    const room = url.match(/rooms\/([^/]+)\/messages/)[1];
    if (init.method === 'POST') return { ok: true, status: 201, json: async () => ({ _id: 'new', roomId: room }) };
    return { ok: true, status: 200, json: async () => history[room] };
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const mount = () =>
  render(
    <AppProvider>
      <AuthBar />
      <ChatWorkspace />
    </AppProvider>,
  );

describe('ChatWorkspace (Sprint 3)', () => {
  it('loads the active room history into a polite live region', async () => {
    mount();
    const log = screen.getByRole('list', { name: 'Messages in Community Appeal Hub' });
    expect(log.closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
    expect(await within(log).findByText('Frame 1204 desync logged')).toBeInTheDocument();
  });

  it('appends pushed messages from the realtime channel', async () => {
    mount();
    await screen.findByText('Frame 1204 desync logged');
    act(() =>
      pusherMock.channels['room-appeal-hub'].emit('chat-message', { _id: 'p1', roomId: 'appeal-hub', text: 'pushed via change stream', senderName: 'Viewer B', role: 'agent-assisted', createdAt: '2026-11-30T10:02:00.000Z' }),
    );
    expect(screen.getByText('pushed via change stream')).toBeInTheDocument();
    expect(screen.getByText('agent-assisted')).toBeInTheDocument();
  });

  it('signed out: composer is disabled and the global auth bar offers Google sign-in', async () => {
    mount();
    expect(screen.getByRole('textbox', { name: 'Message' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect(signInWithGoogle).toHaveBeenCalledOnce();
  });

  it('signed in: posts with the Bearer token and clears the field (no optimistic duplicate)', async () => {
    authMock.user = { uid: 'u1', displayName: 'Hieu' };
    mount();
    await screen.findByText('Frame 1204 desync logged');
    const box = screen.getByRole('textbox', { name: 'Message' });
    await userEvent.type(box, 'Please verify round 14');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(post[1].headers.Authorization).toBe('Bearer id-token-abc');
    expect(JSON.parse(post[1].body)).toEqual({ text: 'Please verify round 14' });
    expect(box).toHaveValue('');
    expect(screen.queryByText('Please verify round 14')).not.toBeInTheDocument(); // arrives via the stream
  });

  it('switches rooms from the drawer and reloads history', async () => {
    mount();
    const toggle = screen.getByRole('button', { name: 'Rooms' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Hen Ho Nhung Khong Yeu' }));
    expect(screen.getByRole('button', { name: 'Hen Ho Nhung Khong Yeu' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('Tactical room open')).toBeInTheDocument();
    expect(screen.queryByText('Frame 1204 desync logged')).not.toBeInTheDocument();
  });

  it('renders hostile message text as plain text', async () => {
    history['appeal-hub'] = [{ ...history['appeal-hub'][0], text: '<img src=x onerror=alert(1)>' }];
    mount();
    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('.message-list img')).toBeNull();
  });
});
