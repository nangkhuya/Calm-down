import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BELL_SRC,
  DEFAULT_MINDFULNESS_BELL_SETTINGS,
  MINUTE_MS,
} from '../../config/mindfulnessBellConfig.ts';
import {
  clampBellVolume,
  computeNextBellAt,
  evaluateBellTick,
  formatBellTimeHHMM,
  loadMindfulnessBellSettings,
  resetMindfulnessBellSettings,
  saveMindfulnessBellSettings,
  type StorageLike,
} from './mindfulnessBellScheduler.ts';

function createMemoryStorage(shouldThrow = false): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      if (shouldThrow) throw new Error('Storage denied');
      return map.get(key) ?? null;
    },
    setItem(key, value) {
      if (shouldThrow) throw new Error('Storage denied');
      map.set(key, value);
    },
    removeItem(key) {
      if (shouldThrow) throw new Error('Storage denied');
      map.delete(key);
    },
  };
}

test('mindfulnessBellConfig exposes valid BELL_SRC and default MINUTE_MS', () => {
  assert.equal(typeof BELL_SRC, 'string');
  assert.ok(BELL_SRC.length > 0);
  assert.equal(MINUTE_MS, 60_000);
  assert.equal(DEFAULT_MINDFULNESS_BELL_SETTINGS.intervalMinutes, 10);
  assert.equal(DEFAULT_MINDFULNESS_BELL_SETTINGS.volume, 0.6);
  assert.equal(DEFAULT_MINDFULNESS_BELL_SETTINGS.soundEnabled, true);
  assert.equal(DEFAULT_MINDFULNESS_BELL_SETTINGS.enabled, true);
});

test('bell settings persist, clamp volume, validate interval, and tolerate storage errors', () => {
  const store = createMemoryStorage();
  assert.deepEqual(loadMindfulnessBellSettings(store), DEFAULT_MINDFULNESS_BELL_SETTINGS);

  saveMindfulnessBellSettings(
    {
      version: 1,
      enabled: false,
      intervalMinutes: 30,
      soundEnabled: false,
      volume: clampBellVolume(1.5),
    },
    store
  );

  const loaded = loadMindfulnessBellSettings(store);
  assert.equal(loaded.enabled, false);
  assert.equal(loaded.intervalMinutes, 30);
  assert.equal(loaded.soundEnabled, false);
  assert.equal(loaded.volume, 1);

  const reset = resetMindfulnessBellSettings(store);
  assert.deepEqual(reset, DEFAULT_MINDFULNESS_BELL_SETTINGS);
  assert.deepEqual(loadMindfulnessBellSettings(store), DEFAULT_MINDFULNESS_BELL_SETTINGS);

  store.setItem('an_tam_mindfulness_bell_v1', JSON.stringify({ intervalMinutes: 15 }));
  const partialLoaded = loadMindfulnessBellSettings(store);
  assert.equal(partialLoaded.enabled, true);
  assert.equal(partialLoaded.intervalMinutes, 15);

  const brokenStore = createMemoryStorage(true);
  assert.deepEqual(loadMindfulnessBellSettings(brokenStore), DEFAULT_MINDFULNESS_BELL_SETTINGS);
  assert.doesNotThrow(() =>
    saveMindfulnessBellSettings(DEFAULT_MINDFULNESS_BELL_SETTINGS, brokenStore)
  );
  assert.doesNotThrow(() => resetMindfulnessBellSettings(brokenStore));
});

test('evaluateBellTick uses absolute timestamps and never stacks overdue bells', () => {
  const t0 = 1_000_000;
  const target = computeNextBellAt(t0, 10, 1000);
  assert.equal(target, t0 + 10_000);

  // Before target -> wait
  const before = evaluateBellTick({
    enabled: true,
    nextBellAt: target,
    nowMs: t0 + 9_999,
    intervalMinutes: 10,
    isPopupOpen: false,
    isDeferred: false,
    minuteMs: 1000,
  });
  assert.equal(before.action, 'wait');
  assert.equal(before.nextBellAt, target);

  // Far overdue (e.g. returned after 45s) -> trigger ONCE and schedule from now
  const overdueNow = t0 + 45_000;
  const triggered = evaluateBellTick({
    enabled: true,
    nextBellAt: target,
    nowMs: overdueNow,
    intervalMinutes: 10,
    isPopupOpen: false,
    isDeferred: false,
    minuteMs: 1000,
  });
  assert.equal(triggered.action, 'trigger');
  assert.equal(triggered.nextBellAt, overdueNow + 10_000);
});

test('evaluateBellTick defers during meditation/audio and avoids overlapping popups', () => {
  const now = 2_000_000;
  const target = now - 500;

  const deferred = evaluateBellTick({
    enabled: true,
    nextBellAt: target,
    nowMs: now,
    intervalMinutes: 15,
    isPopupOpen: false,
    isDeferred: true,
    minuteMs: 1000,
  });
  assert.equal(deferred.action, 'defer');
  assert.equal(deferred.nextBellAt, now + 15_000);

  const alreadyOpen = evaluateBellTick({
    enabled: true,
    nextBellAt: target,
    nowMs: now,
    intervalMinutes: 15,
    isPopupOpen: true,
    isDeferred: false,
    minuteMs: 1000,
  });
  assert.equal(alreadyOpen.action, 'skip_open');
  assert.equal(alreadyOpen.nextBellAt, now + 15_000);

  const disabled = evaluateBellTick({
    enabled: false,
    nextBellAt: target,
    nowMs: now,
    intervalMinutes: 15,
    isPopupOpen: false,
    isDeferred: false,
    minuteMs: 1000,
  });
  assert.equal(disabled.action, 'idle');
  assert.equal(disabled.nextBellAt, null);
});

test('formatBellTimeHHMM formats zero-padded local 24h time', () => {
  const dt = new Date(2026, 0, 1, 7, 5, 0, 0).getTime();
  assert.equal(formatBellTimeHHMM(dt), '07:05');
});
