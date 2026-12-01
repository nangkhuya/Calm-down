import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  canAttemptAutoReload,
  checkForAppUpdate,
  consumeJustUpdatedNotice,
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

const BACKGROUND_CHECK_COOLDOWN_MS = 30_000;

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

      if (checkRes.status === 'update-available') {
        const shouldAutoApply =
          forceManualApply ||
          (autoUpdateRef.current && canAttemptAutoReload(checkRes.latest ?? checkRes.current));

        if (shouldAutoApply) {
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

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastBgCheckAtRef.current < BACKGROUND_CHECK_COOLDOWN_MS) return;
      lastBgCheckAtRef.current = now;
      void runCheck(false);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [runCheck]);

  const setAutoUpdateEnabled = useCallback(
    (enabled: boolean) => {
      setAutoUpdateState(enabled);
      autoUpdateRef.current = enabled;
      saveAutoUpdateEnabled(enabled);
      if (enabled) {
        void runCheck(false);
      }
    },
    [runCheck]
  );

  const toggleAutoUpdate = useCallback(() => {
    setAutoUpdateEnabled(!autoUpdateRef.current);
  }, [setAutoUpdateEnabled]);

  const refreshAndApplyUpdate = useCallback(() => runCheck(true), [runCheck]);

  const hasUpdateAvailable = updateResult?.status === 'update-available';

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
