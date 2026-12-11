import mongoose from 'mongoose';

// Ex 1.2 — legacy `likes: String` replaced by a validated numeric counter.
const evidenceReelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    videoUrl: { type: String, required: true },
    tag: { type: String, required: true, enum: ['himass', 'tanvuu'] },
    stage: { type: String, required: true, trim: true },
    fps: { type: Number, required: true, default: 60, min: 0 },
    verticalRecoilDeg: { type: Number, required: true },
    syncOffsetMs: { type: Number, default: 0 },
    endorsements: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false },
);

evidenceReelSchema.index({ createdAt: -1, endorsements: -1 });

export const EvidenceReel = mongoose.model('EvidenceReel', evidenceReelSchema);
