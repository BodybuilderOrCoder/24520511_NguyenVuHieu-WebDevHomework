import { EvidenceReel } from './models/EvidenceReel.js';

// Sample telemetry for a classroom case study — not real match data.
const STAGES = ['PGS Groups', 'PGS Finals', 'PNC Scrims'];
const FPS = [60, 59.8, 60, 59.6, 57.9, 60, 59.9];
const RECOIL = [14.2, 13.8, 14.6, 15.1, 13.9, 14.4, 14.0];

export const SAMPLE_REELS = Array.from({ length: 14 }, (_, i) => {
  const tag = i % 2 === 0 ? 'himass' : 'tanvuu';
  const player = tag === 'himass' ? 'Himass' : 'TanVuu';
  return {
    title: `${player} handcam POV #${String(Math.floor(i / 2) + 1).padStart(2, '0')}`,
    videoUrl: `/clips/clip-${String((i % 6) + 1).padStart(2, '0')}.webm`,
    tag,
    stage: STAGES[i % STAGES.length],
    fps: FPS[i % FPS.length],
    verticalRecoilDeg: RECOIL[i % RECOIL.length],
    syncOffsetMs: i % 5 === 4 ? 12 : 0,
    endorsements: (i * 7) % 23,
  };
});

/** Idempotent: wipes and re-inserts the sample reels. Returns how many were inserted. */
export async function seedReels() {
  await EvidenceReel.deleteMany({});
  const docs = await EvidenceReel.insertMany(SAMPLE_REELS);
  return docs.length;
}
