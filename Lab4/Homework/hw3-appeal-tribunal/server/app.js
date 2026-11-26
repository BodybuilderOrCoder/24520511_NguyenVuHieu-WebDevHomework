import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { normalizeAppeal, validateAppeal } from '../../shared/appealRules.js';
import { Appeal, toAppealJson } from './models/Appeal.js';
import { Dossier, toDossierJson } from './models/Dossier.js';

/**
 * @param {{ clientOrigin?: string, now?: () => number }} [options]  `now` is injectable so tests can move the clock.
 */
export function createApp({ clientOrigin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5175', now = Date.now } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/time', (req, res) => {
    res.json({ now: new Date(now()).toISOString() });
  });

  app.get('/api/dossiers', async (req, res) => {
    const dossiers = await Dossier.find().sort({ playerID: 1 }).lean();
    res.json(dossiers.map(toDossierJson));
  });

  app.get('/api/dossiers/:playerID', async (req, res) => {
    const dossier = await Dossier.findOne({ playerID: String(req.params.playerID).toLowerCase() }).lean();
    if (!dossier) return res.status(404).json({ error: 'Dossier not found' });
    res.json(toDossierJson(dossier));
  });

  app.post('/api/appeals', async (req, res) => {
    const body = req.body ?? {};
    const playerID = typeof body.playerID === 'string' ? body.playerID.toLowerCase() : '';
    const dossier = playerID ? await Dossier.findOne({ playerID }).lean() : null;
    if (!dossier) return res.status(404).json({ error: 'Dossier not found' });

    // The server owns the clock: a client that ignores its own timer still gets 409.
    if (now() >= dossier.appealDeadline.getTime()) {
      return res
        .status(409)
        .json({ error: `The appeal window for ${playerID} closed at ${dossier.appealDeadline.toISOString()}` });
    }

    // Same module as the React form → same errors for the same input.
    const errors = validateAppeal(body, { sanctionDays: dossier.sanction.durationDays });
    if (Object.keys(errors).length > 0) return res.status(400).json({ errors });

    const appeal = await Appeal.create({ playerID, ...normalizeAppeal(body) });
    res.status(201).json(toAppealJson(appeal));
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large (max 10kb)' });
    if (err instanceof mongoose.Error.ValidationError) return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
