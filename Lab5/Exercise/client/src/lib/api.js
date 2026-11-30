// All network access goes through here. The base URL is a public VITE_* value, never a secret.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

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
    throw error;
  }
  return data;
}

export const fetchReels = (signal) => request('/api/v2/reels', { signal });
export const endorseReel = (id) => request(`/api/v2/reels/${encodeURIComponent(id)}/endorse`, { method: 'PATCH' });
export const fetchMessages = (roomId, signal) => request(`/api/v2/rooms/${encodeURIComponent(roomId)}/messages`, { signal });
export const postMessage = (roomId, text, token, via) =>
  request(`/api/v2/rooms/${encodeURIComponent(roomId)}/messages`, {
    method: 'POST',
    body: via ? { text, via } : { text },
    token,
  });
