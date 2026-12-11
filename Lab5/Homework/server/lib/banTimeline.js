import { fpsBadge } from '@lab5hw/shared/telemetry';

/**
 * Pure HW2 `compareBanTimeline`: does the handcam recording cover the moment the (sample) server log
 * flagged this match, and what did the telemetry show at that moment?
 * @param {{ _id: unknown, matchId: string, recordedAt: Date | string }} reel
 * @param {{ sampleIntervalMs: number, samples: { tMs: number, fps: number, recoilDeg: number, desyncMs: number }[] }} telemetry
 * @param {{ matchId: string, at: string }[]} flags
 */
export function compareBanTimeline(reel, telemetry, flags) {
  const recordedAt = new Date(reel.recordedAt);
  const recordingMs = telemetry.samples.length * telemetry.sampleIntervalMs;
  const base = { reelId: String(reel._id), matchId: reel.matchId, recordedAt: recordedAt.toISOString(), recordingMs };
  const flag = flags.find((f) => f.matchId === reel.matchId);
  if (!flag) return { ...base, flaggedAt: null, offsetMs: null, verdict: 'no-flag-for-match', sampleAtFlag: null };

  const offsetMs = new Date(flag.at).getTime() - recordedAt.getTime();
  const flaggedAt = new Date(flag.at).toISOString();
  if (offsetMs < 0 || offsetMs >= recordingMs) {
    return { ...base, flaggedAt, offsetMs, verdict: 'flag-outside-recording', sampleAtFlag: null };
  }
  const sample = telemetry.samples[Math.floor(offsetMs / telemetry.sampleIntervalMs)];
  return { ...base, flaggedAt, offsetMs, verdict: 'handcam-covers-flag', sampleAtFlag: { ...sample, badge: fpsBadge(sample.fps) } };
}
