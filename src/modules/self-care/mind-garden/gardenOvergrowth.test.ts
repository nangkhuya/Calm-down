import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ONE_REAL_DAY_MS,
  OVERGROWTH_AUTO_CLEAR_RATIO,
  OVERGROWTH_CELL_COUNT,
  OVERGROWTH_THRESHOLD_DAYS,
  OVERGROWTH_THRESHOLD_MS,
  applyTrimmedCells,
  completeOvergrowthClearing,
  computeOvergrowthProgress,
  createInitialOvergrowthState,
  createSimulatedOvergrowthState,
  evaluateGardenEntry,
  formatAbsentDaysNotice,
  getCellWorldCenter,
  sampleWeedPatchNoise,
  sanitizeOvergrowthState,
  trimNextBatchOfCells,
  worldToCellIndex,
} from './gardenOvergrowth.ts';

const BASE_TIME = Date.UTC(2026, 5, 1, 8, 0, 0);

test('first-ever gateway visit stays clean and records timestamp', () => {
  const initial = createInitialOvergrowthState();
  const { state, newlyTriggered } = evaluateGardenEntry(initial, BASE_TIME);
  assert.equal(newlyTriggered, false);
  assert.equal(state.active, false);
  assert.equal(state.lastEnteredAt, BASE_TIME);
  assert.equal(computeOvergrowthProgress(state.cellMask).remainingCells, 0);
});

test('returning just under 7 real days does not trigger overgrowth', () => {
  const first = evaluateGardenEntry(createInitialOvergrowthState(), BASE_TIME).state;
  const justBeforeSevenDays = BASE_TIME + OVERGROWTH_THRESHOLD_MS - 1_000;
  const { state, newlyTriggered } = evaluateGardenEntry(first, justBeforeSevenDays);
  assert.equal(newlyTriggered, false);
  assert.equal(state.active, false);
  assert.equal(state.lastEnteredAt, justBeforeSevenDays);
});

test('returning at exactly 7 real days triggers full 64-cell overgrowth', () => {
  const first = evaluateGardenEntry(createInitialOvergrowthState(), BASE_TIME).state;
  const sevenDaysLater = BASE_TIME + OVERGROWTH_THRESHOLD_MS;
  const { state, newlyTriggered } = evaluateGardenEntry(first, sevenDaysLater);
  assert.equal(newlyTriggered, true);
  assert.equal(state.active, true);
  assert.equal(state.absentDays, OVERGROWTH_THRESHOLD_DAYS);
  assert.equal(state.triggeredAt, sevenDaysLater);
  assert.ok(state.seed > 0);
  const progress = computeOvergrowthProgress(state.cellMask);
  assert.equal(progress.totalActiveCells, OVERGROWTH_CELL_COUNT);
  assert.equal(progress.remainingCells, OVERGROWTH_CELL_COUNT);
  assert.equal(progress.clearedPercent, 0);
});

test('returning after 12 days reports absentDays = 12', () => {
  const first = evaluateGardenEntry(createInitialOvergrowthState(), BASE_TIME).state;
  const later = BASE_TIME + 12 * ONE_REAL_DAY_MS + 4 * 60 * 60 * 1000;
  const { state, newlyTriggered } = evaluateGardenEntry(first, later);
  assert.equal(newlyTriggered, true);
  assert.equal(state.absentDays, 12);
});

test('re-entering within 7 days preserves partial trimming progress', () => {
  const first = evaluateGardenEntry(createInitialOvergrowthState(), BASE_TIME).state;
  const triggered = evaluateGardenEntry(first, BASE_TIME + OVERGROWTH_THRESHOLD_MS).state;
  const trimmed = applyTrimmedCells(triggered, [0, 1, 2, 3, 4], BASE_TIME + OVERGROWTH_THRESHOLD_MS + 5_000).state;

  const revisitTime = BASE_TIME + OVERGROWTH_THRESHOLD_MS + 2 * ONE_REAL_DAY_MS;
  const revisit = evaluateGardenEntry(trimmed, revisitTime);
  assert.equal(revisit.newlyTriggered, false);
  assert.equal(revisit.state.active, true);
  assert.equal(revisit.state.lastEnteredAt, revisitTime);
  assert.equal(computeOvergrowthProgress(revisit.state.cellMask).clearedCells, 5);
  assert.equal(computeOvergrowthProgress(revisit.state.cellMask).remainingCells, OVERGROWTH_CELL_COUNT - 5);
});

