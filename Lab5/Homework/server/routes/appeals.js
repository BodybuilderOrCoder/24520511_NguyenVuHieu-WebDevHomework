import { parseAppealDraft } from '@lab5hw/shared/appeal';
import { detectInjection } from '@lab5hw/shared/sanitize';
import { Router } from 'express';
import { BAN_FLAGS } from '../data/caseTimeline.js';
import { compareBanTimeline } from '../lib/banTimeline.js';
import { HttpError } from '../lib/httpError.js';
import { summarizeTelemetry } from '../lib/telemetryStats.js';
import { Appeal } from '../models/Appeal.js';
import { loadReelWithTelemetry } from '../services/reelData.js';

const SOURCES = ['human', 'agent'];

/** HW2 — the same endpoint serves the human form and the consent-gated `draftCommunityAppeal` tool. */
export function createAppealsRouter({ requireAuth }) {
  const router = Router();

  router.post('/api/v2/appeals', requireAuth, async (req, res) => {
    const { source = 'human', ...input } = req.body ?? {};
    if (!SOURCES.includes(source)) throw new HttpError(400, 'source must be human or agent');
    const parsed = parseAppealDraft(input); // sanitise, then strict Zod validation (unknown keys → 400)
    if (!parsed.ok) throw new HttpError(400, 'Invalid appeal draft', { issues: parsed.issues });

    const { reelId, ...text } = parsed.data;
    const { reel, telemetry } = await loadReelWithTelemetry(reelId);
    const summary = summarizeTelemetry(telemetry.samples);
    const { verdict } = compareBanTimeline(reel, telemetry, BAN_FLAGS);
    const flags = [...new Set([text.title, text.summary, ...text.evidencePoints].flatMap(detectInjection))];

    const appeal = await Appeal.create({
      reelId,
      authorUid: req.user.uid,
      authorName: (req.user.name || req.user.email || 'Anonymous viewer').slice(0, 80),
      ...text,
      source,
      flags,
      metricsSnapshot: {
        fpsMean: summary.fpsMean,
        stabilityPct: summary.stabilityPct,
        recoilMeanDeg: summary.recoilMeanDeg,
        desyncMaxMs: summary.desyncMaxMs,
        badge: summary.badge,
        verdict,
      },
    });
    res.status(201).json(appeal.toJSON());
  });

  router.get('/api/v2/me/appeals', requireAuth, async (req, res) => {
    res.json(await Appeal.find({ authorUid: req.user.uid }).sort({ createdAt: -1, _id: -1 }).limit(20).lean());
  });

  return router;
}
