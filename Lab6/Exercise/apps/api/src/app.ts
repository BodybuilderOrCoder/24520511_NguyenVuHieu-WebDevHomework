import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { STORIES } from './data/stories.ts';
import { HttpError } from './lib/httpError.ts';
import { multerErrorMessage } from './middleware/avatarUpload.ts';
import { createVerifyFirebaseToken, firebaseAdminVerifier, type VerifyIdToken } from './middleware/verifyFirebaseToken.ts';
import { createMediaRouter } from './routes/media.ts';
import { createPostsRouter } from './routes/posts.ts';
import { createUsersRouter } from './routes/users.ts';
import type { ObjectStorage } from './storage/objectStorage.ts';

export interface AppOptions {
  storage: ObjectStorage;
  clientOrigin?: string;
  verifyIdToken?: VerifyIdToken;
  stats?: () => object;
}

/** Builds the Express 5 app without listening, so Supertest can import it. */
export function createApp({ storage, clientOrigin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173', verifyIdToken = firebaseAdminVerifier(), stats = () => ({}) }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    });
    next();
  });
  // Array form: the header is only sent when the request Origin is on the allow-list (a string is echoed to everyone).
  app.use(cors({ origin: [clientOrigin] }));
  app.use(express.json({ limit: '10kb' }));

  const auth = createVerifyFirebaseToken(verifyIdToken);
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/api/v2/realtime/stats', (_req, res) => {
    res.json(stats());
  });
  app.get('/api/v2/stories', (_req, res) => {
    res.json(STORIES);
  });
  app.use(createMediaRouter({ storage, auth }));
  app.use(createPostsRouter({ storage, auth }));
  app.use(createUsersRouter({ storage, auth }));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Central error handler: Express 5 forwards rejected async handlers here automatically.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: 'Invalid request', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
    } else if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
    } else if (err instanceof multer.MulterError) {
      res.status(400).json({ error: multerErrorMessage(err) });
    } else if (err instanceof Error && (err.name === 'ValidationError' || (err as { type?: string }).type === 'entity.parse.failed')) {
      res.status(400).json({ error: err.name === 'ValidationError' ? err.message : 'Malformed JSON body' });
    } else {
      console.error(err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
  return app;
}
