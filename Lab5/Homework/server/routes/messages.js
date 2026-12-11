import { sanitizeText } from '@lab5hw/shared/sanitize';
import { Router } from 'express';
import { Message } from '../models/Message.js';
import { ROOM_IDS } from '../rooms.js';

const MAX_TEXT = 500;

/** @param {import('express').RequestHandler} requireAuth */
export function createMessagesRouter(requireAuth) {
  const router = Router();

  router.param('roomId', (req, res, next, roomId) => {
    if (!ROOM_IDS.includes(roomId)) return res.status(404).json({ error: 'Unknown room' });
    return next();
  });

  router.get('/api/v2/rooms/:roomId/messages', async (req, res) => {
    const latest = await Message.find({ roomId: req.params.roomId }).sort({ createdAt: -1, _id: -1 }).limit(50).lean();
    res.json(latest.reverse());
  });

  // Write path: token first, then explicit field picking. The broadcast happens in the Change Stream,
  // not here, so every client (including this one) receives the same event exactly once.
  router.post('/api/v2/rooms/:roomId/messages', requireAuth, async (req, res) => {
    const { text: raw, via } = req.body ?? {};
    // Zero-width / bidi / control characters are removed before the length check and the insert.
    const text = sanitizeText(raw);
    if (typeof raw !== 'string' || !text || text.length > MAX_TEXT) {
      return res.status(400).json({ error: `text must be 1-${MAX_TEXT} characters` });
    }
    const doc = await Message.create({
      roomId: req.params.roomId,
      senderUid: req.user.uid,
      senderName: (req.user.name || req.user.email || 'Anonymous viewer').slice(0, 80),
      role: via === 'agent' ? 'agent-assisted' : 'member',
      text,
    });
    res.status(201).json(doc.toJSON());
  });

  return router;
}
