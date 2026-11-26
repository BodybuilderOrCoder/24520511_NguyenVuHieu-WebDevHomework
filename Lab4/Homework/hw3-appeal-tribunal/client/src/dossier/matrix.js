/** A sanction is flagged when its days-per-severity-point exceed the median by this factor. */
export const DISPROPORTION_FACTOR = 1.5;

function median(values) {
  if (values.length === 0) return NaN;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Disproportionality matrix (contract: project-rules.md §E). Pure and derived — call it during render.
 * ratio = sanctionDays / totalSeverity; deviation = ratio / median(ratio) − 1.
 * A sanction with no recorded violations has ratio Infinity and is always flagged.
 *
 * @param {Array<{ playerID: string, displayName: string, violations: Array<{ severity: number }>,
 *   sanction: { durationDays: number } }>} dossiers
 */
export function computeMatrix(dossiers) {
  const base = dossiers.map((d) => {
    const totalSeverity = d.violations.reduce((sum, v) => sum + v.severity, 0);
    const sanctionDays = d.sanction.durationDays;
    const ratio = totalSeverity > 0 ? sanctionDays / totalSeverity : Infinity;
    return { playerID: d.playerID, displayName: d.displayName, totalSeverity, sanctionDays, ratio };
  });

  const med = median(base.map((r) => r.ratio).filter(Number.isFinite));

  return base.map((row) => {
    const finite = Number.isFinite(row.ratio);
    return {
      ...row,
      deviation: finite ? row.ratio / med - 1 : Infinity,
      disproportionate: !finite || row.ratio > DISPROPORTION_FACTOR * med,
    };
  });
}
