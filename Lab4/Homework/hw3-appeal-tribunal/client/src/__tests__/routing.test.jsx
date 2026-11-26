import { screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { mockApi, renderRoute } from './testUtils.jsx';

afterEach(() => vi.restoreAllMocks());

const axeOptions = { rules: { 'color-contrast': { enabled: false } } };

describe('HW3 dossier routing (/dossier/:playerID)', () => {
  it('/ redirects to the matrix at /dossier', async () => {
    mockApi();
    const { router } = renderRoute('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/dossier'));
    expect(await screen.findByRole('table', { name: /disproportionality matrix/i })).toBeInTheDocument();
  });

  it('builds the sidebar from the API, not from hardcoded routes', async () => {
    mockApi();
    renderRoute('/dossier');
    const nav = screen.getByRole('navigation', { name: /dossiers/i });
    expect(await within(nav).findByRole('link', { name: 'Himass' })).toHaveAttribute('href', '/dossier/himass');
    expect(within(nav).getByRole('link', { name: 'TanVuu' })).toHaveAttribute('href', '/dossier/tanvuu');
  });

  it.each([
    ['himass', 'Himass', 'Saigon Phantoms (simulated)', '30 days'],
    ['tanvuu', 'TanVuu', 'Hanoi Vanguard (simulated)', '14 days'],
  ])('/dossier/%s renders the dossier as a <dl>', async (id, name, team, days) => {
    mockApi();
    renderRoute(`/dossier/${id}`);
    expect(await screen.findByRole('heading', { level: 2, name })).toBeInTheDocument();
    const facts = screen.getByTestId('dossier-facts');
    expect(facts.tagName).toBe('DL');
    expect(within(facts).getByText(team)).toBeInTheDocument();
    expect(within(facts).getByText(new RegExp(days))).toBeInTheDocument();
    // The sidebar NavLink for this player is the active one.
    expect(screen.getByRole('link', { name, current: 'page' })).toHaveAttribute('href', `/dossier/${id}`);
  });

  it('/dossier/unknown shows a 404 alert', async () => {
    mockApi();
    renderRoute('/dossier/unknown');
    expect(await screen.findByRole('alert')).toHaveTextContent(/no dossier for player "unknown"/i);
  });

  it('switching players aborts the previous request (no stale dossier)', async () => {
    const fetchSpy = mockApi();
    const { router } = renderRoute('/dossier/himass');
    await router.navigate('/dossier/tanvuu');
    expect(await screen.findByRole('heading', { level: 2, name: 'TanVuu' })).toBeInTheDocument();
    const himassCall = fetchSpy.mock.calls.find(([url]) => String(url).endsWith('/api/dossiers/himass'));
    expect(himassCall[1].signal.aborted).toBe(true);
    expect(screen.queryByRole('heading', { level: 2, name: 'Himass' })).not.toBeInTheDocument();
  });

  it('shows an error with Retry when the API is down', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    renderRoute('/dossier/himass');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/failed to fetch/i);
    expect(within(alert).getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});

describe('HW3 disproportionality matrix page', () => {
  it('flags Himass with text, not colour alone', async () => {
    mockApi();
    renderRoute('/dossier');
    const table = await screen.findByRole('table', { name: /disproportionality matrix/i });
    const rows = within(table).getAllByRole('row');
    expect(within(rows[1]).getByRole('rowheader')).toHaveTextContent('Himass');
    expect(rows[1]).toHaveTextContent(/disproportionate/i);
    expect(rows[2]).toHaveTextContent(/within range/i);
  });
});

describe('HW3 accessibility (axe-core)', () => {
  it.each(['/dossier', '/dossier/himass', '/dossier/himass/appeal', '/dossier/tanvuu/appeal', '/nope'])(
    '%s has no axe violations',
    async (url) => {
      mockApi();
      const { container } = renderRoute(url);
      await screen.findByRole('heading', { level: 2 });
      const { violations } = await axe.run(container, axeOptions);
      expect(violations.map((v) => v.id)).toEqual([]);
    }
  );
});
