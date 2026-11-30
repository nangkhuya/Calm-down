import test from 'node:test';
import assert from 'node:assert/strict';
import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  buildDailySeries,
  buildMonthlyHeatmap,
  computeDescriptiveStats,
} from './trendsUtils.ts';

test('buildDailySeries computes 7-day and 30-day daily averages', () => {
  const now = new Date(2026, 10, 29, 12, 0, 0).getTime();
  const entries: EmotionCheckInEntry[] = [
    {
      id: '1',
      timestamp: new Date(2026, 10, 29, 9, 0, 0).getTime(),
      emotions: ['lo_lang'],
      intensity: 8,
      contexts: ['Công việc / Học tập'],
      sleepHours: 5.5,
      sleepQuality: 2,
    },
    {
      id: '2',
      timestamp: new Date(2026, 10, 29, 20, 0, 0).getTime(),
      emotions: ['binh_yen'],
      intensity: 4,
      contexts: ['Một mình'],
      sleepHours: 8,
      sleepQuality: 4,
    },
  ];

  const week = buildDailySeries(entries, 'week', now);
  assert.equal(week.length, 7);
  assert.equal(week[6].avgIntensity, 6);
  assert.equal(week[6].count, 2);

  const month = buildDailySeries(entries, 'month', now);
  assert.equal(month.length, 30);
});

test('buildMonthlyHeatmap and computeDescriptiveStats produce non-causal descriptive outputs', () => {
  const entries: EmotionCheckInEntry[] = [
    {
      id: '1',
      timestamp: new Date(2026, 10, 10, 10, 0).getTime(),
      emotions: ['lo_lang', 'met_moi'],
      intensity: 8,
      contexts: ['Công việc / Học tập'],
      sleepHours: 5,
      sleepQuality: 2,
    },
    {
      id: '2',
      timestamp: new Date(2026, 10, 11, 10, 0).getTime(),
      emotions: ['binh_yen'],
      intensity: 3,
      contexts: ['Gia đình'],
      sleepHours: 8,
      sleepQuality: 5,
    },
  ];

  const heatmap = buildMonthlyHeatmap(entries, 2026, 10);
  const day10 = heatmap.find((c) => c.dayNumber === 10);
  assert.equal(day10?.avgIntensity, 8);
  assert.equal(day10?.level, 3);

  const stats = computeDescriptiveStats(entries);
  assert.equal(stats.totalEntries, 2);
  assert.equal(stats.topEmotions.length, 3);
  assert.ok(stats.sleepObservation.includes('không kết luận nguyên nhân'));
});
