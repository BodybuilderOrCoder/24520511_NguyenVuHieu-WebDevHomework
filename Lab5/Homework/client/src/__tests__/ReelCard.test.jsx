import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from '../context/AppProvider.jsx';
import { useAppState } from '../context/appContexts.js';
import { ReelCard } from '../components/ReelCard.jsx';
import { ReelsFeed } from '../components/ReelsFeed.jsx';

vi.mock('../lib/firebase.js', () => ({ auth: {}, currentIdToken: vi.fn(async () => 'id-token-abc') }));
const authMock = vi.hoisted(() => ({ user: null }));
vi.mock('firebase/auth', () => ({ onAuthStateChanged: (auth, cb) => (cb(authMock.user), () => {}) }));

const clip = { _id: 'r1', title: 'Himass handcam POV #01', tag: 'himass', stage: 'PGS Groups', zone: 'SEA', matchId: 'PGS26-M01', videoUrl: '/clips/clip-01.webm', fps: 60, verticalRecoilDeg: 14.2, syncOffsetMs: 0, endorsements: 4 };

let observers;
class FakeIO {
  constructor(cb, options) {
    this.cb = cb;
    this.options = options;
    this.targets = [];
    this.disconnected = false;
    observers.push(this);
  }
  observe(el) { this.targets.push(el); }
  disconnect() { this.disconnected = true; }
  fire(isIntersecting) { act(() => this.cb([{ isIntersecting, target: this.targets[0] }])); }
}

let play;
let pause;
beforeEach(() => {
  observers = [];
  vi.stubGlobal('IntersectionObserver', FakeIO);
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const renderCard = (props = {}) =>
  render(
    <AppProvider init={{ evidenceList: [clip] }}>
      <ReelCard clip={clip} uid={null} signed={false} {...props} />
    </AppProvider>,
  );

describe('ReelCard — IntersectionObserver playback', () => {
  it('observes its container with threshold 0.75', () => {
    renderCard();
    expect(observers).toHaveLength(1);
    expect(observers[0].options).toEqual({ threshold: 0.75 });
    expect(observers[0].targets[0].tagName).toBe('ARTICLE');
  });

  it('plays when ≥75% visible and pauses when it leaves', () => {
    renderCard();
    observers[0].fire(true);
    expect(play).toHaveBeenCalledTimes(1);
    observers[0].fire(false);
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('falls back to muted playback when autoplay is blocked', async () => {
    play.mockRejectedValueOnce(new DOMException('blocked', 'NotAllowedError')).mockResolvedValue(undefined);
    renderCard();
    observers[0].fire(true);
    await act(async () => {});
    const video = document.querySelector('video');
    expect(video.muted).toBe(true);
    expect(play).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Mute' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not restart playback when pause() aborts a pending play() (fast scroll)', async () => {
    play.mockRejectedValueOnce(new DOMException('interrupted by pause()', 'AbortError'));
    renderCard();
    observers[0].fire(true);
    observers[0].fire(false);
    await act(async () => {});
    expect(play).toHaveBeenCalledTimes(1);
    expect(document.querySelector('video').muted).toBe(false);
  });

  it('disconnects the observer on unmount', () => {
    const { unmount } = renderCard();
    unmount();
    expect(observers[0].disconnected).toBe(true);
  });

  it('exposes accessible playback state through aria-pressed', () => {
    renderCard();
    const toggle = screen.getByRole('button', { name: 'Toggle reel playback' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    act(() => document.querySelector('video').dispatchEvent(new Event('play')));
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders the telemetry HUD values', () => {
    renderCard();
    expect(screen.getByText('60 fps')).toBeInTheDocument();
    expect(screen.getByText('recoil 14.2°')).toBeInTheDocument();
  });
});

describe('ReelCard — idempotent appeal signature (HW1)', () => {
  function Store() {
    const { evidenceList, signatures } = useAppState();
    return <p>store: {evidenceList[0].endorsements} · signed {signatures.reelIds.join(',') || 'none'}</p>;
  }
  const renderSigned = (props) =>
    render(
      <AppProvider init={{ evidenceList: [clip] }}>
        <ReelCard clip={clip} signed={false} {...props} />
        <Store />
      </AppProvider>,
    );

  it('signed out: the button is disabled and says why', () => {
    renderCard();
    const button = screen.getByRole('button', { name: /Sign in to sign/ });
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('(4)');
  });

  it('POSTs /signatures with the Firebase token and stores the server counter', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ...clip, endorsements: 5 }) });
    vi.stubGlobal('fetch', fetchMock);
    renderSigned({ uid: 'u1' });
    await userEvent.click(screen.getByRole('button', { name: /Sign appeal/ }));
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/v2/reels/r1/signatures',
      expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ Authorization: 'Bearer id-token-abc' }) }),
    );
    expect(await screen.findByText('store: 5 · signed r1')).toBeInTheDocument();
  });

  it('409 (already signed elsewhere) marks it signed without changing the counter', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 409, json: async () => ({ error: 'Already signed' }) }));
    renderSigned({ uid: 'u1' });
    await userEvent.click(screen.getByRole('button', { name: /Sign appeal/ }));
    expect(await screen.findByText('store: 4 · signed r1')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('You already signed this appeal');
  });

  it('a signed reel shows aria-pressed="true" and cannot be signed again', () => {
    renderCard({ uid: 'u1', signed: true });
    const button = screen.getByRole('button', { name: /Signed/ });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toBeDisabled();
  });

  it('other errors are announced as an alert', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({ error: 'Reel not found' }) }));
    renderCard({ uid: 'u1' });
    await userEvent.click(screen.getByRole('button', { name: /Sign appeal/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Reel not found');
  });
});