test('applyTrimmedCells ignores duplicate/invalid indices and auto-completes at >= 94%', () => {
  const overgrown = createSimulatedOvergrowthState(createInitialOvergrowthState(), BASE_TIME, 7);

  const dupStep = applyTrimmedCells(overgrown, [-1, 0, 0, 999, 1], BASE_TIME + 1000);
  assert.equal(dupStep.changed, true);
  assert.equal(dupStep.completed, false);
  assert.equal(computeOvergrowthProgress(dupStep.state.cellMask).clearedCells, 2);

  const noOp = applyTrimmedCells(dupStep.state, [0, 1], BASE_TIME + 1500);
  assert.equal(noOp.changed, false);
  assert.equal(noOp.completed, false);

  const thresholdCount = Math.ceil(OVERGROWTH_CELL_COUNT * OVERGROWTH_AUTO_CLEAR_RATIO);
  const batch = Array.from({ length: thresholdCount }, (_, i) => i);
  const done = applyTrimmedCells(dupStep.state, batch, BASE_TIME + 2000);
  assert.equal(done.changed, true);
  assert.equal(done.completed, true);
  assert.equal(done.state.active, false);
  assert.equal(done.state.lastClearedAt, BASE_TIME + 2000);
  assert.equal(computeOvergrowthProgress(done.state.cellMask).remainingCells, 0);
});

test('trimNextBatchOfCells clears garden in predictable 2D steps', () => {
  let state = createSimulatedOvergrowthState(createInitialOvergrowthState(), BASE_TIME, 9);
  let steps = 0;
  while (state.active && steps < 10) {
    const res = trimNextBatchOfCells(state, 16, BASE_TIME + steps * 500);
    assert.equal(res.changed, true);
    state = res.state;
    steps += 1;
  }
  assert.equal(steps, 4);
  assert.equal(state.active, false);
});

test('completeOvergrowthClearing resets active flag and zeroes mask', () => {
  const overgrown = createSimulatedOvergrowthState(createInitialOvergrowthState(), BASE_TIME, 7);
  const cleaned = completeOvergrowthClearing(overgrown, BASE_TIME + 9_000);
  assert.equal(cleaned.active, false);
  assert.equal(cleaned.triggeredAt, null);
  assert.equal(cleaned.lastClearedAt, BASE_TIME + 9_000);
  assert.equal(computeOvergrowthProgress(cleaned.cellMask).remainingCells, 0);
});

test('sanitizeOvergrowthState recovers gracefully from malformed payloads and completed masks', () => {
  assert.equal(sanitizeOvergrowthState(null).active, false);
  assert.equal(sanitizeOvergrowthState('bad').lastEnteredAt, null);

  const almostDoneMask = Array.from({ length: OVERGROWTH_CELL_COUNT }, (_, i) => (i === 0 ? 1 : 0));
  const sanitized = sanitizeOvergrowthState({
    active: true,
    lastEnteredAt: BASE_TIME,
    absentDays: 3,
    seed: -42,
    cellMask: almostDoneMask,
  });
  assert.equal(sanitized.active, false);
  assert.equal(sanitized.seed, 42);
  assert.equal(computeOvergrowthProgress(sanitized.cellMask).remainingCells, 0);
});

test('spatial cell mapping round-trips inside meadow and noise stays in [0, 1]', () => {
  for (let i = 0; i < OVERGROWTH_CELL_COUNT; i += 1) {
    const c = getCellWorldCenter(i);
    assert.equal(worldToCellIndex(c.x, c.z), i);
  }
  assert.equal(worldToCellIndex(-99, -99), 0);
  assert.equal(worldToCellIndex(99, 99), OVERGROWTH_CELL_COUNT - 1);

  for (let i = 0; i < 40; i += 1) {
    const n = sampleWeedPatchNoise(i * 0.37 - 4, i * 0.51 + 2, 12345);
    assert.ok(n >= 0 && n <= 1);
  }
  assert.equal(sampleWeedPatchNoise(1.2, -2.4, 99), sampleWeedPatchNoise(1.2, -2.4, 99));
});

test('formatAbsentDaysNotice returns gentle Vietnamese phrasing', () => {
  assert.equal(formatAbsentDaysNotice(7), '7 ngày qua chưa ghé vườn');
  assert.equal(formatAbsentDaysNotice(14), '14 ngày qua chưa ghé vườn');
});
