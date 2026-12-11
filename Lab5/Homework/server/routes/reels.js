import { PLAYERS, STAGES, ZONE_IDS } from '@lab5hw/shared/telemetry';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { BAN_FLAGS } from '../data/caseTimeline.js';
import { compareBanTimeline } from '../lib/banTimeline.js';
import { HttpError } from '../lib/httpError.js';
import { summarizeTelemetry } from '../lib/telemetryStats.js';
import { hashVoter } from '../lib/voterHash.js';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { ReelTelemetry } from '../models/ReelTelemetry.js';
import { signReel } from '../services/signatures.js';

const listQuery = z.object({
  player: z.enum(PLAYERS).optional(),
  stage: z.enum(STAGES).optional(),
  zone: z.enum(ZONE_IDS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const reelIdOr400 = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid reel id');
  return id;
};

async function loadReelWithTelemetry(id) {
  reelIdOr400(id);
  const [reel, telemetry] = await Promise.all([EvidenceReel.findById(id).lean(), ReelTelemetry.findOne({ reelId: id }).lean()]);
  if (!reel || !telemetry) throw new HttpError(404, 'Reel not found');
  return { reel, telemetry };
}

/**
 * @param {{ requireAuth: import('express').RequestHandler, voterSecret: string }} deps
 */
export function createReelsRouter({ requireAuth, voterSecret }) {
  const router = Router();

  router.get('/api/v2/reels', async (req, res) => {
    const parsed = listQuery.safeParse(req.query);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
    const { player, stage, zone, page, limit } = parsed.data;
    const filter = { ...(player && { tag: player }), ...(stage && { stage }), ...(zone && { zone }) };
    const [items, total] = await Promise.all([
      EvidenceReel.find(filter).sort({ recordedAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      EvidenceReel.countDocuments(filter),
    ]);
    res.json({ items, total, page, limit });
  });

  router.get('/api/v2/reels/:id/telemetry', async (req, res) => {
    const { reel, telemetry } = await loadReelWithTelemetry(req.params.id);
    res.json({
      reelId: String(reel._id),
      sampleIntervalMs: telemetry.sampleIntervalMs,
      samples: telemetry.samples,
      summary: summarizeTelemetry(telemetry.samples),
    });
  });

  router.get('/api/v2/reels/:id/ban-comparison', async (req, res) => {
    const { reel, telemetry } = await loadReelWithTelemetry(req.params.id);
    res.json(compareBanTimeline(reel, telemetry, BAN_FLAGS));
  });

  // Slide 30 (POST …/signatures, 201) and Slide 19 (PATCH …/endorse, 200) share one transaction.
  const sign = (status) => async (req, res) => {
    const reel = await signReel(reelIdOr400(req.params.id), hashVoter(req.user.uid, voterSecret));
    res.status(status).json(reel);
  };
  router.post('/api/v2/reels/:id/signatures', requireAuth, sign(201));
  router.patch('/api/v2/reels/:id/endorse', requireAuth, sign(200));

  return router;
}
