import { onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { auth } from '../lib/firebase';

/**
 * Ex 0.1 — kills the legacy `useEffect(..., [user, username])` keystroke storm: the auth listener is
 * subscribed exactly once per mount and unsubscribed on unmount. Form state never re-runs this effect.
 */
export function useAuthUser() {
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({ user: null, ready: false });
  useEffect(() => onAuthStateChanged(auth, (user) => setState({ user, ready: true })), []);
  return state;
}
