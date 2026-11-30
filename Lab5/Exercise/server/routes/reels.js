import { Router } from 'express';
import mongoose from 'mongoose';
import { EvidenceReel } from '../models/EvidenceReel.js';

export const reelsRouter = Router();

reelsRouter.get('/api/v2/reels', async (req, res) => {
  const reels = await EvidenceReel.find().sort({ createdAt: 1, _id: 1 }).lean();
  res.json(reels);
});

// Express 5 forwards rejected promises to the error middleware, so no try/catch + next(err) is needed.
reelsRouter.patch('/api/v2/reels/:id/endorse', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid reel id' });
  }
  // One atomic server-side operation: concurrent requests can never overwrite each other.
  const updated = await EvidenceReel.findByIdAndUpdate(
    req.params.id,
    { $inc: { endorsements: 1 } },
    { new: true, runValidators: true },
  ).lean();
  if (!updated) return res.status(404).json({ error: 'Reel not found' });
  res.status(200).json(updated);
});
