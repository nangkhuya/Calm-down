import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkForAppUpdate,
  formatAppDateTime,
  isRemoteBuildNewerOrDifferent,
  readStoredUpdateCheck,
  type AppBuildInfo,
} from './appUpdateService.ts';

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

test('isRemoteBuildNewerOrDifferent detects version or buildTime changes', () => {
  const current: AppBuildInfo = {
    version: '1.2.0',
    buildTime: '2026-12-01T00:00:00.000Z',
  };

  assert.equal(isRemoteBuildNewerOrDifferent(current, current), false);
  assert.equal(
    isRemoteBuildNewerOrDifferent(current, {
      version: '1.2.1',
      buildTime: '2026-12-01T00:00:00.000Z',
    }),
    true
  );
  assert.equal(
    isRemoteBuildNewerOrDifferent(current, {
      version: '1.2.0',
      buildTime: '2026-12-01T01:15:00.000Z',
    }),
    true
  );
  assert.equal(isRemoteBuildNewerOrDifferent(current, null), false);
});

test('checkForAppUpdate reports up-to-date and persists last checked timestamp', async () => {
  const storage = createMemoryStorage();
  const current: AppBuildInfo = {
    version: '1.2.0',
    buildTime: '2026-12-01T00:00:00.000Z',
  };
  const now = new Date('2026-12-01T08:30:15.000Z');

  const result = await checkForAppUpdate({
    applyIfAvailable: true,
    now,
    currentBuild: current,
    storage,
    standalone: false,
    fetchImpl: async () =>
      new Response(JSON.stringify(current), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  });

  assert.equal(result.status, 'up-to-date');
  assert.equal(result.latest?.version, '1.2.0');
  assert.equal(result.checkedAt, now.toISOString());

  const stored = readStoredUpdateCheck(storage);
  assert.ok(stored);
  assert.equal(stored.version, '1.2.0');
  assert.equal(stored.checkedAt, now.toISOString());
});

test('checkForAppUpdate detects newer remote build and returns update-applied when applyIfAvailable=true', async () => {
  const storage = createMemoryStorage();
  const current: AppBuildInfo = {
    version: '1.2.0',
    buildTime: '2026-12-01T00:00:00.000Z',
  };
  const remote: AppBuildInfo = {
    version: '1.3.0',
    buildTime: '2026-12-01T09:00:00.000Z',
  };

  const result = await checkForAppUpdate({
    applyIfAvailable: true,
    currentBuild: current,
    storage,
    standalone: false,
    fetchImpl: async () =>
      new Response(JSON.stringify(remote), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  });

  assert.equal(result.status, 'update-applied');
  assert.equal(result.latest?.version, '1.3.0');
  assert.equal(result.latest?.buildTime, '2026-12-01T09:00:00.000Z');
});

test('checkForAppUpdate handles network failure gracefully as offline', async () => {
  const storage = createMemoryStorage();
  const current: AppBuildInfo = {
    version: '1.2.0',
    buildTime: '2026-12-01T00:00:00.000Z',
  };

  const result = await checkForAppUpdate({
    applyIfAvailable: true,
    currentBuild: current,
    storage,
    standalone: false,
    fetchImpl: async () => {
      throw new Error('Network unavailable');
    },
  });

  assert.equal(result.status, 'offline');
  assert.equal(result.current.version, '1.2.0');
});

test('formatAppDateTime formats valid ISO timestamps and ignores invalid ones', () => {
  const formatted = formatAppDateTime('2026-12-01T08:05:09.000Z');
  assert.match(formatted, /^\d{2}\/\d{2}\/\d{4} · \d{2}:\d{2}:\d{2}$/);
  assert.equal(formatAppDateTime('invalid-date'), '');
  assert.equal(formatAppDateTime(null), '');
});
