import type { NextFunction, Request, Response } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface VerifiedUser {
  uid: string;
  name?: string;
  email?: string;
}
export type VerifyIdToken = (token: string) => Promise<VerifiedUser>;

declare module 'express-serve-static-core' {
  interface Request {
    user?: VerifiedUser;
  }
}

/**
 * Default verifier: firebase-admin modular API. With FIREBASE_AUTH_EMULATOR_HOST set it accepts Auth
 * Emulator tokens for a demo-* project, so no service-account key exists in development.
 */
export function firebaseAdminVerifier(projectId = process.env.FIREBASE_PROJECT_ID): VerifyIdToken {
  return async (token) => {
    const app = getApps()[0] ?? initializeApp(projectId ? { projectId } : {});
    const decoded = await getAuth(app).verifyIdToken(token);
    const user: VerifiedUser = { uid: decoded.uid };
    if (typeof decoded.name === 'string') user.name = decoded.name;
    if (decoded.email) user.email = decoded.email;
    return user;
  };
}

/** Bearer guard: runs before any body parsing / storage call. Missing → 401 "Missing token", bad → 401 "Unauthorized". */
export function createVerifyFirebaseToken(verifyIdToken: VerifyIdToken) {
  return async function verifyFirebaseToken(req: Request, res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing token' });
      return;
    }
    try {
      req.user = await verifyIdToken(header.slice('Bearer '.length).trim());
    } catch {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    next();
  };
}

/** Narrows `req.user` after the guard ran (throws if a route forgot the guard). */
export function requireUser(req: Request): VerifiedUser {
  if (!req.user) throw new Error('verifyFirebaseToken must run before this handler');
  return req.user;
}

export const displayName = (user: VerifiedUser) =>
  (user.name?.trim() || user.email?.split('@')[0] || 'Anonymous').slice(0, 40);
