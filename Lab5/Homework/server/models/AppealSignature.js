import mongoose from 'mongoose';

// HW1 — one row per (reel, person). The compound unique index is what makes signing idempotent:
// a second insert fails with E11000 inside the same transaction as the $inc.
const appealSignatureSchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvidenceReel', required: true },
    voterHash: { type: String, required: true, match: /^[a-f\d]{64}$/ },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

appealSignatureSchema.index({ reelId: 1, voterHash: 1 }, { unique: true });
appealSignatureSchema.index({ voterHash: 1 });

export const AppealSignature = mongoose.model('AppealSignature', appealSignatureSchema);
