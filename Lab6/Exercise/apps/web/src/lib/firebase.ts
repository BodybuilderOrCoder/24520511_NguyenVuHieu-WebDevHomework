// Ex 0.1 — Firebase v10+ modular SDK (tree-shakeable). Replaces the legacy v8 namespace
// (`firebase.initializeApp`, `firebase.auth()`). All values are public VITE_* config, not secrets.
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import type { RegisterInput, SignInInput } from '../types/auth';
import { env } from './env';

const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});

export const auth = getAuth(app);
if (env.VITE_FIREBASE_AUTH_EMULATOR) {
  connectAuthEmulator(auth, env.VITE_FIREBASE_AUTH_EMULATOR, { disableWarnings: true });
}

export const signIn = ({ email, password }: SignInInput) => signInWithEmailAndPassword(auth, email, password);

export async function register({ email, password, displayName }: RegisterInput) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName });
  // Refresh so the next ID token carries the `name` claim the API uses as username.
  await credential.user.getIdToken(true);
  return credential;
}

export const signOutUser = () => signOut(auth);

/** Fresh Firebase ID token for the Bearer header. */
export async function requireIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to upload evidence');
  return user.getIdToken();
}
