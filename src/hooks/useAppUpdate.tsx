import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import {
  APP_BOOT_APPLIED_KEY,
  APP_SESSION_ACTIVE_KEY,
  activateWaitingWorker,
  checkForAppUpdate,
  clearAllAppCachesAndWorkers,
  clearCachedShellEntry,
  clearPendingRestartUpdate,
  consumeJustUpdatedNotice,
  getCurrentAppBuildInfo,
  getUpdateTargetSignature,
  isChunkOrModuleLoadError,
  isEmbeddedInAppBrowser,
  performHardAppReload,
  readAutoUpdateEnabled,
  readPendingRestartUpdate,
  readStoredUpdateCheck,
  saveAutoUpdateEnabled,
  saveJustUpdatedNotice,
  savePendingRestartUpdate,
  stripCacheBustParamFromCurrentUrl,
  type AppBuildInfo,
  type AppUpdateCheckResult,
  type JustUpdatedNotice,
  type StoredUpdateCheckRecord,
} from '../services/app/appUpdateService.ts';
import {
  emitSaveContinuitySnapshot,
  emitSystemRefreshPause,
  emitSystemRefreshResume,
  markSkipWelcomeOnRestore,
} from '../services/app/activityContinuityService.ts';
import { isStandaloneHtml } from '../utils/standaloneAssets.ts';

export type RestartRequiredReason = 'update' | 'error-recovery';

interface AppUpdateContextValue {
  autoUpdateEnabled: boolean;
  setAutoUpdateEnabled: (enabled: boolean) => void;
  toggleAutoUpdate: () => void;
  currentBuild: AppBuildInfo;
  updateResult: AppUpdateCheckResult | null;
  lastCheckRecord: StoredUpdateCheckRecord | null;
  justUpdated: JustUpdatedNotice | null;
  updateChecking: boolean;
  hasUpdateAvailable: boolean;
  restartPromptOpen: boolean;
  restartRequiredReason: RestartRequiredReason;
  isApplyingRestart: boolean;
  pendingVersion: string | null;
  refreshAndApplyUpdate: () => Promise<AppUpdateCheckResult | null>;
  confirmRestartUpdate: () => Promise<void>;
  dismissRestartPrompt: () => void;
  reportFatalUpdateError: () => void;
}

const AppUpdateContext = createContext<AppUpdateContextValue>({
  autoUpdateEnabled: true,
  setAutoUpdateEnabled: () => {},
  toggleAutoUpdate: () => {},
  currentBuild: getCurrentAppBuildInfo(),
  updateResult: null,
  lastCheckRecord: null,
  justUpdated: null,
  updateChecking: false,
  hasUpdateAvailable: false,
  restartPromptOpen: false,
  restartRequiredReason: 'update',
  isApplyingRestart: false,
  pendingVersion: null,
  refreshAndApplyUpdate: async () => null,
  confirmRestartUpdate: async () => {},
  dismissRestartPrompt: () => {},
  reportFatalUpdateError: () => {},
});

const BACKGROUND_POLL_INTERVAL_MS = 25_000;
const BACKGROUND_CHECK_COOLDOWN_MS = 5_000;
export const SW_NEED_REFRESH_EVENT = 'antam:sw-need-refresh';

function safeSessionGet(key: string): string | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore sessionStorage errors
  }
}

