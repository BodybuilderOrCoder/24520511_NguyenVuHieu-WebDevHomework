import mongoose from 'mongoose';

const violationSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    severity: { type: Number, required: true, min: 1, max: 5 },
    evidenceUrl: { type: String, required: true },
  },
  { _id: false }
);

const dossierSchema = new mongoose.Schema(
  {
    playerID: { type: String, required: true, unique: true, lowercase: true, trim: true },
    displayName: { type: String, required: true },
    team: { type: String, required: true },
    violations: { type: [violationSchema], default: [] },
    sanction: {
      type: { type: String, required: true },
      durationDays: { type: Number, required: true, min: 0 },
      issuedAt: { type: Date, required: true },
    },
    appealDeadline: { type: Date, required: true },
  },
  { versionKey: false }
);

export const Dossier = mongoose.models.Dossier ?? mongoose.model('Dossier', dossierSchema);

/** Lean document → API shape (no `_id`, dates as ISO 8601). */
export const toDossierJson = ({ playerID, displayName, team, violations, sanction, appealDeadline }) => ({
  playerID,
  displayName,
  team,
  violations,
  sanction: { type: sanction.type, durationDays: sanction.durationDays, issuedAt: sanction.issuedAt.toISOString() },
  appealDeadline: appealDeadline.toISOString(),
});
