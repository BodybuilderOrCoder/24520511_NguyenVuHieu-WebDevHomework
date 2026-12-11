import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calcZoneDelta, fpsBadge, PLAYERS, STAGES, ZONE_IDS, ZONES } from '../telemetry.js';
import { ROOM_IDS, ROOMS } from '../rooms.js';

test('fpsBadge thresholds from Slide 30: NOMINAL >= 59.4, MARGINAL >= 55, DESYNC below', () => {
  assert.equal(fpsBadge(60), 'NOMINAL');
  assert.equal(fpsBadge(59.4), 'NOMINAL');
  assert.equal(fpsBadge(59.39), 'MARGINAL');
  assert.equal(fpsBadge(55), 'MARGINAL');
  assert.equal(fpsBadge(54.9), 'DESYNC');
});

test('calcZoneDelta compares recoil with the zone baseline, rounded to 0.1 degree', () => {
  assert.equal(calcZoneDelta(14.2, 'SEA'), Math.round((14.2 - ZONES.SEA.baselineRecoilDeg) * 10) / 10);
  assert.equal(calcZoneDelta(ZONES.KR.baselineRecoilDeg, 'KR'), 0);
  assert.equal(calcZoneDelta(14.2, 'MARS'), null);
  assert.equal(calcZoneDelta(Number.NaN, 'SEA'), null);
});

test('enumerations used by client, server and tool schemas', () => {
  assert.deepEqual(PLAYERS, ['himass', 'tanvuu']);
  assert.ok(STAGES.length >= 3);
  assert.deepEqual(ZONE_IDS, Object.keys(ZONES));
  assert.deepEqual(ROOM_IDS, ROOMS.map((r) => r.id));
  assert.deepEqual(ROOM_IDS, ['appeal-hub', 'hen-ho']);
});
