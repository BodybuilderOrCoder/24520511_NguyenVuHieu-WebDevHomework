import mongoose from 'mongoose';

const sampleSchema = new mongoose.Schema(
  { tMs: Number, fps: Number, recoilDeg: Number, desyncMs: Number },
  { _id: false },
);

// HW1/HW2 — sub-second telemetry per reel (sample data), kept out of the reel document so the feed stays small.
const reelTelemetrySchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvidenceReel', required: true, unique: true },
    sampleIntervalMs: { type: Number, required: true, min: 1 },
    samples: { type: [sampleSchema], default: [] },
  },
  { versionKey: false },
);

export const ReelTelemetry = mongoose.model('ReelTelemetry', reelTelemetrySchema);
