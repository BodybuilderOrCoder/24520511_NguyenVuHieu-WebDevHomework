import { randomUUID } from 'node:crypto';
import { type RequestHandler, Router } from 'express';
import { requireUser } from '../middleware/verifyFirebaseToken.ts';
import { EXTENSION_BY_TYPE, SignRequestSchema } from '../schemas.ts';
import type { ObjectStorage } from '../storage/objectStorage.ts';

/**
 * Sprint 2 — POST /api/v2/media/sign. Order matters: Bearer guard (401) → Zod (400) → sign.
 * The key is derived from the *verified* uid, so a signed URL can only ever write into the caller's prefix.
 */
export function createMediaRouter({ storage, auth }: { storage: ObjectStorage; auth: RequestHandler }) {
  const router = Router();
  router.post('/api/v2/media/sign', auth, async (req, res) => {
    const { uid } = requireUser(req);
    const { mimeType, size } = SignRequestSchema.parse(req.body);
    const key = `evidence/${uid}/${randomUUID()}.${EXTENSION_BY_TYPE[mimeType]}`;
    const { uploadUrl, expiresIn } = await storage.presignPut({ key, contentType: mimeType, contentLength: size });
    res.json({ uploadUrl, publicUrl: storage.publicUrl(key), key, expiresIn });
  });
  return router;
}
