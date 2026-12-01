import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLESSING_ABOVE_50,
  BLESSING_BELOW_50,
  ENERGY_LEVEL_OPTIONS,
  getLocalDateKey,
  getWellbeingBlessing,
  readDailyWellbeingState,
  recordDailyWellbeingSelection,
  recordDailyWellbeingShown,
  shouldShowDailyWellbeingPrompt,
} from './dailyWellbeingService.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('getWellbeingBlessing returns expected blessing above and below 50%', () => {
  assert.equal(getWellbeingBlessing(30), BLESSING_BELOW_50);
  assert.equal(getWellbeingBlessing(65), BLESSING_ABOVE_50);
  assert.equal(getWellbeingBlessing(100), BLESSING_ABOVE_50);
  assert.equal(ENERGY_LEVEL_OPTIONS.length, 3);
});

test('daily well-being prompt shows only on first visit of the day and once after 20:00', () => {
  const storage = createMemoryStorage();

  // Visit 1: 08:15 AM -> should show
  const morningVisit = new Date(2026, 11, 1, 8, 15, 0);
  assert.equal(shouldShowDailyWellbeingPrompt(morningVisit, storage), true);
  recordDailyWellbeingShown(morningVisit, storage);

  // Visit 2: 11:30 AM same day -> must NOT show
  const noonVisit = new Date(2026, 11, 1, 11, 30, 0);
  assert.equal(shouldShowDailyWellbeingPrompt(noonVisit, storage), false);

  // Visit 3: 19:59 PM same day -> still before 20:00 -> must NOT show
  const beforeEveningVisit = new Date(2026, 11, 1, 19, 59, 0);
  assert.equal(shouldShowDailyWellbeingPrompt(beforeEveningVisit, storage), false);

  // Visit 4: 20:00 PM same day -> evening window -> SHOULD show
  const eveningVisit = new Date(2026, 11, 1, 20, 0, 0);
  assert.equal(shouldShowDailyWellbeingPrompt(eveningVisit, storage), true);
  recordDailyWellbeingSelection('high', eveningVisit, storage);

  // Visit 5 & 6: 21:15 PM and 23:40 PM same day -> must NOT show again
  assert.equal(
    shouldShowDailyWellbeingPrompt(new Date(2026, 11, 1, 21, 15, 0), storage),
    false
  );
  assert.equal(
    shouldShowDailyWellbeingPrompt(new Date(2026, 11, 1, 23, 40, 0), storage),
    false
  );

  // Next day 07:00 AM -> resets and allows first visit again
  const nextDayVisit = new Date(2026, 11, 2, 7, 0, 0);
  assert.equal(getLocalDateKey(nextDayVisit), '2026-12-02');
  assert.equal(shouldShowDailyWellbeingPrompt(nextDayVisit, storage), true);
  assert.equal(readDailyWellbeingState(nextDayVisit, storage).morningOrFirstShown, false);
});

test('first visit of day already after 20:00 only triggers once that evening', () => {
  const storage = createMemoryStorage();

  const firstLateVisit = new Date(2026, 11, 1, 20, 30, 0);
  assert.equal(shouldShowDailyWellbeingPrompt(firstLateVisit, storage), true);
  recordDailyWellbeingShown(firstLateVisit, storage);

  // Second visit at 22:00 PM same night must NOT show again
  const secondLateVisit = new Date(2026, 11, 1, 22, 0, 0);
  assert.equal(shouldShowDailyWellbeingPrompt(secondLateVisit, storage), false);
});
