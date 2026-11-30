import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

/**
 * Default verifier: firebase-admin (modular API). With FIREBASE_AUTH_EMULATOR_HOST set, firebase-admin
 * accepts Auth Emulator tokens for a demo-* project, so no service-account key is needed in development.
 * Created lazily so importing this module never needs credentials.
 */
export function firebaseAdminVerifier(projectId = process.env.FIREBASE_PROJECT_ID) {
  return (token) => {
    const app = getApps()[0] ?? initializeApp({ projectId });
    return getAuth(app).verifyIdToken(token);
  };
}

/**
 * Express 5 guard (Slide 32). Missing header → 401 "Missing token"; bad token → 401 "Unauthorized".
 * Runs before any MongoDB write.
 * @param {(token: string) => Promise<{ uid: string, name?: string, email?: string }>} verifyIdToken
 */
export function createVerifyFirebaseToken(verifyIdToken) {
  return async function verifyFirebaseToken(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing token' });
    }
    const token = authHeader.slice('Bearer '.length).trim();
    try {
      req.user = await verifyIdToken(token);
    } catch {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    return next();
  };
}