describe('ReelsFeed — derived filters (HW1)', () => {
  const list = [
    clip,
    { ...clip, _id: 'r2', title: 'TanVuu handcam POV #01', tag: 'tanvuu', stage: 'PGS Finals', zone: 'KR' },
    { ...clip, _id: 'r3', title: 'Himass handcam POV #02', tag: 'himass', stage: 'PGS Finals', zone: 'EU' },
  ];
  const renderFeed = () =>
    render(
      <AppProvider init={{ evidenceList: list }}>
        <ReelsFeed />
      </AppProvider>,
    );
  const titles = () => within(screen.getByRole('feed', { name: 'Handcam reels' })).getAllByRole('heading').map((h) => h.textContent);

  it('renders one ReelCard per clip in a labelled feed', () => {
    renderFeed();
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  it('player buttons, stage and zone selects filter the feed during render', async () => {
    renderFeed();
    // jsdom's role map does not know <search> yet (Chrome maps it to role=search; checked in npm run verify).
    const toolbar = document.querySelector('search[aria-label="Filter reels"]');
    await userEvent.click(within(toolbar).getByRole('button', { name: 'Himass' }));
    expect(within(toolbar).getByRole('button', { name: 'Himass' })).toHaveAttribute('aria-pressed', 'true');
    expect(titles()).toEqual(['Himass handcam POV #01', 'Himass handcam POV #02']);
    await userEvent.selectOptions(within(toolbar).getByLabelText('Stage'), 'PGS Finals');
    expect(titles()).toEqual(['Himass handcam POV #02']);
    await userEvent.selectOptions(within(toolbar).getByLabelText('Server zone'), 'KR');
    expect(screen.getByText('No reels match these filters.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('0 of 3 reels');
  });

  it('marks reels the signed-in user already signed', () => {
    authMock.user = { uid: 'u1', displayName: 'Viewer' };
    render(
      <AppProvider init={{ evidenceList: list, signatures: { uid: 'u1', reelIds: ['r2'] } }}>
        <ReelsFeed />
      </AppProvider>,
    );
    expect(screen.getAllByRole('button', { name: /Signed/ })).toHaveLength(1);
    authMock.user = null;
  });

  it('filtering is derived: ReelsFeed has no useEffect', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/components/ReelsFeed.jsx', 'utf8');
    expect(src).not.toMatch(/\buseEffect\s*\(|import[^;]*\buseEffect\b/);
  });
});
