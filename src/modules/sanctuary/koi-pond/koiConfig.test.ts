import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONFIG,
  computeArriveVelocity,
  computeBreathState,
  computePondSdf,
  getNextQualityTier,
  isDockFootprint,
  shortestAngleDiff,
} from './koiConfig.ts';

test('computePondSdf is negative inside water and positive outside perimeter', () => {
  assert.ok(computePondSdf(0, 0) < -1);
  assert.ok(computePondSdf(CONFIG.pond.halfWidth + 0.5, 0) > 0);
  assert.ok(computePondSdf(0, CONFIG.pond.halfDepth + 0.5) > 0);
});

test('computeArriveVelocity smoothly decelerates inside slowRadius and stops inside stopRadius', () => {
  const far = computeArriveVelocity({ x: 0, z: 0 }, { x: 4, z: 0 }, 1.0, 1.2, 0.15);
  assert.ok(Math.abs(far.x - 1.0) < 1e-6);

  const mid = computeArriveVelocity({ x: 0, z: 0 }, { x: 0.675, z: 0 }, 1.0, 1.2, 0.15);
  assert.ok(mid.x > 0 && mid.x < 1.0);

  const stopped = computeArriveVelocity({ x: 0, z: 0 }, { x: 0.1, z: 0 }, 1.0, 1.2, 0.15);
  assert.deepEqual(stopped, { x: 0, z: 0 });
});

test('computeBreathState follows 4-6 and 5-5 cadences smoothly', () => {
  const inhaleMid = computeBreathState(2.0, '4-6');
  assert.equal(inhaleMid.phase, 'in');
  assert.ok(Math.abs(inhaleMid.expansion - 0.5) < 0.01);

  const exhaleStart = computeBreathState(4.1, '4-6', 'in');
  assert.equal(exhaleStart.phase, 'out');
  assert.equal(exhaleStart.justTransitionedTo, 'out');

  const fiveFiveOut = computeBreathState(7.5, '5-5');
  assert.equal(fiveFiveOut.phase, 'out');
  assert.ok(Math.abs(fiveFiveOut.expansion - 0.5) < 0.01);
});

test('getNextQualityTier steps down cleanly when FPS drops below threshold', () => {
  assert.equal(getNextQualityTier(0, 38), 1);
  assert.equal(getNextQualityTier(1, 56), 1);
  assert.equal(getNextQualityTier(3, 25), 3);
});

test('shortestAngleDiff wraps across +/- PI cleanly', () => {
  const diff = shortestAngleDiff(Math.PI - 0.1, -Math.PI + 0.1);
  assert.ok(Math.abs(diff - 0.2) < 1e-6);
});

test('isDockFootprint detects dock collision margin accurately', () => {
  const dock = { x: -3.95, z: 0.1 };
  assert.equal(isDockFootprint(-3.95, 0.1, dock), true);
  assert.equal(isDockFootprint(1.0, 0.1, dock), false);
});
