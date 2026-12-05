import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ATLAS_MAX_SCALE,
  ATLAS_MIN_SCALE,
  DEFAULT_ATLAS_VIEWPORT,
  clampPan,
  computeFocusPan,
  computeLayerParallaxX,
  computeZoomAroundPoint,
  getAtlasOrientation,
  getShortestYawDelta,
  isDefaultViewport,
  normalizeYaw,
} from './atlasViewport.ts';

test('normalizeYaw wraps negative, overflow, and 360 angles cleanly into [0, 360)', () => {
  assert.equal(normalizeYaw(0), 0);
  assert.equal(normalizeYaw(360), 0);
  assert.equal(normalizeYaw(-45), 315);
  assert.equal(normalizeYaw(725), 5);
  assert.equal(normalizeYaw(Number.NaN), 0);
});

test('getShortestYawDelta returns minimal signed angle in (-180, 180]', () => {
  assert.equal(getShortestYawDelta(350, 10), 20);
  assert.equal(getShortestYawDelta(10, 350), -20);
  assert.equal(getShortestYawDelta(0, 180), 180);
  assert.equal(getShortestYawDelta(90, 270), 180);
});

test('getAtlasOrientation distinguishes anterior, oblique, lateral, and posterior views without collapsing', () => {
  const front = getAtlasOrientation(0);
  assert.equal(front.isPosterior, false);
  assert.equal(front.presetId, 'front');
  assert.equal(front.label, 'Mặt trước');
  assert.equal(front.lateralWeight, 0);

  const oblique = getAtlasOrientation(52);
  assert.equal(oblique.isPosterior, false);
  assert.equal(oblique.presetId, 'oblique');
  assert.ok(Math.abs(oblique.visualRotateYDeg) > 25 && Math.abs(oblique.visualRotateYDeg) < 65);

  const lateral = getAtlasOrientation(90);
  assert.ok(lateral.lateralWeight > 0.999 && lateral.lateralWeight <= 1);
  assert.equal(lateral.label, 'Nghiêng phải');
  assert.ok(Math.abs(lateral.visualRotateYDeg) <= 65);

  const back = getAtlasOrientation(180);
  assert.equal(back.isPosterior, true);
  assert.equal(back.presetId, 'back');
  assert.equal(back.label, 'Mặt sau');
});

test('computeZoomAroundPoint pins the pointer coordinate and resets cleanly at 1x', () => {
  const zoomed = computeZoomAroundPoint({ scale: 1, panX: 0, panY: 0 }, 2, 40, -60, 400, 400);
  assert.equal(zoomed.scale, 2);
  assert.equal(zoomed.panX, -40);
  assert.equal(zoomed.panY, 60);

  const clampedMax = computeZoomAroundPoint(zoomed, 99, 0, 0, 400, 400);
  assert.equal(clampedMax.scale, ATLAS_MAX_SCALE);

  const reset = computeZoomAroundPoint(zoomed, 0.5, 40, -60, 400, 400);
  assert.equal(reset.scale, ATLAS_MIN_SCALE);
  assert.equal(reset.panX, 0);
  assert.equal(reset.panY, 0);
});

test('clampPan and computeFocusPan respect container bounds and posterior mirroring', () => {
  assert.deepEqual(clampPan(120, -200, 1, 360, 420), { panX: 0, panY: 0 });

  const frontFocus = computeFocusPan(146, 260, false, 2.2, 380, 420);
  const backFocus = computeFocusPan(146, 260, true, 2.2, 380, 420);
  // Liver on viewer's left (146 < 190) pans right (+X) in front view and left (-X) in back view
  assert.ok(frontFocus.panX > 0);
  assert.ok(backFocus.panX < 0);
  assert.equal(Math.round(frontFocus.panY), Math.round(backFocus.panY));
});

test('computeLayerParallaxX separates outer and deep layers along opposite directions', () => {
  const p = computeLayerParallaxX(0.8, false);
  assert.ok(p.surface > p.muscle);
  assert.ok(p.muscle > p.organs);
  assert.ok(p.organs > p.skeleton);
  assert.equal(isDefaultViewport(DEFAULT_ATLAS_VIEWPORT), true);
});
