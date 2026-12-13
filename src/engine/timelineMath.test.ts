import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampTime,
  getSceneAtTime,
  formatTimecode,
  computeCameraShake,
  evalCubicBezier,
  seededRandom,
} from './timelineMath';
import { TOTAL_DURATION } from '../data/subtitles';

test('clampTime keeps values within 0 and 37.5 seconds', () => {
  assert.equal(clampTime(-5), 0);
  assert.equal(clampTime(12.34), 12.34);
  assert.equal(clampTime(99), TOTAL_DURATION);
  assert.equal(clampTime(Number.NaN), 0);
});

test('getSceneAtTime returns correct scene across all 5 segments', () => {
  assert.equal(getSceneAtTime(0).id, 1);
  assert.equal(getSceneAtTime(3.49).id, 1);
  assert.equal(getSceneAtTime(3.5).id, 2);
  assert.equal(getSceneAtTime(10.9).id, 2);
  assert.equal(getSceneAtTime(11.0).id, 3);
  assert.equal(getSceneAtTime(17.8).id, 3);
  assert.equal(getSceneAtTime(18.0).id, 4);
  assert.equal(getSceneAtTime(29.6).id, 4);
  assert.equal(getSceneAtTime(29.8).id, 5);
  assert.equal(getSceneAtTime(37.5).id, 5);
});

test('formatTimecode formats seconds cleanly into MM:SS.hh', () => {
  assert.equal(formatTimecode(0), '00:00.00');
  assert.equal(formatTimecode(3.5), '00:03.50');
  assert.equal(formatTimecode(37.5), '00:37.50');
});

test('computeCameraShake triggers non-zero displacement at impact times and zero when idle', () => {
  const idle = computeCameraShake(0.5);
  assert.equal(idle.x, 0);
  assert.equal(idle.y, 0);

  const impact = computeCameraShake(1.73);
  assert.ok(Math.abs(impact.x) > 0 || Math.abs(impact.y) > 0);

  const afterImpact = computeCameraShake(2.0);
  assert.equal(afterImpact.x, 0);
  assert.equal(afterImpact.y, 0);
});

test('evalCubicBezier hits exact endpoints and deterministic seededRandom is stable', () => {
  const p0 = { x: 100, y: 1200 };
  const p1 = { x: 300, y: 1000 };
  const p2 = { x: 700, y: 800 };
  const p3 = { x: 900, y: 500 };

  assert.deepEqual(evalCubicBezier(p0, p1, p2, p3, 0), p0);
  assert.deepEqual(evalCubicBezier(p0, p1, p2, p3, 1), p3);

  const r1 = seededRandom(42);
  const r2 = seededRandom(42);
  assert.equal(r1, r2);
  assert.ok(r1 >= 0 && r1 < 1);
});
