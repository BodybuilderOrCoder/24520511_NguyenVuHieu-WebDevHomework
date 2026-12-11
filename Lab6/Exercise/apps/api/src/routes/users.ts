import { type RequestHandler, Router } from 'express';
import { HttpError } from '../lib/httpError.ts';
import { matchesDeclaredType } from '../lib/magicBytes.ts';
import { avatarUpload } from '../middleware/avatarUpload.ts';
import { requireUser } from '../middleware/verifyFirebaseToken.ts';
import { EXTENSION_BY_TYPE } from '../schemas.ts';
import type { ObjectStorage } from '../storage/objectStorage.ts';

export function createUsersRouter({ storage, auth }: { storage: ObjectStorage; auth: RequestHandler }) {
  const router = Router();
  // auth runs before Multer, so an anonymous request is rejected without parsing its body.
  router.post('/api/v2/users/me/avatar', auth, avatarUpload, async (req, res) => {
    const { uid } = requireUser(req);
    const file = req.file;
    if (!file) throw new HttpError(400, 'Send exactly one file in the "avatar" field');
    if (!matchesDeclaredType(file.buffer, file.mimetype)) {
      throw new HttpError(400, 'File content does not match its declared image type');
    }
    const type = file.mimetype as keyof typeof EXTENSION_BY_TYPE;
    const key = `avatars/${uid}.${EXTENSION_BY_TYPE[type]}`;
    await storage.putObject(key, file.buffer, type);
    res.status(201).json({ avatarUrl: `${storage.publicUrl(key)}?v=${Date.now()}` });
  });
  return router;
}
