import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { Profile, toProfileJson } from './models/Profile.js';
import { DIRECTIONS, Swipe, toSwipeJson } from './models/Swipe.js';

const isObjectId = (value) => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);

/**
 * Picks and validates only the allowed fields — never spreads req.body into a document.
 * @returns {{ value: { profileId: string, direction: string } } | { error: string }}
 */
export function parseSwipePayload(body) {
  const { profileId, direction } = body ?? {};
  if (!isObjectId(profileId)) {
    return { error: 'profileId must be a valid ObjectId' };
  }
  if (!DIRECTIONS.includes(direction)) {
    return { error: `direction must be one of: ${DIRECTIONS.join(', ')}` };
  }
  return { value: { profileId, direction } };
}

export function createApp({ clientOrigin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5174' } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/profiles', async (req, res) => {
    const profiles = await Profile.find().sort({ _id: 1 }).lean();
    res.json(profiles.map(toProfileJson));
  });

  app.get('/api/swipes', async (req, res) => {
    const swipes = await Swipe.find().sort({ createdAt: 1, _id: 1 }).lean();
    res.json(swipes.map(toSwipeJson));
  });

  app.post('/api/swipe', async (req, res) => {
    const parsed = parseSwipePayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }
    const exists = await Profile.exists({ _id: parsed.value.profileId });
    if (!exists) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    const swipe = await Swipe.create(parsed.value);
    res.status(201).json(toSwipeJson(swipe));
  });

  app.delete('/api/swipe/:id', async (req, res) => {
    const { id } = req.params;
    const deleted = isObjectId(id) ? await Swipe.findByIdAndDelete(id).lean() : null;
    if (!deleted) {
      return res.status(404).json({ error: 'Swipe not found' });
    }
    res.status(204).end();
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Express 5 forwards rejected promises from async handlers here — no unhandled rejections.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON body' });
    }
    if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
