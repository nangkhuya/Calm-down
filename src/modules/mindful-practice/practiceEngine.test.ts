import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPracticeTime,
  getActiveCue,
  getBreathingPhaseLabel,
  PRACTICE_EXERCISES,
} from './practiceEngine.ts';

test('all 4 mindful practice exercises are configured with valid durations', () => {
  assert.equal(PRACTICE_EXERCISES.length, 4);
  for (const ex of PRACTICE_EXERCISES) {
    assert.equal(ex.durationSeconds, ex.durationMinutes * 60);
    assert.ok(ex.cues.length >= 3);
  }
});

test('formatPracticeTime formats mm:ss accurately', () => {
  assert.equal(formatPracticeTime(60), '01:00');
  assert.equal(formatPracticeTime(5), '00:05');
  assert.equal(formatPracticeTime(0), '00:00');
});

test('getActiveCue and getBreathingPhaseLabel transition smoothly', () => {
  const ex = PRACTICE_EXERCISES[0];
  assert.equal(getActiveCue(ex, 0).title, ex.cues[0].title);
  assert.equal(getActiveCue(ex, 20).title, ex.cues[1].title);
  assert.equal(getBreathingPhaseLabel(2, 10), 'Hít vào nhẹ nhàng');
  assert.equal(getBreathingPhaseLabel(7, 10), 'Thở ra chậm rãi');
});
