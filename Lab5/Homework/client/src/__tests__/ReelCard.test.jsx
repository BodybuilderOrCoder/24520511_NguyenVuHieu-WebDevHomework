import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from '../context/AppProvider.jsx';
import { useAppState } from '../context/appContexts.js';
import { ReelCard } from '../components/ReelCard.jsx';
import { ReelsFeed } from '../components/ReelsFeed.jsx';

const clip = { _id: 'r1', title: 'Himass handcam POV #01', tag: 'himass', stage: 'PGS Groups', videoUrl: '/clips/clip-01.webm', fps: 60, verticalRecoilDeg: 14.2, syncOffsetMs: 0, endorsements: 4 };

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

const renderCard = () =>
  render(
    <AppProvider init={{ evidenceList: [clip] }}>
      <ReelCard clip={clip} />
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

describe('ReelCard — endorse (Sprint 2)', () => {
  function Count() {
    return <p>store: {useAppState().evidenceList[0].endorsements}</p>;
  }

  it('PATCHes the endorse endpoint and stores the server value', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ...clip, endorsements: 5 }) });
    vi.stubGlobal('fetch', fetchMock);
    render(
      <AppProvider init={{ evidenceList: [clip] }}>
        <ReelCard clip={clip} />
        <Count />
      </AppProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Endorse/ }));
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/v2/reels/r1/endorse', expect.objectContaining({ method: 'PATCH' }));
    expect(await screen.findByText('store: 5')).toBeInTheDocument();
  });

  it('shows an alert when the endorse request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({ error: 'Reel not found' }) }));
    renderCard();
    await userEvent.click(screen.getByRole('button', { name: /Endorse/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Reel not found');
  });
});

describe('ReelsFeed', () => {
  it('renders one ReelCard per clip in a labelled feed', () => {
    render(
      <AppProvider init={{ evidenceList: [clip, { ...clip, _id: 'r2', title: 'TanVuu handcam POV #01', tag: 'tanvuu' }] }}>
        <ReelsFeed />
      </AppProvider>,
    );
    expect(screen.getByRole('feed', { name: 'Handcam reels' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });
});
