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

test('calculateVersionSummary increments patch/minor/major per change conventions with carry-over', async () => {
  const {
    calculateVersionSummary,
    getAllReleaseChanges,
    getGroupedReleaseHistory,
    inferChangeLevel,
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

  // Carry-over scenario: 13 changes (v1.2.2, 2 left to bump) + 4 more = 17 -> v1.2.3 with 2 carried over for v1.2.4
  const beforeBatch = calculateVersionSummary(13, '1.2.0', 5);
  assert.equal(beforeBatch.version, '1.2.2');
  assert.equal(beforeBatch.pendingChanges, 3);
  assert.equal(beforeBatch.remainingForNextBump, 2);

  const afterBatch = calculateVersionSummary(13 + 4, '1.2.0', 5);
  assert.equal(afterBatch.version, '1.2.3');
  assert.equal(afterBatch.pendingChanges, 2);
  assert.equal(afterBatch.remainingForNextBump, 3);
  assert.equal(afterBatch.nextVersion, '1.2.4');

  // SemVer rollover: 10 patch bumps (50 points) promote 1.2.0 -> 1.3.0; 80 patch bumps -> 2.0.0
  assert.equal(calculateVersionSummary(50, '1.2.0', 5, 10, 10).version, '1.3.0');
  assert.equal(calculateVersionSummary(400, '1.2.0', 5, 10, 10).version, '2.0.0');

  // Change convention classification: patch (+1), minor (+2), major (direct major promotion)
  assert.equal(inferChangeLevel({ area: 'Bình yên', summary: 'Cập nhật SanctuaryPage.' }), 'patch');
  assert.equal(inferChangeLevel({ area: 'Bình yên', summary: 'Bổ sung CalligraphyCard.' }), 'minor');
  assert.equal(inferChangeLevel({ area: 'Hệ thống', summary: 'Cập nhật kiến trúc cốt lõi.' }), 'major');

  const weightedSummary = calculateVersionSummary([
    { id: '1', area: 'Bình yên', summary: 'Bổ sung CalligraphyCard.', date: '01/12/2026' },
    { id: '2', area: 'Bình yên', summary: 'Bổ sung SystemIcons.', date: '01/12/2026' },
    { id: '3', area: 'Bình yên', summary: 'Cập nhật SanctuaryPage.', date: '01/12/2026' },
  ]);
  assert.equal(weightedSummary.totalPoints, 5);
  assert.equal(weightedSummary.version, '1.2.1');

  const majorSummary = calculateVersionSummary([
    { id: '1', area: 'Hệ thống', summary: 'Nâng cấp nền tảng lưu trữ', date: '01/12/2026', level: 'major' },
  ]);
  assert.equal(majorSummary.version, '2.0.0');

  const allChanges = getAllReleaseChanges();
  const currentSummary = calculateVersionSummary(allChanges);
  assert.ok(RELEASE_CHANGES.length >= 15);
  assert.ok(currentSummary.version.startsWith('1.3.') || currentSummary.version >= '1.3.0');

  const groups = getGroupedReleaseHistory(allChanges);
  assert.ok(groups.some((g) => g.version === '1.2.1' && g.status === 'released' && g.points === 5));
  assert.ok(groups.some((g) => g.version === '1.3.0' && g.status === 'released' && g.bumpType === 'minor'));
  assert.equal(
    groups[0]?.status === 'accumulating' ? groups[0].version : currentSummary.nextVersion,
    currentSummary.nextVersion
  );

  assert.equal(resolveNewestBuildVersion('1.2.0', '1.3.0', '1.2.14'), '1.3.0');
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

test('isEmbeddedInAppBrowser detects Zalo, Messenger, Facebook, and iOS WKWebView without breaking Safari/Chrome', async () => {
  const { isEmbeddedInAppBrowser } = await import('./appUpdateService.ts');

  // Zalo iOS & Android WebViews
  assert.equal(
    isEmbeddedInAppBrowser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Zalo iOS/240301'
    ),
    true
  );
  assert.equal(
    isEmbeddedInAppBrowser(
      'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0.0.0 Mobile Safari/537.36 ZaloTheme/light'
    ),
    true
  );
  // Facebook / Messenger in-app browsers
  assert.equal(
    isEmbeddedInAppBrowser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21C62 [FBAN/FBIOS;FBAV/449.0.0.48]'
    ),
    true
  );
  // Generic iOS WKWebView lacking Safari token
  assert.equal(
    isEmbeddedInAppBrowser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21C62'
    ),
    true
  );

  // Real mobile & desktop browsers must remain false so PWA/SW features keep working
  assert.equal(
    isEmbeddedInAppBrowser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
    ),
    false
  );
  assert.equal(
    isEmbeddedInAppBrowser(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36'
    ),
    false
  );
  assert.equal(
    isEmbeddedInAppBrowser(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Safari/605.1.15'
    ),
    false
  );
});

test('buildCacheBustedReloadUrl preserves Zalo query params, normalizes /index.html, and supports resetToRoot', async () => {
  const { buildCacheBustedReloadUrl } = await import('./appUpdateService.ts');

  assert.equal(
    buildCacheBustedReloadUrl('https://calm-down-orcin.vercel.app/?zarsrc=30&utm_source=zalo', 1700000),
    'https://calm-down-orcin.vercel.app/?zarsrc=30&utm_source=zalo&_antam_v=1700000'
  );
  assert.equal(
    buildCacheBustedReloadUrl('https://calm-down-orcin.vercel.app/index.html?_antam_v=111', 222),
    'https://calm-down-orcin.vercel.app/?_antam_v=222'
  );
  assert.equal(
    buildCacheBustedReloadUrl('https://calm-down-orcin.vercel.app/sanctuary?tab=koi#top', 333, true),
    'https://calm-down-orcin.vercel.app/?tab=koi&_antam_v=333#top'
  );
});

