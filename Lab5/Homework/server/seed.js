import { STAGES } from '@lab5hw/shared/telemetry';
import { reelMatchId, reelRecordedAt } from './data/caseTimeline.js';
import { generateSamples, SAMPLE_INTERVAL_MS } from './lib/sampleTelemetry.js';
import { AppealSignature } from './models/AppealSignature.js';
import { EvidenceReel } from './models/EvidenceReel.js';
import { ReelTelemetry } from './models/ReelTelemetry.js';

// Sample telemetry for a classroom case study — not real match data.
const FPS = [60, 59.8, 60, 59.6, 57.9, 60, 59.9];
const RECOIL = [14.2, 13.8, 14.6, 15.1, 13.9, 14.4, 14.0];
const ZONES = ['SEA', 'SEA', 'KR', 'EU', 'SEA', 'NA', 'KR'];

export const SAMPLE_REELS = Array.from({ length: 14 }, (_, i) => {
  const tag = i % 2 === 0 ? 'himass' : 'tanvuu';
  const player = tag === 'himass' ? 'Himass' : 'TanVuu';
  return {
    title: `${player} handcam POV #${String(Math.floor(i / 2) + 1).padStart(2, '0')}`,
    videoUrl: `/clips/clip-${String((i % 6) + 1).padStart(2, '0')}.webm`,
    tag,
    stage: STAGES[i % STAGES.length],
    zone: ZONES[i % ZONES.length],
    matchId: reelMatchId(i),
    recordedAt: reelRecordedAt(i),
    fps: FPS[i % FPS.length],
    verticalRecoilDeg: RECOIL[i % RECOIL.length],
    syncOffsetMs: i % 5 === 4 ? 12 : 0,
    endorsements: (i * 7) % 23,
  };
});

/** Idempotent: wipes reels, telemetry and signatures, then re-inserts the sample case. */
export async function seedAll() {
  await Promise.all([EvidenceReel.deleteMany({}), ReelTelemetry.deleteMany({}), AppealSignature.deleteMany({})]);
  // The unique index must exist before the first concurrent signature, not "eventually".
  await Promise.all([AppealSignature.init(), ReelTelemetry.init(), EvidenceReel.init()]);
  const reels = await EvidenceReel.insertMany(SAMPLE_REELS);
  await ReelTelemetry.insertMany(
    reels.map((reel, i) => ({ reelId: reel._id, sampleIntervalMs: SAMPLE_INTERVAL_MS, samples: generateSamples(reel, i + 1) })),
  );
  return reels.length;
}

export const seedReels = seedAll;
