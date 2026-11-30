import { Pause, Play, ThumbsUp, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAppDispatch } from '../context/appContexts.js';
import { endorseReel } from '../lib/api.js';
import { TelemetryTicker } from './TelemetryTicker.jsx';

/** HUD badge thresholds (Slide 30): NOMINAL 60fps ± 1%, MARGINAL 55–59, DESYNC < 55. */
export const fpsBadge = (fps) => (fps >= 59.4 ? 'NOMINAL' : fps >= 55 ? 'MARGINAL' : 'DESYNC');

export function ReelCard({ clip }) {
  const dispatch = useAppDispatch();
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [endorse, setEndorse] = useState({ pending: false, error: null });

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

  const onEndorse = async () => {
    setEndorse({ pending: true, error: null });
    try {
      const updated = await endorseReel(clip._id);
      dispatch({ type: 'REEL_UPDATED', payload: updated });
      setEndorse({ pending: false, error: null });
    } catch (err) {
      setEndorse({ pending: false, error: err.message });
    }
  };

  const badge = fpsBadge(clip.fps);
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
        <track kind="captions" src={clip.videoUrl.replace(/\.webm$/, '.vtt')} srcLang="en" label="English" default />
      </video>
      <div className="reel-overlay">
        <TelemetryTicker items={[`${clip.fps} fps`, `recoil ${clip.verticalRecoilDeg}°`, `sync ${clip.syncOffsetMs} ms`, clip.stage]} />
        <section className="reel-hud" aria-label="Recoil telemetry">
          <span className={`hud-badge hud-${badge.toLowerCase()}`}>{badge}</span>
          <span>{clip.fps} fps</span>
          <span>recoil {clip.verticalRecoilDeg}°</span>
          <span>sync {clip.syncOffsetMs} ms</span>
        </section>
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
          <button type="button" className="endorse-button" disabled={endorse.pending} onClick={onEndorse}>
            <ThumbsUp aria-hidden="true" size={18} /> Endorse ({clip.endorsements})
          </button>
        </div>
        {endorse.error && (
          <p className="reel-error" role="alert">
            {endorse.error}
          </p>
        )}
      </div>
    </article>
  );
}
