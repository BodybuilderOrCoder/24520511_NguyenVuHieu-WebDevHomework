import { useEffect } from 'react';
import { useAppDispatch } from '../context/appContexts.js';
import { fetchMySignatures } from '../lib/api.js';
import { currentIdToken } from '../lib/firebase.js';
import { useAuthUser } from './useAuthUser.js';

/**
 * Loads which reels the signed-in person already signed, once per uid, abortable. The list is only a
 * UI hint: the server's unique index (409) stays the source of truth if it is stale.
 */
export function useMySignatures() {
  const dispatch = useAppDispatch();
  const { user } = useAuthUser();
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid) return undefined;
    const controller = new AbortController();
    currentIdToken()
      .then((token) => fetchMySignatures(token, controller.signal))
      .then(({ reelIds }) => dispatch({ type: 'SIGNATURES_LOADED', uid, reelIds }))
      .catch(() => {}); // aborted, or offline: buttons stay enabled and the API answers 409 if needed
    return () => controller.abort();
  }, [uid, dispatch]);
}
