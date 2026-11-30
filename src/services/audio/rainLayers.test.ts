import test from 'node:test';
import assert from 'node:assert/strict';
import { getRainShadeConfig, RAIN_SHADES } from './rainLayers.ts';

test('RAIN_SHADES exposes default mix and 3 individual Freesound rain layers', () => {
  assert.equal(RAIN_SHADES.length, 4);
  assert.equal(RAIN_SHADES[0].id, 'mix');
  assert.deepEqual(
    RAIN_SHADES.slice(1).map((s) => s.id),
    ['rain-yurt', 'rain-passing', 'rain-windchimes']
  );
  assert.ok(RAIN_SHADES[0].credit.includes('BobVoldar (#725302 · CC BY 4.0)'));
  assert.ok(RAIN_SHADES[0].credit.includes('hafijur_rahman (#853607 · CC0)'));
});

test('getRainShadeConfig resolves matching shade or falls back safely', () => {
  const windchimes = getRainShadeConfig('rain-windchimes');
  assert.equal(windchimes.audioSrc, '/audio/rain-windchimes.mp3');
  assert.equal(windchimes.label, 'Mưa gió & chuông gió');
});
