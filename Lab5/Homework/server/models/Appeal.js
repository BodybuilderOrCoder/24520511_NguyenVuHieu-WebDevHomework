import { APPEAL_LIMITS } from '@lab5hw/shared/appeal';
import mongoose from 'mongoose';

// HW2 — a staged community appeal. Text comes from a person or an agent; every number in
// metricsSnapshot is computed by the server from its own telemetry at creation time.
const appealSchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvidenceReel', required: true },
    authorUid: { type: String, required: true, index: true },
    authorName: { type: String, required: true, maxlength: 80 },
    title: { type: String, required: true, maxlength: APPEAL_LIMITS.title.max },
    summary: { type: String, required: true, maxlength: APPEAL_LIMITS.summary.max },
    evidencePoints: {
      type: [{ type: String, maxlength: APPEAL_LIMITS.point.max }],
      validate: (v) => v.length >= APPEAL_LIMITS.points.min && v.length <= APPEAL_LIMITS.points.max,
    },
    source: { type: String, enum: ['human', 'agent'], default: 'human' },
    status: { type: String, enum: ['draft'], default: 'draft' },
    flags: { type: [String], default: [] },
    metricsSnapshot: {
      fpsMean: Number,
      stabilityPct: Number,
      recoilMeanDeg: Number,
      desyncMaxMs: Number,
      badge: String,
      verdict: String,
    },
  },
  { timestamps: true, versionKey: false },
);

appealSchema.index({ authorUid: 1, createdAt: -1 });

export const Appeal = mongoose.model('Appeal', appealSchema);
