import { isStandaloneHtml } from '../../utils/standaloneAssets.ts';
import {
  calculateVersionSummary,
  compareSemverVersions,
  getAllReleaseChanges,
  getLatestReleaseTimestamp,
  type AppVersionCalculation,
} from './appReleaseNotes.ts';

export interface AppBuildInfo {
  version: string;
  buildTime: string;
  totalChanges?: number;
  pendingChanges?: number;
  changesPerBump?: number;
  nextVersion?: string;
}

export interface StoredUpdateCheckRecord {
  checkedAt: string;
  version: string;
  buildTime: string;
}

export interface JustUpdatedNotice {
  version: string;
  buildTime: string;
  updatedAt: string;
}

export type AppUpdateCheckStatus =
  | 'up-to-date'
  | 'update-available'
  | 'update-applied'
  | 'offline'
  | 'standalone';

export interface AppUpdateCheckResult {
  status: AppUpdateCheckStatus;
  current: AppBuildInfo;
  latest?: AppBuildInfo;
  checkedAt: string;
}

export const APP_UPDATE_CHECK_STORAGE_KEY = 'antam:app-update-check:v1';
export const APP_JUST_UPDATED_SESSION_KEY = 'antam:app-just-updated:v1';
export const APP_AUTO_UPDATE_STORAGE_KEY = 'antam:app-auto-update:v1';
export const APP_AUTO_RELOAD_ATTEMPT_KEY = 'antam:auto-update-reloaded-target:v1';
export const APP_PENDING_RESTART_KEY = 'antam:pending-restart-update:v1';
export const APP_SESSION_ACTIVE_KEY = 'antam:session-active:v1';
export const APP_BOOT_APPLIED_KEY = 'antam:boot-applied-once:v1';

export interface PendingRestartUpdate {
  version: string;
  buildTime: string;
  detectedAt: string;
}

const FALLBACK_BUILD_TIME = '2026-12-01T00:00:00.000Z';

