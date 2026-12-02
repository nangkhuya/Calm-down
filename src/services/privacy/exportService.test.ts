import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExportBundle } from './exportService.ts';

test('buildExportBundle creates structured bundle without internal preference key', () => {
  const bundle = buildExportBundle({
    worryNotes: [
      { id: 'w1', content: 'Suy nghĩ', createdAt: 1, updatedAt: 1, storageMode: 'saved' },
    ],
    moodEntries: [{ id: 'm1', mood: 'binh_an', createdAt: 2 }],
    practiceHistory: [{ id: 'p1', exerciseId: 'breathing-space', completedAt: 3, durationSeconds: 60 }],
    preferences: {
      id: 'user-prefs',
      theme: 'dark',
      reducedMotion: false,
      reducedOtherMotion: false,
      largeText: false,
      masterVolume: 0.75,
      aiNoticeAccepted: true,
      updatedAt: 4,
    },
  });

  assert.equal(bundle.app, 'AN TÂM');
  assert.equal(bundle.worryNotes.length, 1);
  assert.equal(bundle.moodEntries.length, 1);
  assert.equal('id' in bundle.preferences, false);
});
