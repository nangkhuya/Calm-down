import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampSpeechRate,
  DEFAULT_NARRATION_SETTINGS,
  describeSpeechRate,
  hasVietnameseVoiceAvailable,
  loadNarrationSettings,
  narrationService,
  pickPreferredVoice,
  resetNarrationSettings,
  saveNarrationSettings,
  sortVoicesVietnameseFirst,
  type StorageLike,
  type VoiceLike,
} from './narrationService.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('sortVoicesVietnameseFirst prioritizes vi-VN and vi voices ahead of others', () => {
  const voices: VoiceLike[] = [
    { voiceURI: 'en-1', name: 'English US', lang: 'en-US', localService: true },
    { voiceURI: 'vi-gen', name: 'Vietnamese Generic', lang: 'vi', localService: false },
    { voiceURI: 'vi-vn', name: 'Hoai My (vi-VN)', lang: 'vi-VN', localService: true },
  ];

  const sorted = sortVoicesVietnameseFirst(voices);
  assert.equal(sorted[0].voiceURI, 'vi-vn');
  assert.equal(sorted[1].voiceURI, 'vi-gen');
  assert.equal(sorted[2].voiceURI, 'en-1');
  assert.equal(hasVietnameseVoiceAvailable(voices), true);
  assert.equal(hasVietnameseVoiceAvailable([voices[0]]), false);
});

test('pickPreferredVoice honors savedVoiceURI when available and falls back to vi-VN', () => {
  const voices: VoiceLike[] = [
    { voiceURI: 'en-1', name: 'English US', lang: 'en-US', localService: true },
    { voiceURI: 'vi-vn-a', name: 'Linh (vi-VN)', lang: 'vi-VN', localService: true },
    { voiceURI: 'vi-vn-b', name: 'Nam (vi-VN)', lang: 'vi-VN', localService: false },
  ];

  assert.equal(pickPreferredVoice(voices, 'vi-vn-b')?.voiceURI, 'vi-vn-b');
  assert.equal(pickPreferredVoice(voices, 'missing-id')?.voiceURI, 'vi-vn-a');
  assert.equal(pickPreferredVoice(voices, null)?.voiceURI, 'vi-vn-a');
});

test('clampSpeechRate and describeSpeechRate enforce gentle slow-to-moderate range', () => {
  assert.equal(clampSpeechRate(0.2), 0.7);
  assert.equal(clampSpeechRate(2.0), 1.15);
  assert.equal(clampSpeechRate(0.85), 0.85);
  assert.equal(describeSpeechRate(0.75), 'Chậm');
  assert.equal(describeSpeechRate(0.85), 'Dịu nhẹ');
  assert.equal(describeSpeechRate(1.0), 'Vừa');
});

test('narration settings persist and reset cleanly via storage', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadNarrationSettings(storage), DEFAULT_NARRATION_SETTINGS);

  const saved = saveNarrationSettings(
    { voiceURI: 'vi-vn-a', rate: 0.75, muted: true },
    storage
  );
  assert.equal(saved.voiceURI, 'vi-vn-a');
  assert.equal(saved.rate, 0.75);
  assert.equal(saved.muted, true);

  const reloaded = loadNarrationSettings(storage);
  assert.deepEqual(reloaded, saved);

  const reset = resetNarrationSettings(storage);
  assert.deepEqual(reset, DEFAULT_NARRATION_SETTINGS);
  assert.deepEqual(loadNarrationSettings(storage), DEFAULT_NARRATION_SETTINGS);
});

test('external TTS adapter registration and muted state behave safely', async () => {
  narrationService.registerExternalAdapter({
    id: 'mock-ai-tts',
    label: 'Mock AI Voice',
    async synthesize() {
      return { audioUrl: '/audio/rain.mp3' };
    },
  });

  assert.equal(narrationService.getExternalAdapter()?.id, 'mock-ai-tts');
  assert.equal(narrationService.getActiveProviderLabel(), 'Giọng AI (Mock AI Voice)');

  narrationService.clearExternalAdapter();
  assert.equal(narrationService.getExternalAdapter(), null);
  assert.equal(narrationService.getActiveProviderLabel(true), 'Tệp âm thanh (.mp3/.wav)');
});
