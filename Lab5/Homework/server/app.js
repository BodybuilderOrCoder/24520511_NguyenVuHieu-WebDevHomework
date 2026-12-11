import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { buildCsp } from './config.js';
import { HttpError } from './lib/httpError.js';
import { createVerifyFirebaseToken, firebaseAdminVerifier } from './middleware/verifyFirebaseToken.js';
import { createAppealsRouter } from './routes/appeals.js';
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
 *   staticDir?: string | null,
 *   csp?: ReturnType<typeof buildCsp>,
 *   trustProxy?: number | false,
 * }} [options]
 */
export function createApp({
  clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  verifyIdToken = firebaseAdminVerifier(),
  stats = () => ({}),
  voterSecret = process.env.VOTER_HASH_SECRET,
  readLimit = Number(process.env.READ_RATE_LIMIT || 100),
  staticDir = null,
  csp = buildCsp(process.env),
  trustProxy = false,
} = {}) {
  if (!voterSecret) throw new Error('VOTER_HASH_SECRET missing — copy .env.example to .env');
  const app = express();
  app.disable('x-powered-by');
  // Behind Render/Railway the client IP (rate limit key) is in X-Forwarded-For from ONE trusted hop.
  if (trustProxy) app.set('trust proxy', trustProxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          ...csp,
          styleSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
      // signInWithPopup talks to its popup through window.opener; plain same-origin would cut it off.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    }),
  );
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
  app.use(createAppealsRouter({ requireAuth }));
  app.use(createMessagesRouter(requireAuth));

  // HW3 production: the API also serves the built client (one origin → no CORS, one deploy unit).
  if (staticDir) {
    app.use(
      express.static(staticDir, {
        index: false,
        setHeaders(res, file) {
          const hashed = file.includes(`${path.sep}assets${path.sep}`);
          res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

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