export const AppUpdateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [autoUpdateEnabled, setAutoUpdateState] = useState<boolean>(() =>
    readAutoUpdateEnabled()
  );
  const [currentBuild, setCurrentBuild] = useState<AppBuildInfo>(() =>
    getCurrentAppBuildInfo()
  );
  const [justUpdated, setJustUpdated] = useState<JustUpdatedNotice | null>(() => {
    const notice = consumeJustUpdatedNotice();
    if (notice) {
      markSkipWelcomeOnRestore();
    }
    return notice;
  });
  const [lastCheckRecord, setLastCheckRecord] = useState<StoredUpdateCheckRecord | null>(() =>
    readStoredUpdateCheck()
  );
  const [updateResult, setUpdateResult] = useState<AppUpdateCheckResult | null>(null);
  const [swUpdatePending, setSwUpdatePending] = useState(false);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [restartPromptOpen, setRestartPromptOpen] = useState(false);
  const [restartRequiredReason, setRestartRequiredReason] =
    useState<RestartRequiredReason>('update');
  const [isApplyingRestart, setIsApplyingRestart] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<AppBuildInfo | null>(null);

  const autoUpdateRef = useRef(autoUpdateEnabled);
  autoUpdateRef.current = autoUpdateEnabled;
  const currentBuildRef = useRef(currentBuild);
  currentBuildRef.current = currentBuild;
  const lastBgCheckAtRef = useRef(0);
  const inFlightRef = useRef(false);
  const swUpdateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const dismissedSignatureRef = useRef<string | null>(null);
  const pendingTargetRef = useRef<AppBuildInfo | null>(null);
  pendingTargetRef.current = pendingTarget;

  const notifyPendingRestart = useCallback(
    (target: AppBuildInfo | null | undefined, reason: RestartRequiredReason = 'update') => {
      const resolvedTarget = target ?? pendingTargetRef.current ?? currentBuildRef.current;
      setPendingTarget(resolvedTarget);
      pendingTargetRef.current = resolvedTarget;
      savePendingRestartUpdate(resolvedTarget);
      setSwUpdatePending(true);
      setUpdateResult((prev) =>
        prev?.status === 'update-available'
          ? { ...prev, latest: resolvedTarget }
          : {
              status: 'update-available',
              current: currentBuildRef.current,
              latest: resolvedTarget,
              checkedAt: new Date().toISOString(),
            }
      );

      if (reason === 'error-recovery') {
        setRestartRequiredReason('error-recovery');
        setRestartPromptOpen(true);
        return;
      }

      const sig = getUpdateTargetSignature(resolvedTarget);
      if (!dismissedSignatureRef.current || dismissedSignatureRef.current !== sig) {
        setRestartRequiredReason((prev) => (prev === 'error-recovery' ? prev : 'update'));
        setRestartPromptOpen(true);
      }
    },
    []
  );

  const applyBuildInSystem = useCallback(
    async (
      fallbackTarget: AppBuildInfo,
      preAppliedResult?: AppUpdateCheckResult
    ): Promise<AppUpdateCheckResult | null> => {
      emitSaveContinuitySnapshot();
      emitSystemRefreshPause();
      let appliedRes: AppUpdateCheckResult | null = preAppliedResult ?? null;
      try {
        if (!appliedRes || appliedRes.status !== 'update-applied') {
          appliedRes = await checkForAppUpdate({
            applyIfAvailable: true,
            currentBuild: currentBuildRef.current,
          });
        }
        if (swUpdateFnRef.current) {
          await swUpdateFnRef.current(false).catch(() => {});
        }
        if (isEmbeddedInAppBrowser()) {
          await clearAllAppCachesAndWorkers({ unregisterWorkers: false }).catch(() => {});
        }

        const resolvedLatest = appliedRes?.latest ?? fallbackTarget;
        const appliedAt = appliedRes?.checkedAt ?? new Date().toISOString();
        const notice: JustUpdatedNotice = {
          version: resolvedLatest.version,
          buildTime: resolvedLatest.buildTime,
          updatedAt: appliedAt,
        };

        clearPendingRestartUpdate();
        saveJustUpdatedNotice(notice);
        // Consume immediately into in-memory state so UI updates without reloading
        consumeJustUpdatedNotice();
        setJustUpdated(notice);
        setCurrentBuild(resolvedLatest);
        currentBuildRef.current = resolvedLatest;
        setPendingTarget(null);
        pendingTargetRef.current = null;
        setSwUpdatePending(false);
        setLastCheckRecord(readStoredUpdateCheck());
        setUpdateResult({
          status: 'up-to-date',
          current: resolvedLatest,
          latest: resolvedLatest,
          checkedAt: appliedAt,
        });
        setRestartPromptOpen(false);
        return appliedRes;
      } finally {
        window.setTimeout(() => {
          emitSystemRefreshResume();
        }, 220);
      }
    },
    []
  );

  const runCheck = useCallback(
    async (forceManualApply: boolean) => {
      if (inFlightRef.current) return null;
      inFlightRef.current = true;
      if (forceManualApply) {
        setUpdateChecking(true);
        setJustUpdated(null);
      }

      try {
        const checkRes = await checkForAppUpdate({
          applyIfAvailable: false,
          currentBuild: currentBuildRef.current,
        });
        setUpdateResult(checkRes);
        setLastCheckRecord(readStoredUpdateCheck());

        if (checkRes.status === 'update-available') {
          const target = checkRes.latest ?? checkRes.current;

          if (forceManualApply) {
            const appliedRes = await checkForAppUpdate({
              applyIfAvailable: true,
              currentBuild: currentBuildRef.current,
            });
            if (appliedRes.status === 'update-applied') {
              await applyBuildInSystem(target, appliedRes);
              return appliedRes;
            }
            setUpdateResult(appliedRes);
            setLastCheckRecord(readStoredUpdateCheck());
            return appliedRes;
          }

          notifyPendingRestart(target, 'update');
          return checkRes;
        }

        if (checkRes.status === 'up-to-date') {
          setSwUpdatePending(false);
          clearPendingRestartUpdate();
        }

        return checkRes;
      } finally {
        inFlightRef.current = false;
        if (forceManualApply) {
          setUpdateChecking(false);
        }
      }
    },
    [applyBuildInSystem, notifyPendingRestart]
  );

  const confirmRestartUpdate = useCallback(async () => {
    if (isApplyingRestart) return;
    setIsApplyingRestart(true);

    const target = pendingTargetRef.current ?? updateResult?.latest ?? currentBuildRef.current;

    if (restartRequiredReason === 'error-recovery') {
      clearPendingRestartUpdate();
      saveJustUpdatedNotice({
        version: target.version,
        buildTime: target.buildTime,
        updatedAt: new Date().toISOString(),
      });
      emitSaveContinuitySnapshot();

      const fallbackReloadTimer = window.setTimeout(() => {
        void performHardAppReload({ unregisterWorkers: isEmbeddedInAppBrowser() });
      }, 1500);

      try {
        await checkForAppUpdate({
          applyIfAvailable: true,
          currentBuild: currentBuildRef.current,
        });
        if (swUpdateFnRef.current) {
          await swUpdateFnRef.current(false);
        }
      } catch {
        // Fallback reload below will still apply cleanly
      } finally {
        window.clearTimeout(fallbackReloadTimer);
        await performHardAppReload({ unregisterWorkers: isEmbeddedInAppBrowser() });
      }
      return;
    }

    try {
      await applyBuildInSystem(target);
    } catch {
      setRestartPromptOpen(false);
    } finally {
      setIsApplyingRestart(false);
    }
  }, [applyBuildInSystem, isApplyingRestart, restartRequiredReason, updateResult]);

  const dismissRestartPrompt = useCallback(() => {
    if (restartRequiredReason === 'error-recovery') return;
    const sig = getUpdateTargetSignature(pendingTargetRef.current ?? currentBuildRef.current);
    dismissedSignatureRef.current = sig;
    setRestartPromptOpen(false);
  }, [restartRequiredReason]);

  const reportFatalUpdateError = useCallback(() => {
    notifyPendingRestart(pendingTargetRef.current, 'error-recovery');
  }, [notifyPendingRestart]);

  useEffect(() => {
    let cancelled = false;
    const wasSessionActive = safeSessionGet(APP_SESSION_ACTIVE_KEY) === '1';
    safeSessionSet(APP_SESSION_ACTIVE_KEY, '1');
    const alreadyBootApplied = safeSessionGet(APP_BOOT_APPLIED_KEY) === '1';
    const storedPending = readPendingRestartUpdate();

    stripCacheBustParamFromCurrentUrl();
    const embeddedInApp = isEmbeddedInAppBrowser();

    const applyColdStartPendingUpdateIfAny = async (): Promise<boolean> => {
      if (isStandaloneHtml() || wasSessionActive || alreadyBootApplied) {
        return false;
      }

      if (embeddedInApp) {
        await clearAllAppCachesAndWorkers({ unregisterWorkers: true });
      } else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg?.waiting) {
            safeSessionSet(APP_BOOT_APPLIED_KEY, '1');
            clearPendingRestartUpdate();
            const current = getCurrentAppBuildInfo();
            saveJustUpdatedNotice({
              version: storedPending?.version || current.version,
              buildTime: storedPending?.buildTime || current.buildTime,
              updatedAt: new Date().toISOString(),
            });
            emitSaveContinuitySnapshot();
            await activateWaitingWorker(reg);
            await clearCachedShellEntry();
            await performHardAppReload({ unregisterWorkers: false });
            return true;
          }
        } catch {
          // Continue to manifest check if SW check fails
        }
      }

      if (storedPending) {
        const applied = await checkForAppUpdate({ applyIfAvailable: true });
        if (cancelled) return false;
        if (applied.status === 'update-applied') {
          safeSessionSet(APP_BOOT_APPLIED_KEY, '1');
          clearPendingRestartUpdate();
          emitSaveContinuitySnapshot();
          await performHardAppReload({ unregisterWorkers: embeddedInApp });
          return true;
        }
        if (applied.status === 'up-to-date') {
          clearPendingRestartUpdate();
        }
      }

      return false;
    };

    void applyColdStartPendingUpdateIfAny().then((reloading) => {
      if (cancelled || reloading) return;
      lastBgCheckAtRef.current = Date.now();
      if (autoUpdateRef.current) {
        void runCheck(false);
      }
    });

    if (!isStandaloneHtml() && !embeddedInApp) {
      const updateSW = registerSW({
        onNeedRefresh() {
          window.dispatchEvent(new CustomEvent(SW_NEED_REFRESH_EVENT));
        },
        onNeedReload() {
          // Handled in-place by AppUpdateProvider so active pages and practices stay open without reloading to Welcome
        },
        onOfflineReady() {
          // Silent offline readiness
        },
      });
      swUpdateFnRef.current = updateSW;
    }

    const triggerCooldownCheck = () => {
      if (!autoUpdateRef.current) return;
      const now = Date.now();
      if (now - lastBgCheckAtRef.current < BACKGROUND_CHECK_COOLDOWN_MS) return;
      lastBgCheckAtRef.current = now;
      void runCheck(false);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerCooldownCheck();
      }
    };

    const handleFocus = () => {
      triggerCooldownCheck();
    };

    const handleOnline = () => {
      if (!autoUpdateRef.current) return;
      lastBgCheckAtRef.current = 0;
      void runCheck(false);
    };

    const handleSwNeedRefresh = () => {
      notifyPendingRestart(pendingTargetRef.current ?? currentBuildRef.current, 'update');
      lastBgCheckAtRef.current = 0;
      void runCheck(false);
    };

    const handlePreloadError = (event: Event) => {
      event.preventDefault();
      notifyPendingRestart(pendingTargetRef.current, 'error-recovery');
    };

    const handleWindowError = (event: ErrorEvent) => {
      if (isChunkOrModuleLoadError(event.error ?? event.message)) {
        event.preventDefault();
        notifyPendingRestart(pendingTargetRef.current, 'error-recovery');
      }
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (isChunkOrModuleLoadError(event.reason)) {
        event.preventDefault();
        notifyPendingRestart(pendingTargetRef.current, 'error-recovery');
      }
    };

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && autoUpdateRef.current) {
        lastBgCheckAtRef.current = Date.now();
        void runCheck(false);
      }
    }, BACKGROUND_POLL_INTERVAL_MS);

    let cleanupSwListener: (() => void) | undefined;
    if (
      !isStandaloneHtml() &&
      !embeddedInApp &&
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator
    ) {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (!reg || cancelled) return;
          if (reg.waiting && wasSessionActive) {
            handleSwNeedRefresh();
          }
          const onUpdateFound = () => {
            const worker = reg.installing;
            if (!worker) return;
            const onState = () => {
              if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                handleSwNeedRefresh();
              }
            };
            worker.addEventListener('statechange', onState);
          };
          reg.addEventListener('updatefound', onUpdateFound);
          cleanupSwListener = () => reg.removeEventListener('updatefound', onUpdateFound);
        })
        .catch(() => {
          // Ignore unsupported SW environment
        });
    }

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);
    window.addEventListener(SW_NEED_REFRESH_EVENT, handleSwNeedRefresh);
    window.addEventListener('vite:preloadError', handlePreloadError);
    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      cancelled = true;
      window.clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener(SW_NEED_REFRESH_EVENT, handleSwNeedRefresh);
      window.removeEventListener('vite:preloadError', handlePreloadError);
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      cleanupSwListener?.();
    };
  }, [notifyPendingRestart, runCheck]);

  const setAutoUpdateEnabled = useCallback(
    (enabled: boolean) => {
      setAutoUpdateState(enabled);
      autoUpdateRef.current = enabled;
      saveAutoUpdateEnabled(enabled);
      if (enabled) {
        lastBgCheckAtRef.current = 0;
        void runCheck(false);
      }
    },
    [runCheck]
  );

  const toggleAutoUpdate = useCallback(() => {
    setAutoUpdateEnabled(!autoUpdateRef.current);
  }, [setAutoUpdateEnabled]);

  const refreshAndApplyUpdate = useCallback(() => runCheck(true), [runCheck]);

  const hasUpdateAvailable =
    swUpdatePending || updateResult?.status === 'update-available';

  return (
    <AppUpdateContext.Provider
      value={{
        autoUpdateEnabled,
        setAutoUpdateEnabled,
        toggleAutoUpdate,
        currentBuild,
        updateResult,
        lastCheckRecord,
        justUpdated,
        updateChecking,
        hasUpdateAvailable,
        restartPromptOpen,
        restartRequiredReason,
        isApplyingRestart,
        pendingVersion: pendingTarget?.version ?? updateResult?.latest?.version ?? null,
        refreshAndApplyUpdate,
        confirmRestartUpdate,
        dismissRestartPrompt,
        reportFatalUpdateError,
      }}
    >
      {children}
    </AppUpdateContext.Provider>
  );
};

export function useAppUpdate(): AppUpdateContextValue {
  return useContext(AppUpdateContext);
}
