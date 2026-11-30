import test from 'node:test';
import assert from 'node:assert/strict';
import { getBreathingCycleTimings, getBreathingPhaseState } from './breathingCadence.ts';

test('getBreathingCycleTimings defaults to 4s inhale / 6s exhale for 10s cycle', () => {
  assert.deepEqual(getBreathingCycleTimings(10), {
    inhaleSeconds: 4,
    exhaleSeconds: 6,
    totalSeconds: 10,
  });

  assert.deepEqual(getBreathingCycleTimings(12), {
    inhaleSeconds: 5,
    exhaleSeconds: 7,
    totalSeconds: 12,
  });
});

test('getBreathingPhaseState switches cleanly between Thở vào (0-3s) and Thở ra (4-9s)', () => {
  const s0 = getBreathingPhaseState(0, 4, 6);
  assert.equal(s0.phase, 'inhale');
  assert.equal(s0.label, 'Thở vào');
  assert.equal(s0.phaseRemainingSeconds, 4);

  const s3 = getBreathingPhaseState(3, 4, 6);
  assert.equal(s3.phase, 'inhale');
  assert.equal(s3.phaseRemainingSeconds, 1);

  const s4 = getBreathingPhaseState(4, 4, 6);
  assert.equal(s4.phase, 'exhale');
  assert.equal(s4.label, 'Thở ra');
  assert.equal(s4.phaseRemainingSeconds, 6);

  const s10 = getBreathingPhaseState(10, 4, 6);
  assert.equal(s10.phase, 'inhale');
  assert.equal(s10.label, 'Thở vào');
});
