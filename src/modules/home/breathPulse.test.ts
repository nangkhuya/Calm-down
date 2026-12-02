import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BREATH_PULSE_REPEAT,
  LAST_BREATH_PULSE_DATE_KEY,
  getHomeLocalDateKey,
  markBreathPulseClicked,
  shouldShowBreathPulse,
} from './homeHelpers.ts';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Home Hero Breath Pulse daily tracking', () => {
  it('uses local YYYY-MM-DD key and exports Infinity default repeat count', () => {
    const sample = new Date(2026, 11, 2, 0, 5, 0);
    assert.equal(getHomeLocalDateKey(sample), '2026-12-02');
    assert.equal(LAST_BREATH_PULSE_DATE_KEY, 'lastBreathPulseDate');
    assert.equal(BREATH_PULSE_REPEAT, Infinity);
  });

  it('shows pulse on first visit of day and stops for same day after click', () => {
    const storage = createMemoryStorage();
    const morning = new Date(2026, 11, 2, 8, 30, 0);
    const eveningSameDay = new Date(2026, 11, 2, 23, 59, 0);

    // First visit without clicking keeps pulse active on re-open
    assert.equal(shouldShowBreathPulse(morning, storage), true);
    assert.equal(shouldShowBreathPulse(eveningSameDay, storage), true);
    assert.equal(storage.getItem(LAST_BREATH_PULSE_DATE_KEY), null);

    // Clicking saves today's local date key and suppresses pulse for rest of same day
    markBreathPulseClicked(morning, storage);
    assert.equal(storage.getItem(LAST_BREATH_PULSE_DATE_KEY), '2026-12-02');
    assert.equal(shouldShowBreathPulse(morning, storage), false);
    assert.equal(shouldShowBreathPulse(eveningSameDay, storage), false);
  });

  it('reactivates pulse automatically when a new local calendar day begins', () => {
    const storage = createMemoryStorage();
    const dayOne = new Date(2026, 11, 2, 22, 15, 0);
    const dayTwoMidnight = new Date(2026, 11, 3, 0, 0, 1);

    markBreathPulseClicked(dayOne, storage);
    assert.equal(shouldShowBreathPulse(dayOne, storage), false);
    assert.equal(shouldShowBreathPulse(dayTwoMidnight, storage), true);
  });
});
