import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { auth } from '../lib/firebase.js';

/** Subscribes to Firebase Auth. `status` starts as 'loading' until Firebase reports the first state. */
export function useAuthUser() {
  const [state, setState] = useState({ status: 'loading', user: null });
  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        setState({ status: user ? 'signed-in' : 'signed-out', user });
      }),
    [],
  );
  return state;
}
