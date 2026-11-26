export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

async function readError(response) {
  try {
    const body = await response.json();
    if (body?.error) return body.error;
  } catch {
    // Non-JSON error body — fall back to the status code.
  }
  return `HTTP ${response.status}`;
}

async function request(path, init) {
  const response = await fetch(`${API_BASE}${path}`, init);
  if (!response.ok) throw new Error(await readError(response));
  return response.status === 204 ? null : response.json();
}

/** @param {AbortSignal} [signal] */
export const fetchProfiles = (signal) => request('/api/profiles', { signal });

/** @param {{ profileId: string, direction: 'left' | 'right' | 'up' }} payload */
export const postSwipe = ({ profileId, direction }) =>
  request('/api/swipe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profileId, direction }),
  });

/** @param {string} swipeId */
export const deleteSwipe = (swipeId) => request(`/api/swipe/${encodeURIComponent(swipeId)}`, { method: 'DELETE' });

export const swipeApi = { postSwipe, deleteSwipe };
