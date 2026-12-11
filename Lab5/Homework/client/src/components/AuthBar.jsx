import { LogIn, LogOut } from 'lucide-react';
import { useAuthUser } from '../hooks/useAuthUser.js';
import { signInWithGoogle, signOutUser } from '../lib/firebase.js';

/** Global Google sign-in (Firebase v10+ modular). Signing reels, drafting appeals and chatting need it. */
export function AuthBar() {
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
      <span className="auth-name">Signed in as {user.displayName || user.email}</span>
      <button type="button" onClick={() => signOutUser()}>
        <LogOut aria-hidden="true" size={18} /> Sign out
      </button>
    </p>
  );
}
