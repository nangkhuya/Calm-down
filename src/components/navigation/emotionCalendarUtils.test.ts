import test from 'node:test';
import assert from 'node:assert/strict';
import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  getLocalDateKey,
  getMonthCalendarGrid,
  getWeekDays,
  groupCheckInsByDay,
  resolveDominantEmotionForEntries,
} from './emotionCalendarUtils.ts';

function makeEntry(overrides: Partial<EmotionCheckInEntry> = {}): EmotionCheckInEntry {
  return {
    id: 'entry-1',
    timestamp: new Date(2026, 11, 2, 10, 0, 0).getTime(),
    emotions: ['binh_yen'],
    intensity: 5,
    contexts: [],
    sleepHours: 7,
    sleepQuality: 3,
    ...overrides,
  };
}

test('resolveDominantEmotionForEntries picks the single highest-intensity emotion out of 2-3 selections', () => {
  const entry = makeEntry({
    emotions: ['vui', 'buon', 'binh_yen'],
    intensity: 7,
    step1Selections: [
      { loai: 'camxuc', id: 'vui', ten: 'Vui', sacThai: 'Vui nhẹ', capDo: 2 },
      { loai: 'camxuc', id: 'buon', ten: 'Buồn', sacThai: 'Chua xót', capDo: 5 },
      { loai: 'camxuc', id: 'binh_yen', ten: 'Bình yên', sacThai: null, capDo: 3 },
    ],
  });

  const resolved = resolveDominantEmotionForEntries([entry]);
  assert.ok(resolved);
  assert.equal(resolved.familyId, 'buon');
  assert.equal(resolved.label, 'Buồn');
  assert.equal(resolved.nuanceLabel, 'Chua xót');
  assert.equal(resolved.intensity5, 5);
  assert.equal(resolved.visual.faceVariant, 'crying');
  assert.equal(resolved.selectionCount, 3);
});

test('groupCheckInsByDay selects highest intensity across multiple check-ins on the same day', () => {
  const morning = makeEntry({
    id: 'm1',
    timestamp: new Date(2026, 11, 2, 8, 30, 0).getTime(),
    emotions: ['binh_yen'],
    intensity: 4,
    step1Selections: [
      { loai: 'camxuc', id: 'binh_yen', ten: 'Bình yên', sacThai: 'An ổn', capDo: 2 },
    ],
  });
  const evening = makeEntry({
    id: 'e1',
    timestamp: new Date(2026, 11, 2, 21, 15, 0).getTime(),
    emotions: ['vui'],
    intensity: 8,
    step1Selections: [
      { loai: 'camxuc', id: 'vui', ten: 'Vui', sacThai: 'Háo hức', capDo: 4 },
    ],
  });
  const nextDay = makeEntry({
    id: 'd2',
    timestamp: new Date(2026, 11, 3, 14, 0, 0).getTime(),
    emotions: ['gian'],
    intensity: 9,
  });

  const map = groupCheckInsByDay([morning, evening, nextDay]);
  const day2 = map.get(getLocalDateKey(new Date(2026, 11, 2)));
  const day3 = map.get(getLocalDateKey(new Date(2026, 11, 3)));

  assert.ok(day2);
  assert.equal(day2.familyId, 'vui');
  assert.equal(day2.intensity5, 4);
  assert.equal(day2.entryCount, 2);
  assert.equal(day2.visual.faceVariant, 'radiant');

  assert.ok(day3);
  assert.equal(day3.familyId, 'gian');
  assert.equal(day3.intensity5, 5);
  assert.equal(day3.visual.faceVariant, 'tense');
});

test('getMonthCalendarGrid and getWeekDays align Monday-first calendars accurately', () => {
  // Dec 1, 2026 is Tuesday -> 1 leading blank cell + 31 days = 32 cells
  const dec2026 = getMonthCalendarGrid(2026, 11);
  assert.equal(dec2026.length, 32);
  assert.equal(dec2026[0], null);
  assert.equal(dec2026[1]?.dayNumber, 1);
  assert.equal(dec2026[31]?.dayNumber, 31);

  // Week containing Wed Dec 2, 2026 -> Mon Nov 30 to Sun Dec 6
  const week = getWeekDays(new Date(2026, 11, 2));
  assert.equal(week.length, 7);
  assert.equal(week[0].dateKey, '2026-11-30');
  assert.equal(week[6].dateKey, '2026-12-06');
});
