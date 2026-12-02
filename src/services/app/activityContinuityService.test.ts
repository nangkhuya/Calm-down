import assert from 'node:assert/strict';
import test from 'node:test';
import {
  consumeContinuitySection,
  consumeSkipWelcomeOnRestore,
  markSkipWelcomeOnRestore,
  writeContinuitySection,
} from './activityContinuityService.ts';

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

test('markSkipWelcomeOnRestore and consumeSkipWelcomeOnRestore skip welcome once on update restore', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const sessionStorage = createMemoryStorage();
  (globalThis as { window?: unknown }).window = { sessionStorage };

  try {
    assert.equal(consumeSkipWelcomeOnRestore(), false);
    markSkipWelcomeOnRestore();
    assert.equal(consumeSkipWelcomeOnRestore(), true);
    assert.equal(consumeSkipWelcomeOnRestore(), false);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('writeContinuitySection and consumeContinuitySection preserve independent activity states', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const sessionStorage = createMemoryStorage();
  (globalThis as { window?: unknown }).window = { sessionStorage };

  try {
    writeContinuitySection('practice', {
      exerciseId: 'breathing-space',
      status: 'running',
      remainingSeconds: 42,
      dailyId: null,
    });
    writeContinuitySection('oneSutra', {
      isActive: true,
      isMinimized: true,
      isMiniPlayerTucked: false,
      isPaused: false,
      selectedSourceId: 'nhuvaytoinghe',
      selectedMode: 'listen',
    });
    writeContinuitySection('checkIn', {
      activeTab: 'checkin',
      step: 3,
      intensity: 6,
      contexts: ['Công việc'],
      sleepHours: 7,
      sleepQuality: 4,
      note: 'Đang theo dõi hơi thở',
    });

    const practice = consumeContinuitySection('practice');
    assert.equal(practice?.exerciseId, 'breathing-space');
    assert.equal(practice?.status, 'running');
    assert.equal(practice?.remainingSeconds, 42);
    assert.equal(consumeContinuitySection('practice'), null);

    const sutra = consumeContinuitySection('oneSutra');
    assert.equal(sutra?.isActive, true);
    assert.equal(sutra?.selectedMode, 'listen');

    const checkIn = consumeContinuitySection('checkIn');
    assert.equal(checkIn?.step, 3);
    assert.equal(checkIn?.note, 'Đang theo dõi hơi thở');
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});
