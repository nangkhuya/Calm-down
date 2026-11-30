import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_VALUE_AREAS } from './act/actData.ts';
import {
  computeMoodBoostInsights,
  countCompletedThisWeek,
} from './behavioral-activation/baUtils.ts';
import { SELF_COMPASSION_LETTER_PARTS } from './self-compassion/selfCompassionData.ts';
import {
  clearAllTherapyRecords,
  pickRandomSelfKindnessReminder,
  saveEmotionCheckIn,
  saveGratitudeAchievement,
  saveSelfCompassionSettings,
  saveThoughtRecord,
  selectRandomGratitudeItem,
} from '../../services/storage/therapyStorage.ts';
import type { BehavioralTaskEntry } from '../../types/selfCare.ts';

function setupMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as unknown as { window: { localStorage: typeof mockStorage } }).window = {
    localStorage: mockStorage,
  };
}

test('BA utilities count weekly completed tasks without streaks and rank mood boosts', () => {
  const now = new Date(2026, 10, 29, 12, 0, 0); // Sunday Nov 29, 2026
  const tasks: BehavioralTaskEntry[] = [
    {
      id: 'b1',
      createdAt: now.getTime(),
      updatedAt: now.getTime(),
      title: 'Đi bộ ngắn',
      dayOfWeek: 'sun',
      timeSlot: 'afternoon',
      durationMinutes: 10,
      justFiveMinutesMode: true,
      predictedEnjoyment: 4,
      predictedMastery: 5,
      status: 'completed',
      actualEnjoyment: 8,
      actualMastery: 7,
      completedAt: now.getTime(),
    },
    {
      id: 'b2',
      createdAt: now.getTime(),
      updatedAt: now.getTime(),
      title: 'Tưới cây',
      dayOfWeek: 'sat',
      timeSlot: 'morning',
      durationMinutes: 5,
      justFiveMinutesMode: true,
      predictedEnjoyment: 5,
      predictedMastery: 5,
      status: 'skipped',
    },
  ];

  assert.equal(countCompletedThisWeek(tasks, now), 1);
  const insights = computeMoodBoostInsights(tasks);
  assert.equal(insights.length, 1);
  assert.equal(insights[0].title, 'Đi bộ ngắn');
  assert.equal(insights[0].enjoymentLift, 4);
});

test('ACT provides 8 value areas and Self-Compassion has 3 letter parts', () => {
  assert.equal(ACT_VALUE_AREAS.length, 8);
  assert.equal(SELF_COMPASSION_LETTER_PARTS.length, 3);
});

test('pickRandomSelfKindnessReminder ONLY reads gratitude/achievements, never checkins or thought records', async () => {
  setupMockLocalStorage();
  await clearAllTherapyRecords();

  await saveSelfCompassionSettings({ selfKindnessReminderEnabled: true });

  // Save emotion check-in and thought record ONLY -> reminder must still return null
  await saveEmotionCheckIn({
    emotions: ['buon'],
    intensity: 8,
    contexts: ['Công việc / Học tập'],
    sleepHours: 5,
    sleepQuality: 2,
    note: 'Nhật ký cảm xúc riêng không được hiện lại làm lời nhắc.',
  });

  await saveThoughtRecord({
    status: 'completed',
    currentStep: 7,
    situation: 'Thought record riêng',
    emotions: ['lo_lang'],
    emotionIntensityBefore: 8,
    automaticThoughts: [{ id: 't1', text: 'Suy nghĩ khó chịu riêng', isHot: true }],
    beliefBefore: 80,
    evidenceFor: '',
    evidenceAgainst: '',
    cognitiveTrapIds: [],
    balancedThought: 'Cân bằng',
    emotionIntensityAfter: 5,
    beliefAfter: 40,
  });

  const whenOnlyNegativeLogsExist = await pickRandomSelfKindnessReminder();
  assert.equal(whenOnlyNegativeLogsExist, null);

  // Now add a skipped gratitude day + 1 positive gratitude entry
  await saveGratitudeAchievement({
    dateKey: '2026-11-28',
    skippedToday: true,
    items: [],
  });

  await saveGratitudeAchievement({
    dateKey: '2026-11-29',
    skippedToday: false,
    items: [
      { id: 'g1', kind: 'gratitude', text: 'Uống một tách trà ấm buổi sáng' },
    ],
  });

  const picked = await pickRandomSelfKindnessReminder();
  assert.ok(picked);
  assert.equal(picked.text, 'Uống một tách trà ấm buổi sáng');
  assert.equal(selectRandomGratitudeItem([]), null);
});
