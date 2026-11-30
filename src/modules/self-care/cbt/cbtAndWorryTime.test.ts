import test from 'node:test';
import assert from 'node:assert/strict';
import { COGNITIVE_TRAPS } from './cognitiveTrapsData.ts';
import { COUNTER_EVIDENCE_PROMPTS } from './thoughtRecordData.ts';
import {
  formatEndTime,
  hasClosedWorryTimeToday,
  isWithinWorryTimeWindow,
  shouldDispatchWorryTimeNotification,
  shouldShowWorryTimeAppReminder,
} from '../worry-time/worryTimeSchedule.ts';
import type { WorryTimeSessionEntry, WorryTimeSettings } from '../../../types/selfCare.ts';

test('COGNITIVE_TRAPS provides all 10 required CBT traps with Vietnamese examples and questions', () => {
  assert.equal(COGNITIVE_TRAPS.length, 10);
  for (const trap of COGNITIVE_TRAPS) {
    assert.ok(trap.id.length > 0);
    assert.ok(trap.name.length > 0);
    assert.ok(trap.oneSentenceDescription.length > 0);
    assert.ok(trap.everydayExample.length > 0);
    assert.ok(trap.reflectionQuestions.length >= 1);
  }
});

test('COUNTER_EVIDENCE_PROMPTS includes core rotating questions', () => {
  const joined = COUNTER_EVIDENCE_PROMPTS.join(' ');
  assert.ok(joined.includes('bạn thân'));
  assert.ok(joined.includes('cách nhìn khác'));
  assert.ok(joined.includes('tệ nhất'));
});

test('worryTimeSchedule handles time window, end time formatting, and gentle reminders', () => {
  assert.equal(formatEndTime('18:00', 20), '18:20');
  assert.equal(formatEndTime('23:50', 20), '00:10');

  const settings: WorryTimeSettings = {
    enabled: true,
    startTime: '18:00',
    durationMinutes: 20,
    browserNotificationEnabled: false,
  };

  const at1810 = new Date(2026, 10, 29, 18, 10, 0);
  const at1750 = new Date(2026, 10, 29, 17, 50, 0);
  const at1900 = new Date(2026, 10, 29, 19, 0, 0);

  assert.equal(isWithinWorryTimeWindow(settings, at1810), true);
  assert.equal(isWithinWorryTimeWindow(settings, at1750), false);
  assert.equal(isWithinWorryTimeWindow(settings, at1900), false);

  // In-app gentle reminder triggers when enabled and not closed today
  assert.equal(shouldShowWorryTimeAppReminder(settings, 2, false, at1810), true);
  assert.equal(shouldShowWorryTimeAppReminder(settings, 2, false, at1900), true);
  assert.equal(shouldShowWorryTimeAppReminder(settings, 0, false, at1750), false);
  assert.equal(shouldShowWorryTimeAppReminder(settings, 2, true, at1810), false);

  // Browser notification dispatch check
  const notifSettings: WorryTimeSettings = {
    ...settings,
    browserNotificationEnabled: true,
  };
  assert.equal(shouldDispatchWorryTimeNotification(notifSettings, at1810), true);
  assert.equal(
    shouldDispatchWorryTimeNotification(
      { ...notifSettings, lastNotifiedDate: '2026-11-29' },
      at1810
    ),
    false
  );

  const sessions: WorryTimeSessionEntry[] = [
    {
      id: 'wt-1',
      timestamp: at1810.getTime(),
      durationSeconds: 600,
      reviewedCount: 1,
      actionableCount: 1,
      outOfControlCount: 0,
      itemsSnapshot: [],
    },
  ];
  assert.equal(hasClosedWorryTimeToday(sessions, at1810), true);
});
