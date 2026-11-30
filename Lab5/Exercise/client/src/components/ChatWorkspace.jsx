import { LogIn, LogOut, PanelLeft, Send } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useAppDispatch, useAppState } from '../context/appContexts.js';
import { useAuthUser } from '../hooks/useAuthUser.js';
import { useRealtimeRoom } from '../hooks/useRealtimeRoom.js';
import { useRoomHistory } from '../hooks/useRoomHistory.js';
import { postMessage } from '../lib/api.js';
import { currentIdToken, signInWithGoogle, signOutUser } from '../lib/firebase.js';
import { ROOMS } from '../state/appReducer.js';

const MAX = 500;
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

function AuthBar() {
  const { status, user } = useAuthUser();
  if (status === 'loading') return <p className="auth-bar">Checking sign-in…</p>;
  if (status === 'signed-out') {
    return (
      <p className="auth-bar">
        <button type="button" onClick={() => signInWithGoogle().catch(() => {})}>
          <LogIn aria-hidden="true" size={18} /> Sign in with Google
        </button>
      </p>
    );
  }
  return (
    <p className="auth-bar">
      <span>Signed in as {user.displayName || user.email}</span>
      <button type="button" onClick={() => signOutUser()}>
        <LogOut aria-hidden="true" size={18} /> Sign out
      </button>
    </p>
  );
}

function Composer({ roomId, signedIn }) {
  const id = useId();
  const [text, setText] = useState('');
  const [send, setSend] = useState({ pending: false, error: null });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (send.pending || !text.trim()) return; // double-submit guard
    setSend({ pending: true, error: null });
    try {
      await postMessage(roomId, text, await currentIdToken());
      setText(''); // the saved message comes back through the Change Stream, not optimistically
      setSend({ pending: false, error: null });
    } catch (err) {
      setSend({ pending: false, error: err.message });
    }
  };

  return (
    <form className="composer" onSubmit={onSubmit}>
      <label htmlFor={`${id}-text`}>Message</label>
      <textarea
        id={`${id}-text`}
        value={text}
        maxLength={MAX}
        rows={2}
        required
        disabled={!signedIn}
        aria-describedby={`${id}-hint`}
        onChange={(e) => setText(e.target.value)}
      />
      <p id={`${id}-hint`} className="composer-hint">
        {signedIn ? `${text.length}/${MAX} characters` : 'Sign in with Google to post.'}
      </p>
      <button type="submit" className="chat-send-btn" disabled={!signedIn || send.pending}>
        <Send aria-hidden="true" size={18} /> Send
      </button>
      {send.error && (
        <p className="composer-error" role="alert">
          Could not send: {send.error}
        </p>
      )}
    </form>
  );
}

/** Sprint 3 — real-time chat workspace: history + Pusher push + Firebase-authenticated posting. */
export function ChatWorkspace() {
  const { activeRoom, messages } = useAppState();
  const dispatch = useAppDispatch();
  const { status } = useAuthUser();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { loading, error } = useRoomHistory(activeRoom);
  useRealtimeRoom(activeRoom);

  const listRef = useRef(null);
  const messageCount = messages.length;
  useEffect(() => {
    // DOM sync only: keep the newest message in view whenever the count changes.
    if (messageCount > 0) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messageCount]);

  const room = ROOMS.find((r) => r.id === activeRoom);
  return (
    <section className="chat-workspace-container" aria-labelledby="chat-heading">
      <header className="chat-toolbar">
        <button
          type="button"
          className="drawer-toggle"
          aria-expanded={drawerOpen}
          aria-controls="room-drawer"
          onClick={() => setDrawerOpen((open) => !open)}
        >
          <PanelLeft aria-hidden="true" size={18} /> Rooms
        </button>
        <h2 id="chat-heading">{room.label}</h2>
        <AuthBar />
      </header>

      <div className="chat-layout">
        <nav id="room-drawer" className="chat-drawer" data-open={drawerOpen} aria-label="Chat rooms">
          {ROOMS.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={r.id === activeRoom}
              onClick={() => {
                dispatch({ type: 'SET_ROOM', roomId: r.id });
                setDrawerOpen(false);
              }}
            >
              {r.label}
            </button>
          ))}
        </nav>

        <section className="chat-main" aria-label="Conversation">
          {loading && <p className="status-line">Loading messages…</p>}
          {error && (
            <p className="status-line error" role="alert">
              Could not load messages: {error}
            </p>
          )}
          <ol ref={listRef} className="message-list" aria-label={`Messages in ${room.label}`} aria-live="polite" aria-relevant="additions">
            {messages.map((m) => (
              <li key={m._id} className="message">
                <p className="message-meta">
                  <strong>{m.senderName}</strong>
                  {m.role === 'agent-assisted' && <span className="role-badge">agent-assisted</span>}
                  <time dateTime={m.createdAt}>{timeFormat.format(new Date(m.createdAt))}</time>
                </p>
                <p className="chat-bubble">{m.text}</p>
              </li>
            ))}
          </ol>
          <Composer roomId={activeRoom} signedIn={status === 'signed-in'} />
        </section>
      </div>
    </section>
  );
}
