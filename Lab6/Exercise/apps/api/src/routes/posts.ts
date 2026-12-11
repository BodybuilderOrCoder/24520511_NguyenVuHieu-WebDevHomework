import { type RequestHandler, Router } from 'express';
import { HttpError } from '../lib/httpError.ts';
import { SNIFF_BYTES, detectImageType } from '../lib/magicBytes.ts';
import { displayName, requireUser } from '../middleware/verifyFirebaseToken.ts';
import { Post, serializePost } from '../models/Post.ts';
import { CreatePostSchema } from '../schemas.ts';
import type { ObjectStorage } from '../storage/objectStorage.ts';

const FEED_LIMIT = 20;

export function createPostsRouter({ storage, auth }: { storage: ObjectStorage; auth: RequestHandler }) {
  const router = Router();

  // Express 5: a rejected promise reaches the central error handler — no try/catch boilerplate.
  router.get('/api/v2/posts', async (_req, res) => {
    const posts = await Post.find().sort({ createdAt: -1 }).limit(FEED_LIMIT).lean();
    res.json(posts.map(serializePost));
  });

  // Ex 1.1 step 3: the client sends only the CDN URL + caption. Before persisting we prove that the URL is
  // ours, inside the caller's own prefix, that the object exists, and that its bytes are really an image.
  router.post('/api/v2/posts', auth, async (req, res) => {
    const user = requireUser(req);
    const { caption, mediaUrl } = CreatePostSchema.parse(req.body);

    const key = storage.keyFromPublicUrl(mediaUrl);
    if (!key?.startsWith(`evidence/${user.uid}/`)) {
      throw new HttpError(400, 'mediaUrl must point to evidence you uploaded through /api/v2/media/sign');
    }
    const head = await storage.readPrefix(key, SNIFF_BYTES);
    if (!head) throw new HttpError(400, 'Uploaded object not found — upload it before creating the post');
    if (!detectImageType(head)) throw new HttpError(400, 'Uploaded object is not a valid image (magic bytes)');

    const post = await Post.create({ authorUid: user.uid, username: displayName(user), caption, mediaUrl });
    res.status(201).json(serializePost(post));
  });

  return router;
}
