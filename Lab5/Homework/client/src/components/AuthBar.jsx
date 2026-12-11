import { LogIn, LogOut } from 'lucide-react';
import { useAuthUser } from '../hooks/useAuthUser.js';
import { signInWithGoogle, signOutUser } from '../lib/firebase.js';

/**
 * Global Google sign-in (Firebase v10+ modular). Signing reels, drafting appeals and chatting need it.
 * Labels sit in `.auth-label` so phones can show icon-only 44px buttons while the accessible name stays.
 */
export function AuthBar() {
  const { status, user } = useAuthUser();
  if (status === 'loading') {
    return (
      <p className="auth-bar">
        <span className="auth-label">Checking sign-in…</span>
      </p>
    );
  }
  if (status === 'signed-out') {
    return (
      <p className="auth-bar">
        <button type="button" onClick={() => signInWithGoogle().catch(() => {})}>
          <LogIn aria-hidden="true" size={18} /> <span className="auth-label">Sign in with Google</span>
        </button>
      </p>
    );
  }
  return (
    <p className="auth-bar">
      <span className="auth-name auth-label">Signed in as {user.displayName || user.email}</span>
      <button type="button" onClick={() => signOutUser()}>
        <LogOut aria-hidden="true" size={18} /> <span className="auth-label">Sign out</span>
      </button>
    </p>
  );
}
