import { Check, Pause, Play, Signature, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAppDispatch } from '../context/appContexts.js';
import { signReel } from '../lib/api.js';
import { currentIdToken } from '../lib/firebase.js';
import { RecoilTelemetryHud } from './RecoilTelemetryHud.jsx';
import { TelemetryTicker } from './TelemetryTicker.jsx';

/**
 * @param {{ clip: import('../state/appReducer.js').Clip, uid: string | null, signed: boolean }} props
 */
export function ReelCard({ clip, uid, signed }) {
  const dispatch = useAppDispatch();
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sign, setSign] = useState({ pending: false, error: null, note: null });

  // Viewport auto-play engine. One observer per card, disconnected on unmount.
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        const video = videoRef.current;
        if (!video) return;
        if (entry.isIntersecting) {
          video.play().catch((err) => {
            // AbortError = a pause() interrupted this play() during fast scrolling: do nothing.
            if (err?.name !== 'NotAllowedError') return;
            // Unmuted autoplay blocked by the browser: retry muted instead of throwing.
            video.muted = true;
            setMuted(true);
            video.play().catch(() => {});
          });
        } else {
          video.pause(); // frees the hardware decoder for offscreen reels
        }
      },
      { threshold: 0.75 },
    );
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };

  const toggleMute = () => {
    videoRef.current.muted = !muted;
    setMuted(!muted);
  };

  // HW1 idempotent signature: the server counter is the only source of truth (no optimistic +1).
  const onSign = async () => {
    setSign({ pending: true, error: null, note: null });
    try {
      const updated = await signReel(clip._id, await currentIdToken());
      dispatch({ type: 'REEL_SIGNED', uid, payload: updated });
      setSign({ pending: false, error: null, note: null });
    } catch (err) {
      if (err.status === 409) {
        dispatch({ type: 'REEL_ALREADY_SIGNED', uid, reelId: clip._id });
        setSign({ pending: false, error: null, note: 'You already signed this appeal' });
      } else {
        setSign({ pending: false, error: err.message, note: null });
      }
    }
  };

  const signLabel = !uid ? 'Sign in to sign' : signed ? 'Signed' : 'Sign appeal';
  return (
    <article ref={containerRef} className="reel-card" aria-labelledby={`reel-${clip._id}`}>
      <video
        ref={videoRef}
        className="reel-video"
        src={clip.videoUrl}
        width="720"
        height="1280"
        muted={muted}
        loop
        playsInline
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      >
        <track kind="captions" src={clip.videoUrl.replace(/\.webm$/, '.vtt')} srcLang="en" label="English" />
      </video>
      <div className="reel-overlay">
        <TelemetryTicker items={[`${clip.fps} fps`, `recoil ${clip.verticalRecoilDeg}°`, `sync ${clip.syncOffsetMs} ms`, clip.stage, `${clip.zone} · ${clip.matchId}`]} />
        <RecoilTelemetryHud telemetry={clip} zone={clip.zone} />
        <h3 id={`reel-${clip._id}`} className="reel-title">
          {clip.title}
        </h3>
        <div className="reel-actions">
          <button type="button" aria-pressed={isPlaying} aria-label="Toggle reel playback" onClick={togglePlayback}>
            {isPlaying ? <Pause aria-hidden="true" size={20} /> : <Play aria-hidden="true" size={20} />}
          </button>
          <button type="button" aria-pressed={muted} aria-label="Mute" onClick={toggleMute}>
            {muted ? <VolumeX aria-hidden="true" size={20} /> : <Volume2 aria-hidden="true" size={20} />}
          </button>
          <button
            type="button"
            className="endorse-button"
            aria-pressed={signed}
            disabled={!uid || signed || sign.pending}
            onClick={onSign}
          >
            {signed ? <Check aria-hidden="true" size={18} /> : <Signature aria-hidden="true" size={18} />} {signLabel} ({clip.endorsements})
          </button>
        </div>
        {sign.note && (
          <output className="reel-note">{sign.note}</output>
        )}
        {sign.error && (
          <p className="reel-error" role="alert">
            {sign.error}
          </p>
        )}
      </div>
    </article>
  );
}
