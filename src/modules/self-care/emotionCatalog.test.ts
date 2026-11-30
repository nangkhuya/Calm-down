import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BODY_SENSATIONS,
  EMOTION_FAMILIES,
  formatEntryPrimarySummary,
  getBodySensationLabel,
  getEmotionLabel,
  normalizeEntry,
  PRACTICE_STATES,
  UNNAMED_EMOTION,
  VEDANA_OPTIONS,
} from './emotionCatalog.ts';
import { computeDescriptiveStats } from './trendsUtils.ts';

test('emotionCatalog provides 17 root families, 11 practiceStates, 3 vedana, and 12 bodySensations', () => {
  assert.equal(EMOTION_FAMILIES.length, 17);
  assert.equal(PRACTICE_STATES.length, 11);
  assert.equal(VEDANA_OPTIONS.length, 3);
  assert.equal(BODY_SENSATIONS.length, 12);
  assert.equal(UNNAMED_EMOTION.id, 'unnamed');
  assert.equal(getEmotionLabel('unnamed'), 'Chưa gọi tên được');
  assert.equal(getBodySensationLabel('nang-nguc'), 'Nặng ngực');
});

test('normalizeEntry preserves legacy entries and sanitizes Part A/B fields', () => {
  const legacy = normalizeEntry({
    id: 'old-1',
    timestamp: 1700000000000,
    emotions: ['lo_lang', 'binh_yen'],
    intensity: 6,
    contexts: ['Gia đình'],
    sleepHours: 7.5,
    sleepQuality: 4,
    note: 'Ghi chú cũ',
  });

  assert.deepEqual(legacy.emotions, ['lo_lang', 'binh_yen']);
  assert.equal(legacy.practice, undefined);
  assert.equal(legacy.vedana, undefined);
  assert.equal(legacy.bodySensations, undefined);
  assert.equal(legacy.underneath, undefined);

  // Enforces combined cap of 3 across emotions + practice
  const capped = normalizeEntry({
    id: 'new-1',
    timestamp: 1700000005000,
    emotions: ['buon', 'unnamed'],
    practice: [
      { id: 'tinh-lang', group: 'practice' },
      { id: 'sang-ro', group: 'practice' }, // 4th item -> trimmed by shared limit of 3
    ],
    vedana: 'xa-tho',
    bodySensations: ['nang-nguc', 'vai-gay-cung', 'lanh', 'dau-nang'],
    underneath: { familyId: 'so_hai' },
    intensity: 5,
    contexts: [],
    sleepHours: 7,
    sleepQuality: 3,
  });

  assert.deepEqual(capped.emotions, ['buon', 'unnamed']);
  assert.deepEqual(capped.practice, [{ id: 'tinh-lang', group: 'practice' }]);
  assert.equal(capped.vedana, 'xa-tho');
  assert.deepEqual(capped.bodySensations, ['nang-nguc', 'vai-gay-cung', 'lanh']);
  assert.deepEqual(capped.underneath, { familyId: 'so_hai' });
  assert.equal(formatEntryPrimarySummary(capped, ' · '), 'Buồn · Chưa gọi tên được · Tĩnh lặng');
});

test('computeDescriptiveStats counts practice states separately from emotion families and handles unnamed', () => {
  const stats = computeDescriptiveStats([
    normalizeEntry({
      id: '1',
      timestamp: 1700000000000,
      emotions: ['unnamed', 'lo_lang'],
      practice: [{ id: 'tinh-lang', group: 'practice' }],
      intensity: 6,
      contexts: [],
      sleepHours: 7,
      sleepQuality: 3,
    }),
    normalizeEntry({
      id: '2',
      timestamp: 1700000010000,
      emotions: [],
      practice: [{ id: 'tinh-lang', group: 'practice' }, { id: 'xa', group: 'practice' }],
      intensity: 4,
      contexts: [],
      sleepHours: 8,
      sleepQuality: 4,
    }),
  ]);

  assert.equal(stats.totalEntries, 2);
  assert.deepEqual(
    stats.topEmotions.map((item) => item.id),
    ['unnamed', 'lo_lang']
  );
  assert.deepEqual(stats.topPracticeStates, [
    { id: 'tinh-lang', label: 'Tĩnh lặng', count: 2 },
    { id: 'xa', label: 'Xả', count: 1 },
  ]);
});
