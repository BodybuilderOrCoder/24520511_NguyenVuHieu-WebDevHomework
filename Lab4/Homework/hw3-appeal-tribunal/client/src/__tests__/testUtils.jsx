import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '../routes.jsx';

const iso = (offsetMs) => new Date(Date.now() + offsetMs).toISOString();
const DAY = 24 * 60 * 60 * 1000;

export function makeDossiers() {
  return [
    {
      playerID: 'himass',
      displayName: 'Himass',
      team: 'Saigon Phantoms (simulated)',
      violations: [
        { type: 'Unsportsmanlike in-game chat', severity: 2, evidenceUrl: 'https://evidence.example.org/himass/chat' },
        { type: 'Late lobby check-in', severity: 2, evidenceUrl: 'https://evidence.example.org/himass/lobby' },
      ],
      sanction: { type: 'Competitive ban', durationDays: 30, issuedAt: iso(-2 * DAY) },
      appealDeadline: iso(3 * DAY),
    },
    {
      playerID: 'tanvuu',
      displayName: 'TanVuu',
      team: 'Hanoi Vanguard (simulated)',
      violations: [
        { type: 'Unauthorised third-party overlay', severity: 4, evidenceUrl: 'https://evidence.example.org/tanvuu/overlay' },
        { type: 'Repeated pause abuse', severity: 3, evidenceUrl: 'https://evidence.example.org/tanvuu/pause' },
        { type: 'Ignoring a referee instruction', severity: 2, evidenceUrl: 'https://evidence.example.org/tanvuu/referee' },
      ],
      sanction: { type: 'Competitive ban', durationDays: 14, issuedAt: iso(-9 * DAY) },
      appealDeadline: iso(-1 * DAY),
    },
  ];
}

const json = (body, status = 200) =>
  Promise.resolve(new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

/**
 * Routes fetch() by URL like the real API. `onPost(body)` decides the POST /api/appeals answer.
 * Returns the spy so tests can inspect calls and their AbortSignals.
 */
export function mockApi({ dossiers = makeDossiers(), onPost = (body) => json({ id: 'ap1', status: 'received', ...body }, 201) } = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input, init = {}) => {
    const url = new URL(String(input));
    if (init.signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
    if (url.pathname === '/api/time') return json({ now: new Date().toISOString() });
    if (url.pathname === '/api/dossiers') return json(dossiers);
    const match = url.pathname.match(/^\/api\/dossiers\/([^/]+)$/);
    if (match) {
      const found = dossiers.find((d) => d.playerID === decodeURIComponent(match[1]));
      return found ? json(found) : json({ error: 'Dossier not found' }, 404);
    }
    if (url.pathname === '/api/appeals' && init.method === 'POST') return onPost(JSON.parse(init.body));
    return json({ error: 'Not found' }, 404);
  });
}

export { json };

export function renderRoute(url) {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  return { router, ...render(<RouterProvider router={router} />) };
}
