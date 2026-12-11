// HW1 "esports case verification" data. SAMPLE timeline for a classroom case study: the match ids,
// flags and dates are invented to exercise the code paths. They are not real KRAFTON or tournament records.

const t0 = Date.parse('2026-09-10T11:00:00Z');
const HALF_DAY = 12 * 60 * 60 * 1000;

/** recordedAt of the i-th seeded reel (also used by seed.js so both stay in sync). */
export const reelRecordedAt = (i) => new Date(t0 + i * HALF_DAY);
export const reelMatchId = (i) => `PGS26-M${String(i + 1).padStart(2, '0')}`;

// Reels 0–3: flag inside the 15 s handcam recording. Reel 4: flag 42 s in (outside). Others: no flag.
const FLAG_OFFSETS_MS = [4000, 5500, 7000, 8500, 42000];

export const BAN_FLAGS = FLAG_OFFSETS_MS.map((offset, i) => ({
  matchId: reelMatchId(i),
  at: new Date(reelRecordedAt(i).getTime() + offset).toISOString(),
}));

export const CASE_TIMELINE = {
  disclaimer: 'Sample timeline for a UIT classroom case study. Not real KRAFTON, PGS or player data.',
  banIssuedAt: '2026-09-23T09:00:00.000Z',
  events: [
    ...BAN_FLAGS.map((f) => ({ at: f.at, type: 'auto-flag', matchId: f.matchId, detail: 'Automated recoil-pattern flag (sample)' })),
    { at: '2026-09-23T09:00:00.000Z', type: 'ban', matchId: null, detail: 'Account ban issued (sample)' },
    { at: '2026-09-24T02:00:00.000Z', type: 'appeal-window', matchId: null, detail: 'Community appeal window opens (sample)' },
    { at: '2026-10-08T02:00:00.000Z', type: 'review-deadline', matchId: null, detail: 'Review deadline (sample)' },
  ].sort((a, b) => a.at.localeCompare(b.at)),
};
