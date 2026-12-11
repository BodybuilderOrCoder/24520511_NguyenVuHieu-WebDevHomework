/**
 * HW2 page-side limiter for read-only tools (Slide 31: 100 req/min). Sliding window: a call is allowed
 * when fewer than `limit` calls happened in the last `windowMs`. The API enforces the same limit per IP.
 */
export function createRateLimiter({ limit = 100, windowMs = 60_000, now = () => Date.now() } = {}) {
  const calls = [];
  return {
    take() {
      const t = now();
      while (calls.length && t - calls[0] >= windowMs) calls.shift();
      if (calls.length >= limit) {
        const retryInS = Math.ceil((windowMs - (t - calls[0])) / 1000);
        throw new Error(`Rate limit: ${limit} read calls per minute — retry in ${retryInS} s`);
      }
      calls.push(t);
    },
  };
}
