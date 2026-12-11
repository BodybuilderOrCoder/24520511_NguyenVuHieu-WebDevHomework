import { PLAYERS, ZONE_IDS } from '@lab5hw/shared/telemetry';
import mongoose from 'mongoose';

// Ex 1.2 numeric counter + HW1 case metadata (match, server zone, recording time).
const evidenceReelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    videoUrl: { type: String, required: true },
    tag: { type: String, required: true, enum: PLAYERS },
    stage: { type: String, required: true, trim: true },
    zone: { type: String, required: true, enum: ZONE_IDS },
    matchId: { type: String, required: true, trim: true },
    recordedAt: { type: Date, required: true },
    fps: { type: Number, required: true, default: 60, min: 0 },
    verticalRecoilDeg: { type: Number, required: true },
    syncOffsetMs: { type: Number, default: 0 },
    endorsements: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false },
);

evidenceReelSchema.index({ createdAt: -1, endorsements: -1 });
evidenceReelSchema.index({ tag: 1, stage: 1, zone: 1 });

export const EvidenceReel = mongoose.model('EvidenceReel', evidenceReelSchema);
