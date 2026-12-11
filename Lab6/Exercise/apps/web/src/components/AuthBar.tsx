import type { User } from 'firebase/auth';
import { signOutUser } from '../lib/firebase';

export function AuthBar({ user, ready, onSignIn }: { user: User | null; ready: boolean; onSignIn: () => void }) {
  if (!ready) return <p className="auth-bar" aria-live="polite">Checking session…</p>;
  if (!user) {
    return (
      <div className="auth-bar">
        <button type="button" className="button button--primary" onClick={onSignIn}>
          Sign in
        </button>
      </div>
    );
  }
  return (
    <div className="auth-bar">
      <p className="auth-bar__user">
        Signed in as <strong>{user.displayName ?? user.email}</strong>
      </p>
      <button type="button" className="button" onClick={() => void signOutUser()}>
        Sign out
      </button>
    </div>
  );
}
