import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockApi, renderRoute } from './testUtils.jsx';

afterEach(() => vi.restoreAllMocks());

const REASON = 'The chat messages were quoted without context; the referee report confirms no warning was issued.';

async function openAppeal(id = 'himass', apiOptions) {
  const fetchSpy = mockApi(apiOptions);
  const user = userEvent.setup();
  const view = renderRoute(`/dossier/${id}/appeal`);
  await screen.findByRole('heading', { level: 2, name: /appeal/i });
  return { user, fetchSpy, ...view };
}

async function fillValid(user) {
  await user.type(screen.getByLabelText(/contact email/i), 'himass.appeals@example.com');
  await user.type(screen.getByLabelText(/reason/i), REASON);
  await user.type(screen.getByLabelText(/evidence url/i), 'https://evidence.example.org/himass/full-log');
  await user.selectOptions(screen.getByLabelText(/requested outcome/i), 'overturn');
  await user.click(screen.getByLabelText(/i confirm/i));
}

describe('HW3 context-driven appeal form', () => {
  it('shows no errors when the form first opens', async () => {
    await openAppeal();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
    for (const field of screen.getAllByRole('textbox')) {
      expect(field).toHaveAttribute('aria-invalid', 'false');
    }
  });

  it('shows an error after blur and removes it in the same render once fixed', async () => {
    const { user } = await openAppeal();
    const email = screen.getByLabelText(/contact email/i);
    await user.type(email, 'himass');
    await user.tab();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    const errorId = email.getAttribute('aria-describedby').split(' ').find((id) => id.endsWith('-error'));
    expect(document.getElementById(errorId)).toHaveTextContent(/valid email/i);

    await user.type(email, '@example.com');
    expect(email).toHaveAttribute('aria-invalid', 'false');
    expect(document.getElementById(errorId)).toBeNull();
  });

  it('cross-field: "reduce" reveals the days field, limited by the sanction (30 days)', async () => {
    const { user } = await openAppeal();
    expect(screen.queryByLabelText(/proposed ban length/i)).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/requested outcome/i), 'reduce');
    const days = screen.getByLabelText(/proposed ban length/i);
    await user.type(days, '30');
    await user.tab();
    expect(days).toHaveAccessibleDescription(/less than 30/i);
    await user.clear(days);
    await user.type(days, '10');
    expect(days).toHaveAttribute('aria-invalid', 'false');
  });

  it('submitting an invalid form focuses the first invalid field and sends nothing', async () => {
    const { user, fetchSpy } = await openAppeal();
    await user.type(screen.getByLabelText(/contact email/i), 'himass.appeals@example.com');
    await user.click(screen.getByRole('button', { name: /submit appeal/i }));
    expect(screen.getByLabelText(/reason/i)).toHaveFocus();
    expect(fetchSpy.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(3);
  });

  it('a valid submit POSTs only the contract fields and shows ShowData as a <dl>', async () => {
    const { user, fetchSpy } = await openAppeal();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: /submit appeal/i }));

    const inspector = await screen.findByRole('region', { name: /appeal received/i });
    const [, init] = fetchSpy.mock.calls.find(([, i]) => i?.method === 'POST');
    expect(Object.keys(JSON.parse(init.body)).sort()).toEqual(
      ['agreeTerms', 'contactEmail', 'evidenceUrl', 'playerID', 'proposedDurationDays', 'reason', 'requestedOutcome'].sort()
    );
    const dl = within(inspector).getByTestId('show-data');
    expect(dl.tagName).toBe('DL');
    expect(within(dl).getByText('himass.appeals@example.com')).toBeInTheDocument();
  });

  it('maps server 400 errors back onto the fields', async () => {
    const { user } = await openAppeal('himass', {
      onPost: () => json({ errors: { evidenceUrl: 'Evidence host is not on the allow-list.' } }, 400),
    });
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: /submit appeal/i }));
    const url = screen.getByLabelText(/evidence url/i);
    await waitFor(() => expect(url).toHaveAttribute('aria-invalid', 'true'));
    expect(url).toHaveAccessibleDescription(/allow-list/i);
    expect(url).toHaveFocus();
  });

  it('locks the form when the server answers 409 (deadline passed)', async () => {
    const { user } = await openAppeal('himass', {
      onPost: () => json({ error: 'The appeal window for himass closed at 2026-11-29T10:00:00.000Z' }, 409),
    });
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: /submit appeal/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/appeal window .* closed/i);
    expect(screen.getByRole('group', { name: /appeal details/i })).toBeDisabled();
  });

  it('an expired dossier (TanVuu) shows a locked form and an expired timer', async () => {
    await openAppeal('tanvuu');
    expect(screen.getByRole('timer')).toHaveTextContent(/closed/i);
    expect(screen.getByRole('group', { name: /appeal details/i })).toBeDisabled();
  });
});

describe('HW3 form engine rules', () => {
  it('the form tree has 0 useEffect (validation is derived during render)', () => {
    const sources = import.meta.glob('../form/*.{js,jsx}', { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(sources).length).toBeGreaterThanOrEqual(4);
    for (const [file, code] of Object.entries(sources)) {
      expect(code, file).not.toMatch(/useEffect|useLayoutEffect/);
    }
  });

  it('useFormContext throws outside the provider', async () => {
    const { useFormContext } = await import('../form/FormContext.js');
    const { renderHook } = await import('@testing-library/react');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useFormContext())).toThrow(/inside <AppealForm>/);
  });
});