export function readAutoUpdateEnabled(storage?: Storage): boolean {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return true;
  try {
    const raw = store.getItem(APP_AUTO_UPDATE_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== 'false' && raw !== '0';
  } catch {
    return true;
  }
}

export function saveAutoUpdateEnabled(enabled: boolean, storage?: Storage): void {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;
  try {
    store.setItem(APP_AUTO_UPDATE_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getUpdateTargetSignature(target: Partial<AppBuildInfo> | null | undefined): string {
  if (!target) return '';
  const version = typeof target.version === 'string' ? target.version.trim() : '';
  const buildTime = typeof target.buildTime === 'string' ? target.buildTime.trim() : '';
  return `${version}::${buildTime}`;
}

export function readPendingRestartUpdate(storage?: Storage): PendingRestartUpdate | null {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return null;
  try {
    const raw = store.getItem(APP_PENDING_RESTART_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingRestartUpdate>;
    if (typeof parsed.version !== 'string' || !parsed.version.trim()) {
      return null;
    }
    return {
      version: parsed.version.trim(),
      buildTime: typeof parsed.buildTime === 'string' ? parsed.buildTime.trim() : '',
      detectedAt:
        typeof parsed.detectedAt === 'string' ? parsed.detectedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function savePendingRestartUpdate(
  target: Partial<AppBuildInfo> | null | undefined,
  storage?: Storage,
  now = new Date()
): void {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;
  const version = typeof target?.version === 'string' ? target.version.trim() : '';
  if (!version) return;
  try {
    const record: PendingRestartUpdate = {
      version,
      buildTime: typeof target?.buildTime === 'string' ? target.buildTime.trim() : '',
      detectedAt: now.toISOString(),
    };
    store.setItem(APP_PENDING_RESTART_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearPendingRestartUpdate(storage?: Storage): void {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;
  try {
    store.removeItem(APP_PENDING_RESTART_KEY);
  } catch {
    // Ignore storage errors
  }
}

const CHUNK_LOAD_ERROR_PATTERNS = [
  'chunkloaderror',
  'loading chunk',
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
  'failed to load module script',
  'unable to preload css',
  'loading css chunk',
];

export function isChunkOrModuleLoadError(err: unknown): boolean {
  if (!err) return false;
  const name =
    typeof err === 'object' && 'name' in err && typeof (err as { name?: unknown }).name === 'string'
      ? (err as { name: string }).name
      : '';
  const message =
    typeof err === 'string'
      ? err
      : typeof err === 'object' &&
          'message' in err &&
          typeof (err as { message?: unknown }).message === 'string'
        ? (err as { message: string }).message
        : '';
  const combined = `${name} ${message}`.toLowerCase();
  if (!combined.trim()) return false;
  return CHUNK_LOAD_ERROR_PATTERNS.some((pattern) => combined.includes(pattern));
}

const AUTO_RELOAD_COOLDOWN_MS = 15_000;
const AUTO_RELOAD_MAX_ATTEMPTS = 3;

interface AutoReloadRecord {
  sig: string;
  timestamp: number;
  attempts: number;
}

export function canAttemptAutoReload(
  target: Partial<AppBuildInfo> | null | undefined,
  nowMs = Date.now()
): boolean {
  if (typeof window === 'undefined' || !window.sessionStorage) return false;
  const sig = getUpdateTargetSignature(target);
  if (!sig) return false;
  try {
    const raw = window.sessionStorage.getItem(APP_AUTO_RELOAD_ATTEMPT_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as Partial<AutoReloadRecord>;
    if (parsed.sig !== sig) return true;
    const attempts = typeof parsed.attempts === 'number' ? parsed.attempts : 1;
    const lastTs = typeof parsed.timestamp === 'number' ? parsed.timestamp : 0;
    if (attempts >= AUTO_RELOAD_MAX_ATTEMPTS) return false;
    return nowMs - lastTs >= AUTO_RELOAD_COOLDOWN_MS;
  } catch {
    return true;
  }
}

export function markAutoReloadAttempt(
  target: Partial<AppBuildInfo> | null | undefined,
  nowMs = Date.now()
): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  const sig = getUpdateTargetSignature(target);
  if (!sig) return;
  try {
    let attempts = 1;
    const raw = window.sessionStorage.getItem(APP_AUTO_RELOAD_ATTEMPT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AutoReloadRecord>;
      if (parsed.sig === sig && typeof parsed.attempts === 'number') {
        attempts = parsed.attempts + 1;
      }
    }
    const nextRecord: AutoReloadRecord = { sig, timestamp: nowMs, attempts };
    window.sessionStorage.setItem(APP_AUTO_RELOAD_ATTEMPT_KEY, JSON.stringify(nextRecord));
  } catch {
    // Ignore sessionStorage errors
  }
}

export function getComputedAppVersionSummary(): AppVersionCalculation {
  return calculateVersionSummary(getAllReleaseChanges());
}

export function getCurrentAppBuildInfo(): AppBuildInfo {
  const computedSummary = getComputedAppVersionSummary();
  const definedVersion =
    typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__.trim()
      ? __APP_VERSION__.trim()
      : '';
  const version =
    definedVersion && compareSemverVersions(definedVersion, computedSummary.version) >= 0
      ? definedVersion
      : computedSummary.version;
  const buildTime =
    typeof __APP_BUILD_TIME__ !== 'undefined' && __APP_BUILD_TIME__.trim()
      ? __APP_BUILD_TIME__.trim()
      : getLatestReleaseTimestamp() || FALLBACK_BUILD_TIME;
  return {
    version,
    buildTime,
    totalChanges: computedSummary.totalChanges,
    pendingChanges: computedSummary.pendingChanges,
    changesPerBump: computedSummary.changesPerBump,
    nextVersion: computedSummary.nextVersion,
  };
}

export function resolveNewestBuildVersion(
  currentVersion: string,
  ...candidates: Array<string | undefined | null>
): string {
  let best = currentVersion;
  for (const candidate of candidates) {
    if (!candidate || !candidate.trim()) continue;
    const normalized = candidate.trim().replace(/^v/i, '');
    if (compareSemverVersions(normalized, best) > 0) {
      best = normalized;
    }
  }
  return best;
}

export function formatAppDateTime(isoString?: string | null): string {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  const day = String(dt.getDate()).padStart(2, '0');
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const year = dt.getFullYear();
  const hours = String(dt.getHours()).padStart(2, '0');
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  const seconds = String(dt.getSeconds()).padStart(2, '0');
  return `${day}/${month}/${year} · ${hours}:${minutes}:${seconds}`;
}

export function isRemoteBuildNewerOrDifferent(
  current: AppBuildInfo,
  remote: Partial<AppBuildInfo> | null | undefined
): boolean {
  if (!remote) return false;
  const remoteVersion = typeof remote.version === 'string' ? remote.version.trim() : '';
  const remoteBuildTime = typeof remote.buildTime === 'string' ? remote.buildTime.trim() : '';
  if (remoteVersion && remoteVersion !== current.version) {
    return true;
  }
  if (remoteBuildTime && remoteBuildTime !== current.buildTime) {
    return true;
  }
  return false;
}

export function readStoredUpdateCheck(storage?: Storage): StoredUpdateCheckRecord | null {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return null;
  try {
    const raw = store.getItem(APP_UPDATE_CHECK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredUpdateCheckRecord>;
    if (
      typeof parsed.checkedAt !== 'string' ||
      Number.isNaN(Date.parse(parsed.checkedAt)) ||
      typeof parsed.version !== 'string'
    ) {
      return null;
    }
    return {
      checkedAt: parsed.checkedAt,
      version: parsed.version,
      buildTime: typeof parsed.buildTime === 'string' ? parsed.buildTime : '',
    };
  } catch {
    return null;
  }
}

export function saveStoredUpdateCheck(
  record: StoredUpdateCheckRecord,
  storage?: Storage
): void {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;
  try {
    store.setItem(APP_UPDATE_CHECK_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveJustUpdatedNotice(notice: JustUpdatedNotice): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(APP_JUST_UPDATED_SESSION_KEY, JSON.stringify(notice));
  } catch {
    // Ignore sessionStorage errors
  }
}

export function consumeJustUpdatedNotice(): JustUpdatedNotice | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(APP_JUST_UPDATED_SESSION_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(APP_JUST_UPDATED_SESSION_KEY);
    const parsed = JSON.parse(raw) as Partial<JustUpdatedNotice>;
    if (typeof parsed.version !== 'string' || typeof parsed.updatedAt !== 'string') {
      return null;
    }
    return {
      version: parsed.version,
      buildTime: typeof parsed.buildTime === 'string' ? parsed.buildTime : '',
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

async function waitForInstallingWorker(
  registration: ServiceWorkerRegistration,
  timeoutMs = 2000
): Promise<boolean> {
  if (registration.waiting) return true;
  const installing = registration.installing;
  if (!installing) return false;

  return new Promise<boolean>((resolve) => {
    const timer = window.setTimeout(() => {
      installing.removeEventListener('statechange', onStateChange);
      resolve(Boolean(registration.waiting));
    }, timeoutMs);

    const onStateChange = () => {
      if (installing.state === 'installed' || installing.state === 'activated') {
        window.clearTimeout(timer);
        installing.removeEventListener('statechange', onStateChange);
        resolve(true);
      } else if (installing.state === 'redundant') {
        window.clearTimeout(timer);
        installing.removeEventListener('statechange', onStateChange);
        resolve(false);
      }
    };

    installing.addEventListener('statechange', onStateChange);
  });
}

export async function activateWaitingWorker(
  registration: ServiceWorkerRegistration
): Promise<void> {
  const waiting = registration.waiting;
  if (!waiting) return;

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange);
      resolve();
    };
    const onControllerChange = () => finish();
    navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange);
    window.setTimeout(finish, 1200);
    waiting.postMessage({ type: 'SKIP_WAITING' });
  });
}

export const CACHE_BUST_QUERY_PARAM = '_antam_v';

export function isEmbeddedInAppBrowser(userAgent?: string): boolean {
  const ua =
    typeof userAgent === 'string'
      ? userAgent
      : typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
        ? navigator.userAgent
        : '';
  if (!ua) return false;

  if (
    /\b(zalo|zalotheme|zalowebview|fban|fbav|fb_iab|messenger|instagram|micromessenger|bytedancewebview|musical_ly)\b/i.test(
      ua
    ) ||
    /\bline\//i.test(ua) ||
    /;\s*wv\)/i.test(ua)
  ) {
    return true;
  }

  // Detect iOS third-party WKWebView (embedded in-app browser) vs real Safari / iOS browsers / standalone PWA
  const isIos = /iphone|ipad|ipod/i.test(ua);
  if (isIos) {
    const isStandalonePwa =
      typeof window !== 'undefined' &&
      ((window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(display-mode: standalone)').matches));
    const hasKnownIosBrowserToken =
      /safari/i.test(ua) || /crios|fxios|edgios|opios|coc_coc_browser|duckduckgo/i.test(ua);
    if (!isStandalonePwa && !hasKnownIosBrowserToken) {
      return true;
    }
  }

  return false;
}

export function buildCacheBustedReloadUrl(
  currentHref: string,
  timestampMs = Date.now(),
  resetToRoot = false
): string {
  try {
    const url = new URL(currentHref);
    if (resetToRoot || url.pathname === '/index.html') {
      url.pathname = '/';
    }
    url.searchParams.set(CACHE_BUST_QUERY_PARAM, String(timestampMs));
    return url.toString();
  } catch {
    return `/?${CACHE_BUST_QUERY_PARAM}=${timestampMs}`;
  }
}

export function stripCacheBustParamFromCurrentUrl(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(CACHE_BUST_QUERY_PARAM)) return;
    url.searchParams.delete(CACHE_BUST_QUERY_PARAM);
    const cleaned = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, '', cleaned || '/');
  } catch {
    // Ignore history API errors
  }
}

export async function clearCachedShellEntry(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const names = await window.caches.keys();
    await Promise.all(
      names.map(async (cacheName) => {
        const cache = await window.caches.open(cacheName);
        const requests = await cache.keys();
        await Promise.all(
          requests.map(async (req) => {
            const url = new URL(req.url);
            if (url.pathname === '/' || url.pathname === '/index.html') {
              await cache.delete(req);
            }
          })
        );
      })
    );
  } catch {
    // Ignore cache API errors
  }
}

export async function clearAllAppCachesAndWorkers(options?: {
  unregisterWorkers?: boolean;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  const tasks: Array<Promise<unknown>> = [];

  if ('caches' in window && window.caches?.keys) {
    tasks.push(
      window.caches
        .keys()
        .then((names) => Promise.all(names.map((name) => window.caches.delete(name))))
        .catch(() => undefined)
    );
  }

  if (
    options?.unregisterWorkers &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    navigator.serviceWorker?.getRegistrations
  ) {
    tasks.push(
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((reg) => reg.unregister())))
        .catch(() => undefined)
    );
  }

  await Promise.allSettled(tasks);
}

export async function performHardAppReload(options?: {
  resetToRoot?: boolean;
  unregisterWorkers?: boolean;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  const shouldUnregister = options?.unregisterWorkers ?? isEmbeddedInAppBrowser();
  const targetUrl = buildCacheBustedReloadUrl(
    window.location.href,
    Date.now(),
    options?.resetToRoot ?? false
  );

  let navigated = false;
  const navigateNow = () => {
    if (navigated) return;
    navigated = true;
    try {
      window.location.replace(targetUrl);
    } catch {
      window.location.reload();
    }
  };

  const fallbackTimer = window.setTimeout(navigateNow, 1200);
  try {
    if (shouldUnregister || options?.resetToRoot) {
      await clearAllAppCachesAndWorkers({ unregisterWorkers: shouldUnregister });
    } else {
      await clearCachedShellEntry();
    }
  } catch {
    // Proceed with navigation in finally
  } finally {
    window.clearTimeout(fallbackTimer);
    navigateNow();
  }
}

export interface CheckAppUpdateOptions {
  applyIfAvailable?: boolean;
  now?: Date;
  currentBuild?: AppBuildInfo;
  fetchImpl?: typeof fetch;
  storage?: Storage;
  standalone?: boolean;
}

export async function checkForAppUpdate(
  options: CheckAppUpdateOptions = {}
): Promise<AppUpdateCheckResult> {
  const now = options.now ?? new Date();
  const checkedAt = now.toISOString();
  const current = options.currentBuild ?? getCurrentAppBuildInfo();
  const standalone = options.standalone ?? isStandaloneHtml();

  if (standalone) {
    saveStoredUpdateCheck(
      { checkedAt, version: current.version, buildTime: current.buildTime },
      options.storage
    );
    return {
      status: 'standalone',
      current,
      checkedAt,
    };
  }

  let registration: ServiceWorkerRegistration | undefined;
  let hasPendingSwUpdate = false;

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.update();
        hasPendingSwUpdate = await waitForInstallingWorker(
          registration,
          options.applyIfAvailable ? 4500 : 2000
        );
      }
    } catch {
      // Service worker might be inactive in dev or unsupported context
    }
  }

  let remoteBuild: AppBuildInfo | undefined;
  let networkFailed = false;

  const fetchFn =
    options.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined);

  if (fetchFn) {
    try {
      const response = await fetchFn(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      });
      if (response.ok) {
        const data = (await response.json()) as Partial<AppBuildInfo>;
        if (typeof data.version === 'string' && typeof data.buildTime === 'string') {
          remoteBuild = {
            version: data.version.trim(),
            buildTime: data.buildTime.trim(),
            ...(typeof data.totalChanges === 'number' ? { totalChanges: data.totalChanges } : {}),
            ...(typeof data.pendingChanges === 'number'
              ? { pendingChanges: data.pendingChanges }
              : {}),
            ...(typeof data.changesPerBump === 'number'
              ? { changesPerBump: data.changesPerBump }
              : {}),
            ...(typeof data.nextVersion === 'string' ? { nextVersion: data.nextVersion } : {}),
          };
        }
      } else {
        networkFailed = true;
      }
    } catch {
      networkFailed = true;
    }
  }

  const hasNewerManifest = isRemoteBuildNewerOrDifferent(current, remoteBuild);

  if (hasPendingSwUpdate || hasNewerManifest) {
    const latest = remoteBuild ?? current;
    if (options.applyIfAvailable) {
      clearPendingRestartUpdate(options.storage);
      saveStoredUpdateCheck(
        { checkedAt, version: latest.version, buildTime: latest.buildTime },
        options.storage
      );
      saveJustUpdatedNotice({
        version: latest.version,
        buildTime: latest.buildTime,
        updatedAt: checkedAt,
      });
      if (registration?.waiting) {
        await activateWaitingWorker(registration);
      }
      if (!options.fetchImpl && remoteBuild) {
        await clearCachedShellEntry();
      }
      if (!options.fetchImpl && fetchFn) {
        try {
          await fetchFn('/', { cache: 'reload' });
        } catch {
          // Ignore HTTP cache reload failure; page reload proceeds cleanly
        }
      }
      return {
        status: 'update-applied',
        current,
        latest,
        checkedAt,
      };
    }

    return {
      status: 'update-available',
      current,
      latest,
      checkedAt,
    };
  }

  const isNavigatorOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;

  if (networkFailed || isNavigatorOffline) {
    return {
      status: 'offline',
      current,
      checkedAt,
    };
  }

  const verifiedLatest = remoteBuild ?? current;
  saveStoredUpdateCheck(
    {
      checkedAt,
      version: verifiedLatest.version,
      buildTime: verifiedLatest.buildTime,
    },
    options.storage
  );

  return {
    status: 'up-to-date',
    current,
    latest: verifiedLatest,
    checkedAt,
  };
}
