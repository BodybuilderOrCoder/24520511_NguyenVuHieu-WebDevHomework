import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from '../context/AppProvider.jsx';
import { CaseFile } from '../components/CaseFile.jsx';

const authMock = vi.hoisted(() => ({ user: null }));
vi.mock('../lib/firebase.js', () => ({ auth: {}, currentIdToken: vi.fn(async () => (authMock.user ? 'id-token-abc' : null)) }));
vi.mock('firebase/auth', () => ({ onAuthStateChanged: (auth, cb) => (cb(authMock.user), () => {}) }));

const A = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const B = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const clips = [
  { _id: A, title: 'Himass handcam POV #01', tag: 'himass', stage: 'PGS Groups', zone: 'SEA', matchId: 'PGS26-M01', fps: 60, verticalRecoilDeg: 14.2, syncOffsetMs: 0, endorsements: 3 },
  { _id: B, title: 'TanVuu handcam POV #01', tag: 'tanvuu', stage: 'PGS Finals', zone: 'KR', matchId: 'PGS26-M02', fps: 57.9, verticalRecoilDeg: 13.8, syncOffsetMs: 12, endorsements: 1 },
];
const timeline = {
  disclaimer: 'Sample timeline for a UIT classroom case study.',
  banIssuedAt: '2026-09-23T09:00:00.000Z',
  events: [
    { at: '2026-09-10T11:00:04.000Z', type: 'auto-flag', matchId: 'PGS26-M01', detail: 'Automated recoil-pattern flag (sample)' },
    { at: '2026-09-23T09:00:00.000Z', type: 'ban', matchId: null, detail: 'Account ban issued (sample)' },
  ],
};
const summary = (fpsMean) => ({ sampleCount: 60, fpsMean, fpsMin: 59.6, fpsStdDev: 0.1, stabilityPct: 98.3, recoilMeanDeg: 14.2, recoilMaxDeg: 14.6, desyncMaxMs: 1, frameDeltaP95Ms: 16.78, badge: 'NOMINAL' });

