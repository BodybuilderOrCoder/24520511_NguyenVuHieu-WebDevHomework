// All network access goes through here. The base URL is a public VITE_* value, never a secret.
// An empty VITE_API_URL (production build served by the API itself) means "same origin".
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

async function request(path, { signal, method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, {
    method,
    signal,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `HTTP ${res.status}`);
    error.status = res.status;
    error.issues = data.issues;
    throw error;
  }
  return data;
}

const id = (value) => encodeURIComponent(value);

// HW1
export const fetchReels = (signal) => request('/api/v2/reels?limit=100', { signal }).then((page) => page.items);
export const signReel = (reelId, token) => request(`/api/v2/reels/${id(reelId)}/signatures`, { method: 'POST', token });
export const fetchMySignatures = (token, signal) => request('/api/v2/me/signatures', { token, signal });
export const fetchTelemetry = (reelId, signal) => request(`/api/v2/reels/${id(reelId)}/telemetry`, { signal });
export const fetchBanComparison = (reelId, signal) => request(`/api/v2/reels/${id(reelId)}/ban-comparison`, { signal });
export const fetchCaseTimeline = (signal) => request('/api/v2/case/timeline', { signal });

// HW2
export const postAppeal = (draft, token) => request('/api/v2/appeals', { method: 'POST', body: draft, token });
export const fetchMyAppeals = (token, signal) => request('/api/v2/me/appeals', { token, signal });

// Chat (exercise)
export const fetchMessages = (roomId, signal) => request(`/api/v2/rooms/${id(roomId)}/messages`, { signal });
export const postMessage = (roomId, text, token, via) =>
  request(`/api/v2/rooms/${id(roomId)}/messages`, {
    method: 'POST',
    body: via ? { text, via } : { text },
    token,
  });
