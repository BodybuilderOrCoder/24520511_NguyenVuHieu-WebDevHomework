import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from './lib/httpError.js';
import { createVerifyFirebaseToken, firebaseAdminVerifier } from './middleware/verifyFirebaseToken.js';
import { caseRouter } from './routes/case.js';
import { createMeRouter } from './routes/me.js';
import { createMessagesRouter } from './routes/messages.js';
import { createReelsRouter } from './routes/reels.js';

/**
 * Builds the Express 5 app without listening, so Supertest can import it.
 * @param {{
 *   clientOrigin?: string,
 *   verifyIdToken?: (token: string) => Promise<object>,
 *   stats?: () => object,
 *   voterSecret?: string,
 *   readLimit?: number,
 * }} [options]
 */
export function createApp({
  clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  verifyIdToken = firebaseAdminVerifier(),
  stats = () => ({}),
  voterSecret = process.env.VOTER_HASH_SECRET,
  readLimit = Number(process.env.READ_RATE_LIMIT || 100),
} = {}) {
  if (!voterSecret) throw new Error('VOTER_HASH_SECRET missing — copy .env.example to .env');
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '10kb' }));

  // HW2: reads (what agents call most) are limited per IP; 429 carries Retry-After.
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: readLimit,
      skip: (req) => req.method !== 'GET',
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many requests — limit is 100 reads per minute' },
    }),
  );

  const requireAuth = createVerifyFirebaseToken(verifyIdToken);
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.get('/api/v2/realtime/stats', (req, res) => res.json(stats()));
  app.use(createReelsRouter({ requireAuth, voterSecret }));
  app.use(caseRouter);
  app.use(createMeRouter({ requireAuth, voterSecret }));
  app.use(createMessagesRouter(requireAuth));

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  // Central error handler: Express 5 routes reach it automatically when an async handler rejects.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra });
    if (err.name === 'ValidationError' || err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}
