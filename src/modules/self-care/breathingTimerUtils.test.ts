import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BREATHING_EXHALE_MAX,
  BREATHING_EXHALE_MIN,
  BREATHING_INHALE_MAX,
  BREATHING_INHALE_MIN,
  DEFAULT_BREATHING_CONFIG,
  clampExhaleSeconds,
  clampInhaleSeconds,
  computeBreathingPhaseState,
  formatBreathingSummary,
  formatBreathingTotalDuration,
  readBreathingTimerConfig,
  sanitizeBreathingConfig,
  saveBreathingTimerConfig,
} from './breathingTimerUtils.ts';

test('clampInhaleSeconds and clampExhaleSeconds enforce safe bounds', () => {
  assert.equal(clampInhaleSeconds(0), BREATHING_INHALE_MIN);
  assert.equal(clampInhaleSeconds(99), BREATHING_INHALE_MAX);
  assert.equal(clampExhaleSeconds(1), BREATHING_EXHALE_MIN);
  assert.equal(clampExhaleSeconds(50), BREATHING_EXHALE_MAX);
  assert.equal(clampInhaleSeconds(4.4), 4);
});

test('computeBreathingPhaseState transitions smoothly through inhale, exhale, and target completion', () => {
  const cfg = { inhaleSeconds: 4, exhaleSeconds: 6, targetCycles: 2 };

  const start = computeBreathingPhaseState(0, cfg);
  assert.equal(start.phase, 'inhale');
  assert.equal(start.phaseLabel, 'Hít vào');
  assert.equal(start.remainingSeconds, 4);
  assert.equal(start.currentCycle, 1);
  assert.equal(start.isComplete, false);
  assert.ok(Math.abs(start.orbScale - 0.58) < 0.001);

  const midInhale = computeBreathingPhaseState(2000, cfg);
  assert.equal(midInhale.phase, 'inhale');
  assert.equal(midInhale.remainingSeconds, 2);
  assert.ok(midInhale.orbScale > 0.7 && midInhale.orbScale < 0.9);

  const startExhale = computeBreathingPhaseState(4000, cfg);
  assert.equal(startExhale.phase, 'exhale');
  assert.equal(startExhale.phaseLabel, 'Thở ra');
  assert.equal(startExhale.remainingSeconds, 6);
  assert.ok(Math.abs(startExhale.orbScale - 1.0) < 0.001);

  const cycle2 = computeBreathingPhaseState(10_500, cfg);
  assert.equal(cycle2.phase, 'inhale');
  assert.equal(cycle2.currentCycle, 2);
  assert.equal(cycle2.completedCycles, 1);
  assert.equal(cycle2.isComplete, false);

  const done = computeBreathingPhaseState(20_000, cfg);
  assert.equal(done.isComplete, true);
  assert.equal(done.completedCycles, 2);
  assert.equal(done.remainingSeconds, 0);
});

test('computeBreathingPhaseState supports open-ended continuous targetCycles = 0', () => {
  const cfg = { inhaleSeconds: 3, exhaleSeconds: 3, targetCycles: 0 };
  const afterMany = computeBreathingPhaseState(60_500, cfg);
  assert.equal(afterMany.isComplete, false);
  assert.equal(afterMany.completedCycles, 10);
  assert.equal(afterMany.currentCycle, 11);
});

test('readBreathingTimerConfig and saveBreathingTimerConfig sanitize and persist settings', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  } as Storage;

  assert.deepEqual(readBreathingTimerConfig(mockStorage), DEFAULT_BREATHING_CONFIG);

  const saved = saveBreathingTimerConfig(
    { inhaleSeconds: 6, exhaleSeconds: 8, targetCycles: 8 },
    mockStorage
  );
  assert.deepEqual(saved, { inhaleSeconds: 6, exhaleSeconds: 8, targetCycles: 8 });
  assert.deepEqual(readBreathingTimerConfig(mockStorage), saved);

  const malformed = sanitizeBreathingConfig({ inhaleSeconds: 999, exhaleSeconds: -4, targetCycles: 42 });
  assert.deepEqual(malformed, {
    inhaleSeconds: BREATHING_INHALE_MAX,
    exhaleSeconds: BREATHING_EXHALE_MIN,
    targetCycles: DEFAULT_BREATHING_CONFIG.targetCycles,
  });
});

test('formatBreathingTotalDuration formats seconds, minutes, and open-ended mode cleanly', () => {
  assert.equal(
    formatBreathingTotalDuration({ inhaleSeconds: 4, exhaleSeconds: 6, targetCycles: 5 }),
    '50s'
  );
  assert.equal(
    formatBreathingTotalDuration({ inhaleSeconds: 5, exhaleSeconds: 7, targetCycles: 5 }),
    '1p'
  );
  assert.equal(
    formatBreathingTotalDuration({ inhaleSeconds: 5, exhaleSeconds: 7, targetCycles: 8 }),
    '1p 36s'
  );
  assert.equal(
    formatBreathingTotalDuration({ inhaleSeconds: 4, exhaleSeconds: 4, targetCycles: 0 }),
    null
  );
});

test('formatBreathingSummary builds a concise single-line rhythm summary', () => {
  assert.equal(
    formatBreathingSummary({ inhaleSeconds: 4, exhaleSeconds: 6, targetCycles: 5 }),
    'Hít 4s · Thở 6s · 5 nhịp (50s)'
  );
  assert.equal(
    formatBreathingSummary({ inhaleSeconds: 5, exhaleSeconds: 7, targetCycles: 0 }),
    'Hít 5s · Thở 7s · Tự do'
  );
});
