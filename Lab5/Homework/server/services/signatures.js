import mongoose from 'mongoose';
import { HttpError } from '../lib/httpError.js';
import { AppealSignature } from '../models/AppealSignature.js';
import { EvidenceReel } from '../models/EvidenceReel.js';

/**
 * HW1 idempotent signature (Slide 30): insert the (reel, voter) row and $inc the counter in ONE
 * transaction. E11000 → 409 with no increment; any other failure rolls both writes back, so there is
 * never a signature without its count or a count without its signature.
 */
export async function signReel(reelId, voterHash) {
  if (!(await EvidenceReel.exists({ _id: reelId }))) throw new HttpError(404, 'Reel not found');

  const session = await mongoose.startSession();
  let updated = null;
  try {
    // withTransaction retries transient write conflicts (many people signing the same reel at once).
    await session.withTransaction(async () => {
      await AppealSignature.create([{ reelId, voterHash }], { session });
      updated = await EvidenceReel.findByIdAndUpdate(
        reelId,
        { $inc: { endorsements: 1 } },
        { new: true, runValidators: true, session },
      ).lean();
      if (!updated) throw new HttpError(404, 'Reel not found');
    });
  } catch (err) {
    if (err?.code === 11000) throw new HttpError(409, 'Already signed');
    throw err;
  } finally {
    await session.endSession();
  }
  return updated;
}
