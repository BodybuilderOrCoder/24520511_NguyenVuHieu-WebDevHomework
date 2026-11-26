export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3002';

export class HttpError extends Error {
  /** @param {number} status @param {any} body */
  constructor(status, body) {
    super(body?.error ?? `Request failed with HTTP ${status}`);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
  }
}

async function readBody(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** @param {string} path @param {RequestInit} [init] */
export async function requestJson(path, init) {
  const response = await fetch(`${API_BASE}${path}`, init);
  const body = await readBody(response);
  if (!response.ok) throw new HttpError(response.status, body);
  return body;
}

/** POST /api/appeals — sends the contract fields only. */
export const postAppeal = (payload) =>
  requestJson('/api/appeals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
