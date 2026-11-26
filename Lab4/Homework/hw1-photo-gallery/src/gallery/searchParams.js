/**
 * Returns a copy of `prev` with one key set (or removed when `value` is null).
 * Used as the updater for setSearchParams so every other param survives — never `setSearchParams({})`.
 * @param {URLSearchParams} prev
 * @param {string} key
 * @param {string | null} value
 */
export function withParam(prev, key, value) {
  const next = new URLSearchParams(prev);
  if (value === null) {
    next.delete(key);
  } else {
    next.set(key, value);
  }
  return next;
}
