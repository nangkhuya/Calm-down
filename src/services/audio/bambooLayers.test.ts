import assert from 'node:assert/strict';
import test from 'node:test';
import { BAMBOO_SHADES, getBambooShadeConfig } from './bambooLayers.ts';

test('BAMBOO_SHADES exposes default bamboo wind and walking shades', () => {
  assert.equal(BAMBOO_SHADES.length, 2);
  assert.deepEqual(
    BAMBOO_SHADES.map((s) => s.id),
    ['default', 'walking']
  );
  assert.ok(BAMBOO_SHADES[1].credit.includes('dobroide (#234456 · CC BY 4.0)'));
});

test('getBambooShadeConfig resolves walking shade safely', () => {
  const walking = getBambooShadeConfig('walking');
  assert.equal(walking.audioSrc, '/audio/bamboo-walking.mp3');
  assert.equal(walking.label, 'Đi bộ');
});
