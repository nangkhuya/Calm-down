import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  APP_UPDATE_MEOW_SOUND_SRC,
  APP_UPDATE_SOUND_COOLDOWN_MS,
  DEFAULT_APP_UPDATE_SOUND_VOLUME,
  clampAppUpdateSoundVolume,
  shouldPlayAppUpdateSound,
} from './appUpdateSoundService.ts';

test('APP_UPDATE_MEOW_SOUND_SRC points to the existing meow asset in public/assets/aistudio', () => {
  assert.equal(APP_UPDATE_MEOW_SOUND_SRC, '/assets/aistudio/meow_56156f06.wav');
  const publicFile = path.resolve(process.cwd(), 'public', APP_UPDATE_MEOW_SOUND_SRC.slice(1));
  assert.equal(fs.existsSync(publicFile), true);
});

test('clampAppUpdateSoundVolume falls back cleanly and clamps into [0, 1]', () => {
  assert.equal(clampAppUpdateSoundVolume(undefined), DEFAULT_APP_UPDATE_SOUND_VOLUME);
  assert.equal(clampAppUpdateSoundVolume(Number.NaN), DEFAULT_APP_UPDATE_SOUND_VOLUME);
  assert.equal(clampAppUpdateSoundVolume(-0.4), 0);
  assert.equal(clampAppUpdateSoundVolume(0.35), 0.35);
  assert.equal(clampAppUpdateSoundVolume(1.5), 1);
});

test('shouldPlayAppUpdateSound respects mute, zero volume, and duplicate cooldown', () => {
  assert.equal(shouldPlayAppUpdateSound({ muted: true, volume: 0.8 }), false);
  assert.equal(shouldPlayAppUpdateSound({ muted: false, volume: 0 }), false);
  assert.equal(
    shouldPlayAppUpdateSound({
      muted: false,
      volume: 0.75,
      nowMs: 1_200,
      lastPlayedAtMs: 1_000,
      cooldownMs: APP_UPDATE_SOUND_COOLDOWN_MS,
    }),
    false
  );
  assert.equal(
    shouldPlayAppUpdateSound({
      muted: false,
      volume: 0.75,
      nowMs: 2_000,
      lastPlayedAtMs: 1_000,
      cooldownMs: APP_UPDATE_SOUND_COOLDOWN_MS,
    }),
    true
  );
});
