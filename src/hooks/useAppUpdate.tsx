import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  canAttemptAutoReload,
  checkForAppUpdate,
  consumeJustUpdatedNotice,
  getCurrentAppBuildInfo,
  markAutoReloadAttempt,
  readAutoUpdateEnabled,
  readStoredUpdateCheck,
  saveAutoUpdateEnabled,
  type AppUpdateCheckResult,
  type JustUpdatedNotice,
  type StoredUpdateCheckRecord,
} from '../services/app/appUpdateService.ts';

interface AppUpdateContextValue {
  autoUpdateEnabled: boolean;
  setAutoUpdateEnabled: (enabled: boolean) => void;
  toggleAutoUpdate: () => void;
  updateResult: AppUpdateCheckResult | null;
  lastCheckRecord: StoredUpdateCheckRecord | null;
  justUpdated: JustUpdatedNotice | null;
  updateChecking: boolean;
  hasUpdateAvailable: boolean;
  refreshAndApplyUpdate: () => Promise<AppUpdateCheckResult | null>;
}

const AppUpdateContext = createContext<AppUpdateContextValue>({
  autoUpdateEnabled: true,
  setAutoUpdateEnabled: () => {},
  toggleAutoUpdate: () => {},
  updateResult: null,
  lastCheckRecord: null,
  justUpdated: null,
  updateChecking: false,
  hasUpdateAvailable: false,
  refreshAndApplyUpdate: async () => null,
});

const BACKGROUND_POLL_INTERVAL_MS = 25_000;
const BACKGROUND_CHECK_COOLDOWN_MS = 5_000;
const SW_NEED_REFRESH_EVENT = 'antam:sw-need-refresh';

export const AppUpdateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [autoUpdateEnabled, setAutoUpdateState] = useState<boolean>(() =>
    readAutoUpdateEnabled()
  );
  const [justUpdated, setJustUpdated] = useState<JustUpdatedNotice | null>(() =>
    consumeJustUpdatedNotice()
  );
  const [lastCheckRecord, setLastCheckRecord] = useState<StoredUpdateCheckRecord | null>(() =>
    readStoredUpdateCheck()
  );
  const [updateResult, setUpdateResult] = useState<AppUpdateCheckResult | null>(null);
  const [swUpdatePending, setSwUpdatePending] = useState(false);
  const [updateChecking, setUpdateChecking] = useState(false);

  const autoUpdateRef = useRef(autoUpdateEnabled);
  autoUpdateRef.current = autoUpdateEnabled;
  const lastBgCheckAtRef = useRef(0);
  const inFlightRef = useRef(false);

  const runCheck = useCallback(async (forceManualApply: boolean) => {
    if (inFlightRef.current) return null;
    inFlightRef.current = true;
    if (forceManualApply) {
      setUpdateChecking(true);
      setJustUpdated(null);
    }

    try {
      const checkRes = await checkForAppUpdate({ applyIfAvailable: false });
      setUpdateResult(checkRes);
      setLastCheckRecord(readStoredUpdateCheck());

      const shouldApply =
        checkRes.status === 'update-available' &&
        (forceManualApply ||
          (autoUpdateRef.current && canAttemptAutoReload(checkRes.latest ?? checkRes.current)));

      if (shouldApply) {
        const appliedRes = await checkForAppUpdate({ applyIfAvailable: true });
        setUpdateResult(appliedRes);
        setLastCheckRecord(readStoredUpdateCheck());
        if (appliedRes.status === 'update-applied') {
          if (!forceManualApply) {
            markAutoReloadAttempt(appliedRes.latest ?? appliedRes.current);
          }
          window.setTimeout(() => {
            window.location.reload();
          }, forceManualApply ? 450 : 250);
        }
        return appliedRes;
      }

      if (checkRes.status === 'up-to-date') {
        setSwUpdatePending(false);
      }

      return checkRes;
    } finally {
      inFlightRef.current = false;
      if (forceManualApply) {
        setUpdateChecking(false);
      }
    }
  }, []);

  useEffect(() => {
    lastBgCheckAtRef.current = Date.now();
    void runCheck(false);

    const triggerCooldownCheck = () => {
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
      lastBgCheckAtRef.current = 0;
      void runCheck(false);
    };

    const handleSwNeedRefresh = () => {
      setSwUpdatePending(true);
      if (autoUpdateRef.current) {
        lastBgCheckAtRef.current = 0;
        void runCheck(false);
      } else {
        setUpdateResult((prev) =>
          prev?.status === 'update-available'
            ? prev
            : {
                status: 'update-available',
                current: getCurrentAppBuildInfo(),
                checkedAt: new Date().toISOString(),
              }
        );
      }
    };

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastBgCheckAtRef.current = Date.now();
        void runCheck(false);
      }
    }, BACKGROUND_POLL_INTERVAL_MS);

    let cleanupSwListener: (() => void) | undefined;
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (!reg) return;
          if (reg.waiting) {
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

    return () => {
      window.clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener(SW_NEED_REFRESH_EVENT, handleSwNeedRefresh);
      cleanupSwListener?.();
    };
  }, [runCheck]);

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
        updateResult,
        lastCheckRecord,
        justUpdated,
        updateChecking,
        hasUpdateAvailable,
        refreshAndApplyUpdate,
      }}
    >
      {children}
    </AppUpdateContext.Provider>
  );
};

export function useAppUpdate(): AppUpdateContextValue {
  return useContext(AppUpdateContext);
}
