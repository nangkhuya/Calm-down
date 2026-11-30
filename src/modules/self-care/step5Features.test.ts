import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPinConfig,
  isValidPinFormat,
  verifyPinAgainstConfig,
} from '../../services/privacy/pinLockService.ts';
import {
  sanitizeExternalUrl,
  sanitizePhoneHref,
} from './safety-plan/safetyPlanData.ts';
import {
  buildMergedSleepSeries,
  calculateSleepDurationHours,
  summarizeMergedSleepSeries,
  toLocalDateKey,
} from './sleep/sleepUtils.ts';
import {
  DEFAULT_SAFETY_PLAN,
  isSafetyPlanNonEmpty,
} from '../../services/storage/therapyStorage.ts';
import type { EmotionCheckInEntry, SleepLogEntry } from '../../types/selfCare.ts';

test('PIN format validation accepts 4-6 digits only', () => {
  assert.equal(isValidPinFormat('1234'), true);
  assert.equal(isValidPinFormat('123456'), true);
  assert.equal(isValidPinFormat('123'), false);
  assert.equal(isValidPinFormat('1234567'), false);
  assert.equal(isValidPinFormat('12a4'), false);
});

test('WebCrypto salted PIN hash verifies correct PIN and rejects wrong PIN', async () => {
  const cfg1 = await createPinConfig('2580');
  const cfg2 = await createPinConfig('2580');

  assert.notEqual(cfg1.saltHex, cfg2.saltHex);
  assert.notEqual(cfg1.hashHex, cfg2.hashHex);
  assert.equal(await verifyPinAgainstConfig('2580', cfg1), true);
  assert.equal(await verifyPinAgainstConfig('0000', cfg1), false);
});

test('Safety Plan URL & phone sanitizers block unsafe schemes', () => {
  assert.equal(sanitizeExternalUrl('https://youtu.be/abc'), 'https://youtu.be/abc');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizePhoneHref('+84 912-345-678'), '+84912345678');
  assert.equal(sanitizePhoneHref('12'), null);
  assert.equal(isSafetyPlanNonEmpty(DEFAULT_SAFETY_PLAN), false);
  assert.equal(
    isSafetyPlanNonEmpty({
      ...DEFAULT_SAFETY_PLAN,
      warningSigns: ['Tim đập nhanh'],
    }),
    true
  );
});

test('Sleep duration handles overnight wrap and merges Check-in sleep records', () => {
  assert.equal(calculateSleepDurationHours('23:15', '06:45'), 7.5);
  assert.equal(calculateSleepDurationHours('01:00', '08:00'), 7);

  const refDate = new Date(2026, 4, 20, 12, 0, 0);
  const todayKey = toLocalDateKey(refDate.getTime());
  const yesterday = new Date(refDate);
  yesterday.setDate(yesterday.getDate() - 1);

  const diaryLogs: SleepLogEntry[] = [
    {
      id: 'sl-1',
      dateKey: todayKey,
      timestamp: refDate.getTime(),
      updatedAt: refDate.getTime(),
      bedtime: '23:00',
      wakeTime: '07:00',
      durationHours: 8,
      quality: 4,
      factors: ['Phòng thoáng dịu'],
    },
  ];

  const checkIns: EmotionCheckInEntry[] = [
    {
      id: 'ci-1',
      timestamp: yesterday.getTime(),
      emotions: ['binh_yen'],
      intensity: 4,
      contexts: ['Một mình'],
      sleepHours: 6.5,
      sleepQuality: 3,
    },
    {
      // Same day as diary log — diary log should take precedence
      id: 'ci-2',
      timestamp: refDate.getTime(),
      emotions: ['vui'],
      intensity: 3,
      contexts: [],
      sleepHours: 5,
      sleepQuality: 2,
    },
  ];

  const series = buildMergedSleepSeries(diaryLogs, checkIns, 14, refDate);
  assert.equal(series.length, 14);
  const summary = summarizeMergedSleepSeries(series);
  assert.equal(summary.loggedDays, 2);
  assert.equal(summary.fromDiaryCount, 1);
  assert.equal(summary.fromCheckInCount, 1);
  assert.equal(summary.avgDurationHours, 7.3);
  assert.equal(summary.avgQuality, 3.5);
});
