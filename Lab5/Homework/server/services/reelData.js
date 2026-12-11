import mongoose from 'mongoose';
import { HttpError } from '../lib/httpError.js';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { ReelTelemetry } from '../models/ReelTelemetry.js';

/** 400 for a malformed id, 404 when the reel or its telemetry is missing. */
export async function loadReelWithTelemetry(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid reel id');
  const [reel, telemetry] = await Promise.all([EvidenceReel.findById(id).lean(), ReelTelemetry.findOne({ reelId: id }).lean()]);
  if (!reel || !telemetry) throw new HttpError(404, 'Reel not found');
  return { reel, telemetry };
}
