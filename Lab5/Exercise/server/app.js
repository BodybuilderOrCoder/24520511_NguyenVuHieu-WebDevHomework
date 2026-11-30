import cors from 'cors';
import express from 'express';
import { reelsRouter } from './routes/reels.js';

/**
 * Builds the Express 5 app without listening, so Supertest can import it.
 * @param {{ clientOrigin?: string }} [options]
 */
export function createApp({ clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173' } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use(reelsRouter);

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  // Central error handler: Express 5 routes reach it automatically when an async handler rejects.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.name === 'ValidationError' || err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}
