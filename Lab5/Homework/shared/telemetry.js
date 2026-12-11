// Telemetry rules shared by the HUD, the API summary and the agent tools.
// All baselines are sample values for a classroom case study, not real tournament data.

export const PLAYERS = ['himass', 'tanvuu'];
export const STAGES = ['PGS Groups', 'PGS Finals', 'PNC Scrims'];

/** Tournament server regions with a sample "normal" vertical recoil for the same weapon setup. */
export const ZONES = {
  SEA: { label: 'Southeast Asia', baselineRecoilDeg: 14.0 },
  KR: { label: 'Korea', baselineRecoilDeg: 13.7 },
  EU: { label: 'Europe', baselineRecoilDeg: 14.3 },
  NA: { label: 'North America', baselineRecoilDeg: 14.6 },
};
export const ZONE_IDS = Object.keys(ZONES);

export const FPS_NOMINAL = 59.4; // 60 fps − 1 %
export const FPS_MARGINAL = 55;

/** HUD badge (Slide 30): NOMINAL 60fps ± 1 %, MARGINAL 55–59, DESYNC below 55. */
export const fpsBadge = (fps) => (fps >= FPS_NOMINAL ? 'NOMINAL' : fps >= FPS_MARGINAL ? 'MARGINAL' : 'DESYNC');

/**
 * Regional variance: how far a clip's vertical recoil is from the baseline of the server region it was
 * played on, rounded to 0.1°. `null` when the zone or the value is unknown.
 */
export function calcZoneDelta(verticalRecoilDeg, zone) {
  const baseline = ZONES[zone]?.baselineRecoilDeg;
  if (baseline === undefined || !Number.isFinite(verticalRecoilDeg)) return null;
  return Math.round((verticalRecoilDeg - baseline) * 10) / 10;
}
