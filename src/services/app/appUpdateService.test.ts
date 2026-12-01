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

test('calculateVersionSummary computes version from release entries and numeric counts', async () => {
  const {
    calculateVersionSummary,
    compareSemverVersions,
    getAllReleaseChanges,
    getGroupedReleaseHistory,
    RELEASE_CHANGES,
  } = await import('./appReleaseNotes.ts');
  const { resolveNewestBuildVersion } = await import('./appUpdateService.ts');

  assert.equal(calculateVersionSummary(0, '1.2.0', 5).version, '1.2.0');
  assert.equal(calculateVersionSummary(4, '1.2.0', 5).version, '1.2.0');
  assert.equal(calculateVersionSummary(4, '1.2.0', 5).pendingChanges, 4);

  const atFive = calculateVersionSummary(5, '1.2.0', 5);
  assert.equal(atFive.version, '1.2.1');
  assert.equal(atFive.pendingChanges, 0);
  assert.equal(atFive.nextVersion, '1.2.2');

  const atSeven = calculateVersionSummary(7, '1.2.0', 5);
  assert.equal(atSeven.version, '1.2.1');
  assert.equal(atSeven.pendingChanges, 2);
  assert.equal(atSeven.remainingForNextBump, 3);

  const atTen = calculateVersionSummary(10, '1.2.0', 5);
  assert.equal(atTen.version, '1.2.2');

  const allChanges = getAllReleaseChanges();
  const currentSummary = calculateVersionSummary(allChanges);
  assert.ok(RELEASE_CHANGES.length >= 15);
  assert.ok(compareSemverVersions(currentSummary.version, '1.2.4') >= 0);

  const withAutoBump = calculateVersionSummary([
    ...allChanges,
    {
      id: 'auto-test-bump',
      area: 'Hệ thống',
      summary: 'Thử nghiệm tự động tăng phiên bản.',
      date: '01/12/2026',
      version: currentSummary.nextVersion,
    },
  ]);
  assert.equal(withAutoBump.version, currentSummary.nextVersion);

  const groups = getGroupedReleaseHistory(allChanges);
  assert.ok(groups.some((g) => g.version === '1.2.1' && g.status === 'released' && g.changes.length === 5));
  assert.ok(groups.some((g) => g.version === '1.2.2' && g.status === 'released' && g.changes.length === 5));
  assert.ok(groups.some((g) => g.version === '1.2.4' && g.status === 'released'));
  assert.equal(groups[0]?.version, currentSummary.version);

  assert.equal(resolveNewestBuildVersion('1.2.0', '1.2.1', '1.2.0'), '1.2.1');
});

test('readAutoUpdateEnabled defaults to true and persists toggle values', async () => {
  const { readAutoUpdateEnabled, saveAutoUpdateEnabled } = await import('./appUpdateService.ts');
  const storage = createMemoryStorage();

  assert.equal(readAutoUpdateEnabled(storage), true);
  saveAutoUpdateEnabled(false, storage);
  assert.equal(readAutoUpdateEnabled(storage), false);
  saveAutoUpdateEnabled(true, storage);
  assert.equal(readAutoUpdateEnabled(storage), true);
});

test('canAttemptAutoReload allows retries after cooldown and caps max attempts', async () => {
  const { canAttemptAutoReload, markAutoReloadAttempt } = await import('./appUpdateService.ts');
  const originalWindow = (globalThis as { window?: unknown }).window;
  const session = createMemoryStorage();
  (globalThis as { window?: unknown }).window = { sessionStorage: session };

  try {
    const target = { version: '1.2.2', buildTime: '2026-12-01T10:00:00.000Z' };
    assert.equal(canAttemptAutoReload(target, 1_000), true);
    markAutoReloadAttempt(target, 1_000);
    assert.equal(canAttemptAutoReload(target, 5_000), false);
    assert.equal(canAttemptAutoReload(target, 20_000), true);
    markAutoReloadAttempt(target, 20_000);
    markAutoReloadAttempt(target, 40_000);
    assert.equal(canAttemptAutoReload(target, 100_000), false);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('pending restart update storage persists until explicitly cleared or applied', async () => {
  const {
    clearPendingRestartUpdate,
    readPendingRestartUpdate,
    savePendingRestartUpdate,
  } = await import('./appUpdateService.ts');
  const storage = createMemoryStorage();

  assert.equal(readPendingRestartUpdate(storage), null);

  savePendingRestartUpdate(
    { version: '1.2.3', buildTime: '2026-12-01T11:00:00.000Z' },
    storage,
    new Date('2026-12-01T11:01:00.000Z')
  );
  const pending = readPendingRestartUpdate(storage);
  assert.ok(pending);
  assert.equal(pending.version, '1.2.3');
  assert.equal(pending.buildTime, '2026-12-01T11:00:00.000Z');

  clearPendingRestartUpdate(storage);
  assert.equal(readPendingRestartUpdate(storage), null);
});

test('isChunkOrModuleLoadError recognizes stale bundle and CSS preload errors', async () => {
  const { isChunkOrModuleLoadError } = await import('./appUpdateService.ts');

  assert.equal(
    isChunkOrModuleLoadError(new Error('Failed to fetch dynamically imported module: /assets/foo.js')),
    true
  );
  assert.equal(
    isChunkOrModuleLoadError({ name: 'ChunkLoadError', message: 'Loading chunk 12 failed' }),
    true
  );
  assert.equal(isChunkOrModuleLoadError('Unable to preload CSS for /assets/style.css'), true);
  assert.equal(isChunkOrModuleLoadError(new Error('Regular validation error')), false);
  assert.equal(isChunkOrModuleLoadError(null), false);
});
