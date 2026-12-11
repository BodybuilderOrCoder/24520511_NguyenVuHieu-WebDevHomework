import { createHmac } from 'node:crypto';

/**
 * HW1 voter fingerprint. The slide's `sha256(req.ip + uid)` changes whenever the same person switches
 * network (so they could sign twice) and behind a proxy every user shares the proxy's IP. A keyed HMAC of
 * the verified uid is stable per person and cannot be reversed or recomputed without the server secret.
 */
export function hashVoter(uid, secret) {
  if (!secret) throw new Error('VOTER_HASH_SECRET missing — set it in .env');
  return createHmac('sha256', secret).update(String(uid)).digest('hex');
}
