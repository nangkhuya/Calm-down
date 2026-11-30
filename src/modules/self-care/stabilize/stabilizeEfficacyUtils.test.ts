import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStabilizeEfficacy } from './stabilizeEfficacyUtils.ts';
import {
  getSuggestedExercises,
  PMR_SAFETY_REMINDER,
  TIPP_CARDS,
  TIPP_MEDICAL_WARNING,
} from './stabilizeData.ts';
import type { StabilizeSessionEntry } from '../../../types/selfCare.ts';

test('computeStabilizeEfficacy handles empty session list gently', () => {
  const report = computeStabilizeEfficacy([]);
  assert.equal(report.totalSessions, 0);
  assert.equal(report.summaries.length, 0);
  assert.equal(report.mostHelpful, null);
  assert.ok(report.descriptiveSummary.includes('Chưa có buổi tập'));
});

test('computeStabilizeEfficacy summarizes averages descriptively and ranks most helpful', () => {
  const sessions: StabilizeSessionEntry[] = [
    {
      id: 's1',
      timestamp: 1000,
      exerciseId: 'long_exhale_breathing',
      exerciseTitle: 'Thở với nhịp thở ra dài hơn hít vào',
      durationSeconds: 180,
      distressBefore: 8,
      distressAfter: 4,
    },
    {
      id: 's2',
      timestamp: 2000,
      exerciseId: 'long_exhale_breathing',
      exerciseTitle: 'Thở với nhịp thở ra dài hơn hít vào',
      durationSeconds: 180,
      distressBefore: 7,
      distressAfter: 5,
    },
    {
      id: 's3',
      timestamp: 3000,
      exerciseId: 'grounding_54321',
      exerciseTitle: 'Grounding 5-4-3-2-1',
      durationSeconds: 120,
      distressBefore: 6,
      distressAfter: 5,
    },
  ];

  const report = computeStabilizeEfficacy(sessions);
  assert.equal(report.totalSessions, 3);
  assert.equal(report.summaries.length, 2);
  assert.equal(report.mostHelpful?.exerciseId, 'long_exhale_breathing');
  assert.equal(report.mostHelpful?.avgBefore, 7.5);
  assert.equal(report.mostHelpful?.avgAfter, 4.5);
  assert.equal(report.mostHelpful?.avgRelief, 3);
  assert.equal(report.mostHelpful?.easedSessionsCount, 2);
  assert.ok(report.descriptiveSummary.includes('mô tả cá nhân'));
});

test('getSuggestedExercises recommends 3 appropriate tools by distress level', () => {
  assert.deepEqual(getSuggestedExercises(8), [
    'long_exhale_breathing',
    'dbt_tipp',
    'grounding_54321',
  ]);
  assert.deepEqual(getSuggestedExercises(5), [
    'grounding_54321',
    'dbt_stop',
    'long_exhale_breathing',
  ]);
  assert.deepEqual(getSuggestedExercises(2), [
    'pmr',
    'long_exhale_breathing',
    'dbt_stop',
  ]);
});

test('safety copy forbids ice, painful stimuli, and includes TIPP medical caution', () => {
  const tCard = TIPP_CARDS.find((c) => c.letter === 'T');
  assert.ok(tCard);
  assert.ok(tCard.guidance.includes('KHÔNG dùng đá lạnh'));
  assert.ok(!tCard.guidance.toLowerCase().includes('chườm đá'));
  assert.ok(TIPP_MEDICAL_WARNING.includes('tim mạch'));
  assert.ok(TIPP_MEDICAL_WARNING.includes('mang thai'));
  assert.ok(PMR_SAFETY_REMINDER.includes('không căng đến mức đau'));
});
