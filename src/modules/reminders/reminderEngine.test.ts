import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultReminderState,
  ensureDailyRollover,
  findDueReminder,
  GARDEN_REMINDER_ID,
  GARDEN_REMINDER_TITLE,
  getDailyProgress,
  getNextUpcomingReminder,
  normalizeTimes,
} from './reminderEngine.ts';

test('default reminder state includes 7 mindful activities with Mind Garden enabled by default', () => {
  const state = createDefaultReminderState(new Date('2026-11-29T09:00:00'));
  assert.equal(state.activities.length, 7);
  assert.deepEqual(
    state.activities.map((a) => a.title),
    [
      'Viết ghi chú',
      'Ngồi thở',
      'Ngắm thiên nhiên',
      'Đi dạo chân đất',
      'Nghe kinh',
      'Lạy Phật',
      GARDEN_REMINDER_TITLE,
    ]
  );
  const garden = state.activities.find((a) => a.id === GARDEN_REMINDER_ID);
  assert.ok(garden);
  assert.equal(garden.enabled, true);
  assert.deepEqual(garden.times, ['20:00']);
});

test('normalizeTimes validates, deduplicates, and sorts HH:MM values', () => {
  assert.deepEqual(normalizeTimes(['21:00', '08:00', '25:99', '08:00', '14:30']), [
    '08:00',
    '14:30',
    '21:00',
  ]);
});

test('findDueReminder triggers scheduled slot once and ignores completed activities', () => {
  const baseDate = new Date('2026-11-29T08:00:00');
  const state = createDefaultReminderState(baseDate);

  const first = findDueReminder(state, baseDate);
  assert.equal(first?.activity.id, 'sit-breathe');
  assert.equal(first?.reason, 'scheduled');

  const afterTriggered = {
    ...state,
    daily: {
      ...state.daily,
      triggeredSlots: { [first!.slotKey]: true },
    },
  };
  assert.equal(findDueReminder(afterTriggered, baseDate), null);
});

test('findDueReminder detects expired 10-minute snooze', () => {
  const now = new Date('2026-11-29T09:15:00');
  const state = createDefaultReminderState(now);
  state.daily.snoozedUntil['write-note'] = now.getTime() - 1000;

  const due = findDueReminder(state, now);
  assert.equal(due?.activity.id, 'write-note');
  assert.equal(due?.reason, 'snoozed');
});

test('ensureDailyRollover resets daily state on new local calendar day', () => {
  const day1 = new Date('2026-11-29T22:00:00');
  const state = createDefaultReminderState(day1);
  state.daily.completedIds = ['write-note', 'sit-breathe'];

  const day2 = new Date('2026-11-30T07:00:00');
  const rolled = ensureDailyRollover(state, day2);
  assert.equal(rolled.daily.dateKey, '2026-11-30');
  assert.deepEqual(rolled.daily.completedIds, []);
});

test('getDailyProgress and getNextUpcomingReminder compute active progress', () => {
  const now = new Date('2026-11-29T09:00:00');
  const state = createDefaultReminderState(now);
  state.daily.completedIds = ['write-note', 'sit-breathe'];

  const progress = getDailyProgress(state);
  assert.equal(progress.completed, 2);
  assert.equal(progress.total, 7);

  const next = getNextUpcomingReminder(state, now);
  assert.equal(next?.activity.id, 'nature-gaze');
  assert.equal(next?.time, '10:30');
});