let appeals;
let fetchMock;
let signals;
beforeEach(() => {
  authMock.user = null;
  appeals = [{ _id: 'old', title: 'Agent drafted appeal', source: 'agent', status: 'draft', flags: ['override'], createdAt: '2026-12-01T10:00:00Z', metricsSnapshot: { fpsMean: 59.9, badge: 'NOMINAL', verdict: 'handcam-covers-flag' } }];
  signals = {};
  fetchMock = vi.fn(async (url, init = {}) => {
    const body = (() => {
      if (url.endsWith('/case/timeline')) return timeline;
      const reel = url.match(/reels\/([a-f\d]{24})/)?.[1];
      if (url.endsWith('/telemetry')) {
        signals[reel] = init.signal;
        return { reelId: reel, samples: [], summary: summary(reel === A ? 59.9 : 57.8) };
      }
      if (url.endsWith('/ban-comparison')) {
        return reel === A
          ? { verdict: 'handcam-covers-flag', offsetMs: 4000, sampleAtFlag: { fps: 60, recoilDeg: 14.1, badge: 'NOMINAL' } }
          : { verdict: 'no-flag-for-match', offsetMs: null, sampleAtFlag: null };
      }
      if (url.endsWith('/me/appeals')) return appeals;
      if (url.endsWith('/api/v2/appeals') && init.method === 'POST') {
        const created = { _id: 'new', ...JSON.parse(init.body), status: 'draft', flags: [], createdAt: '2026-12-02T10:00:00Z', metricsSnapshot: { fpsMean: 59.9, badge: 'NOMINAL', verdict: 'handcam-covers-flag' } };
        appeals = [created, ...appeals];
        return created;
      }
      throw new Error(`unexpected ${url}`);
    })();
    return { ok: true, status: 200, json: async () => body };
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const mount = () =>
  render(
    <AppProvider init={{ evidenceList: clips, activeTab: 'case' }}>
      <CaseFile />
    </AppProvider>,
  );

describe('CaseFile — sample ban timeline', () => {
  it('shows the disclaimer and the events with machine-readable times', async () => {
    mount();
    const section = screen.getByRole('region', { name: 'Sample ban timeline' });
    expect(await within(section).findByText('Account ban issued (sample)')).toBeInTheDocument();
    expect(section).toHaveTextContent('Sample timeline for a UIT classroom case study.');
    expect(section.querySelector('time[datetime="2026-09-23T09:00:00.000Z"]')).not.toBeNull();
  });
});

describe('CaseFile — reel analysis (abortable)', () => {
  it('loads the first reel by default and shows the verdict', async () => {
    mount();
    const section = screen.getByRole('region', { name: 'Telemetry vs ban log' });
    expect(await within(section).findByText(/covers the flagged moment/)).toBeInTheDocument();
    expect(section).toHaveTextContent('59.9 fps');
  });

  it('switching reels aborts the previous request and shows the new result', async () => {
    mount();
    const section = screen.getByRole('region', { name: 'Telemetry vs ban log' });
    await userEvent.selectOptions(within(section).getByLabelText('Reel'), B);
    expect(signals[A].aborted).toBe(true);
    expect(await within(section).findByText(/no automated flag for this match/i)).toBeInTheDocument();
    expect(section).toHaveTextContent('57.8 fps');
  });
});

describe('CaseFile — human appeal form (same schema as the agent tool)', () => {
  it('signed out: the form is disabled with a hint', () => {
    mount();
    const form = screen.getByRole('form', { name: 'Draft a community appeal' });
    expect(within(form).getByRole('button', { name: 'Save draft' })).toBeDisabled();
    expect(form).toHaveTextContent('Sign in with Google to save a draft.');
  });

  it('errors are derived from the shared Zod schema and appear only after a submit attempt', async () => {
    authMock.user = { uid: 'u1', displayName: 'Hieu' };
    mount();
    const form = screen.getByRole('form', { name: 'Draft a community appeal' });
    expect(within(form).queryByText(/must be at least/)).not.toBeInTheDocument();
    await userEvent.type(within(form).getByLabelText('Title'), 'short');
    await userEvent.click(within(form).getByRole('button', { name: 'Save draft' }));
    expect(within(form).getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(within(form).getByText('Title must be at least 8 characters')).toBeInTheDocument();
    expect(within(form).getByLabelText('Title')).toHaveFocus();
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
  });

  it('a valid draft POSTs source: human with the token, then "My drafts" reloads', async () => {
    authMock.user = { uid: 'u1', displayName: 'Hieu' };
    mount();
    const drafts = screen.getByRole('region', { name: 'My drafts' });
    expect(await within(drafts).findByText('Agent drafted appeal')).toBeInTheDocument();
    expect(within(drafts).getByText('agent-drafted')).toBeInTheDocument();
    expect(drafts).toHaveTextContent('Flagged: override');

    const form = screen.getByRole('form', { name: 'Draft a community appeal' });
    await userEvent.type(within(form).getByLabelText('Title'), 'Handcam covers the flag');
    await userEvent.type(within(form).getByLabelText('Summary'), 'Steady 60 fps and normal recoil at the flagged moment.');
    await userEvent.type(within(form).getByLabelText('Evidence points (one per line)'), 'Stable 60 fps{enter}Recoil near baseline');
    await userEvent.click(within(form).getByRole('button', { name: 'Save draft' }));

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(post[1].headers.Authorization).toBe('Bearer id-token-abc');
    expect(JSON.parse(post[1].body)).toEqual({
      reelId: A,
      title: 'Handcam covers the flag',
      summary: 'Steady 60 fps and normal recoil at the flagged moment.',
      evidencePoints: ['Stable 60 fps', 'Recoil near baseline'],
      source: 'human',
    });
    expect(await within(form).findByText(/Draft saved/)).toBeInTheDocument();
    expect(await within(drafts).findByText('Handcam covers the flag')).toBeInTheDocument();
    expect(within(form).getByLabelText('Title')).toHaveValue('');
  });
});
