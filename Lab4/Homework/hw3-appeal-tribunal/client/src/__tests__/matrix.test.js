import { computeMatrix, DISPROPORTION_FACTOR } from '../dossier/matrix.js';

const dossier = (playerID, severities, durationDays) => ({
  playerID,
  displayName: playerID.toUpperCase(),
  violations: severities.map((severity, i) => ({ type: `v${i}`, severity, evidenceUrl: 'https://e.example/x' })),
  sanction: { type: 'Competitive ban', durationDays, issuedAt: '2026-11-01T00:00:00.000Z' },
});

describe('computeMatrix (pure, derived)', () => {
  it('computes severity, ratio, deviation from the median and the flag', () => {
    const rows = computeMatrix([dossier('himass', [2, 2], 30), dossier('tanvuu', [4, 3, 2], 14)]);
    const [himass, tanvuu] = rows;

    expect(himass).toMatchObject({ playerID: 'himass', totalSeverity: 4, sanctionDays: 30, ratio: 7.5 });
    expect(tanvuu.totalSeverity).toBe(9);
    expect(tanvuu.ratio).toBeCloseTo(1.556, 3);

    const median = (7.5 + 14 / 9) / 2;
    expect(himass.deviation).toBeCloseTo(7.5 / median - 1, 6);
    expect(himass.disproportionate).toBe(true);
    expect(tanvuu.disproportionate).toBe(false);
  });

  it('uses the true median for an odd number of players', () => {
    const rows = computeMatrix([dossier('a', [1], 2), dossier('b', [1], 4), dossier('c', [1], 20)]);
    expect(rows.map((r) => r.deviation)).toEqual([-0.5, 0, 4]);
    expect(rows.map((r) => r.disproportionate)).toEqual([false, false, true]);
    expect(DISPROPORTION_FACTOR).toBe(1.5);
  });

  it('never divides by zero and does not mutate the input', () => {
    const input = [dossier('clean', [], 7), dossier('b', [2], 4)];
    const snapshot = structuredClone(input);
    const [clean] = computeMatrix(input);
    expect(clean.ratio).toBe(Infinity);
    expect(clean.disproportionate).toBe(true);
    expect(input).toEqual(snapshot);
  });

  it('returns [] for no dossiers', () => {
    expect(computeMatrix([])).toEqual([]);
  });
});
