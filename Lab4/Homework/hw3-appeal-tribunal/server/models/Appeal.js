import mongoose from 'mongoose';
import { OUTCOMES } from '../../../shared/appealRules.js';

const appealSchema = new mongoose.Schema(
  {
    playerID: { type: String, required: true },
    contactEmail: { type: String, required: true },
    reason: { type: String, required: true },
    evidenceUrl: { type: String, required: true },
    requestedOutcome: { type: String, enum: OUTCOMES, required: true },
    proposedDurationDays: { type: Number, default: null },
    agreeTerms: { type: Boolean, required: true },
    status: { type: String, enum: ['received'], default: 'received' },
  },
  { versionKey: false, timestamps: { createdAt: true, updatedAt: false }, strict: 'throw' }
);

export const Appeal = mongoose.models.Appeal ?? mongoose.model('Appeal', appealSchema);

export const toAppealJson = (doc) => ({
  id: String(doc._id),
  playerID: doc.playerID,
  contactEmail: doc.contactEmail,
  reason: doc.reason,
  evidenceUrl: doc.evidenceUrl,
  requestedOutcome: doc.requestedOutcome,
  proposedDurationDays: doc.proposedDurationDays,
  agreeTerms: doc.agreeTerms,
  status: doc.status,
  createdAt: doc.createdAt.toISOString(),
});
