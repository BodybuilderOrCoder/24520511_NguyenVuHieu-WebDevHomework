import { Router } from 'express';
import { hashVoter } from '../lib/voterHash.js';
import { AppealSignature } from '../models/AppealSignature.js';

/** Per-user reads. Everything here sits behind the Firebase token guard. */
export function createMeRouter({ requireAuth, voterSecret }) {
  const router = Router();
  router.use('/api/v2/me', requireAuth);

  router.get('/api/v2/me/signatures', async (req, res) => {
    const rows = await AppealSignature.find({ voterHash: hashVoter(req.user.uid, voterSecret) }, { reelId: 1 }).lean();
    res.json({ reelIds: rows.map((row) => String(row.reelId)) });
  });

  return router;
}
