import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOrganicFoleyParams,
  getTeaPresetVolumes,
  TEA_FOLEY_ACTIONS,
  TEA_ROOM_LAYERS,
} from './teaRoomPresets.ts';

test('Tea room has 3 independent layers and 3 interactive foley actions', () => {
  assert.equal(TEA_ROOM_LAYERS.length, 3);
  assert.equal(TEA_FOLEY_ACTIONS.length, 3);
});

test('getTeaPresetVolumes balances brewing vs tasting states correctly', () => {
  const brewing = getTeaPresetVolumes('brewing');
  const tasting = getTeaPresetVolumes('tasting');

  assert.ok(brewing['tea-kettle'] > tasting['tea-kettle']);
  assert.ok(brewing['tea-fire'] > tasting['tea-fire']);
  assert.ok(tasting['tea-room-ambience'] > brewing['tea-room-ambience']);
  assert.ok(tasting['tea-kettle'] >= 0.15 && tasting['tea-kettle'] <= 0.25);
  assert.ok(tasting['tea-fire'] >= 0.15 && tasting['tea-fire'] <= 0.25);
});

test('computeOrganicFoleyParams constrains playbackRate to 0.96..1.04 and gain to 0.84..1.0', () => {
  const min = computeOrganicFoleyParams(0, 0);
  const max = computeOrganicFoleyParams(1, 1);
  assert.equal(min.playbackRate, 0.96);
  assert.equal(max.playbackRate, 1.04);
  assert.equal(min.gain, 0.84);
  assert.equal(max.gain, 1.0);
});
