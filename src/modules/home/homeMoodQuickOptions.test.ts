import test from 'node:test';
import assert from 'node:assert/strict';
import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  QUICK_MOOD_OPTIONS,
  getQuickMoodById,
  inferTodayQuickMood,
} from './homeMoodQuickOptions.ts';

test('QUICK_MOOD_OPTIONS provides 5 ordered mood levels from heavy to bright', () => {
  assert.equal(QUICK_MOOD_OPTIONS.length, 5);
  assert.deepEqual(
    QUICK_MOOD_OPTIONS.map((o) => o.id),
    ['heavy', 'low', 'neutral', 'calm', 'bright']
  );
  assert.equal(getQuickMoodById('calm').emotionId, 'binh_yen');
});

test('inferTodayQuickMood highlights today check-ins and ignores previous days', () => {
  const now = new Date(2026, 11, 5, 10, 0, 0);
  const yesterday = new Date(2026, 11, 4, 21, 0, 0);

  const oldEntry: EmotionCheckInEntry = {
    id: 'old-1',
    timestamp: yesterday.getTime(),
    emotions: ['binh_yen'],
    intensity: 8,
    contexts: [],
    sleepHours: 7,
    sleepQuality: 4,
  };
  assert.equal(inferTodayQuickMood(oldEntry, now), null);

  const todayCalm: EmotionCheckInEntry = {
    ...oldEntry,
    id: 'today-1',
    timestamp: now.getTime() - 10 * 60_000,
    emotions: ['an_on'],
  };
  assert.equal(inferTodayQuickMood(todayCalm, now), 'calm');

  const todayBright: EmotionCheckInEntry = {
    ...oldEntry,
    id: 'today-2',
    timestamp: now.getTime() - 5 * 60_000,
    emotions: ['biet_on'],
  };
  assert.equal(inferTodayQuickMood(todayBright, now), 'bright');

  const todayLow: EmotionCheckInEntry = {
    ...oldEntry,
    id: 'today-3',
    timestamp: now.getTime(),
    emotions: ['met_moi'],
  };
  assert.equal(inferTodayQuickMood(todayLow, now), 'low');
});
