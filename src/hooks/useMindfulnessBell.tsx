import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_MINDFULNESS_BELL_SETTINGS,
  type BellIntervalMinutes,
  type MindfulnessBellSettings,
} from '../config/mindfulnessBellConfig.ts';
import { mindfulnessBellAudio } from '../services/bell/mindfulnessBellAudio.ts';
import {
  clampBellVolume,
  computeNextBellAt,
  evaluateBellTick,
  loadMindfulnessBellSettings,
  resetMindfulnessBellSettings,
  saveMindfulnessBellSettings,
} from '../services/bell/mindfulnessBellScheduler.ts';

interface MindfulnessBellContextValue {
  settings: MindfulnessBellSettings;
  nextBellAt: number | null;
  popupOpen: boolean;
  popupAudioLocked: boolean;
  isDeferred: boolean;
  setEnabled: (enabled: boolean) => void;
  setIntervalMinutes: (minutes: BellIntervalMinutes) => void;
  setSoundEnabled: (soundEnabled: boolean) => void;
  setVolume: (volume: number) => void;
  unlockAudio: () => Promise<boolean>;
  triggerTestBell: () => Promise<void>;
  triggerEntryBell: () => Promise<void>;
  closePopup: () => void;
  resetBellSettings: () => void;
  setDeferral: (sourceId: string, active: boolean) => void;
}

const MindfulnessBellContext = createContext<MindfulnessBellContextValue | null>(null);

export const MindfulnessBellProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [settings, setSettings] = useState<MindfulnessBellSettings>(() =>
    loadMindfulnessBellSettings()
  );
  const [nextBellAt, setNextBellAt] = useState<number | null>(() => {
    const initial = loadMindfulnessBellSettings();
    return initial.enabled ? computeNextBellAt(Date.now(), initial.intervalMinutes) : null;
  });
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupAudioLocked, setPopupAudioLocked] = useState(false);
  const [deferralSources, setDeferralSources] = useState<Record<string, boolean>>({});

  const settingsRef = useRef(settings);
  const nextBellAtRef = useRef(nextBellAt);
  const popupOpenRef = useRef(popupOpen);
  const deferralSourcesRef = useRef<Record<string, boolean>>({});
  const isDeferred = useMemo(
    () => Object.values(deferralSources).some(Boolean),
    [deferralSources]
  );
  const isDeferredRef = useRef(isDeferred);

  useEffect(() => {
    settingsRef.current = settings;
    saveMindfulnessBellSettings(settings);
  }, [settings]);

  useEffect(() => {
    nextBellAtRef.current = nextBellAt;
  }, [nextBellAt]);

  useEffect(() => {
    popupOpenRef.current = popupOpen;
  }, [popupOpen]);

  useEffect(() => {
    isDeferredRef.current = isDeferred;
  }, [isDeferred]);

  // One-time app-wide pointerdown/keydown listener to resume AudioContext after page reload
  useEffect(() => {
    if (!settings.enabled || !settings.soundEnabled) return;
    if (mindfulnessBellAudio.isUnlocked()) return;

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.removeEventListener('pointerdown', handleGesture, true);
      window.removeEventListener('keydown', handleGesture, true);
    };

    const handleGesture = () => {
      void mindfulnessBellAudio.unlockAndPreload().then((unlocked) => {
        if (unlocked) {
          setPopupAudioLocked(false);
          cleanup();
        }
      });
    };

    window.addEventListener('pointerdown', handleGesture, true);
    window.addEventListener('keydown', handleGesture, true);

    return cleanup;
  }, [settings.enabled, settings.soundEnabled]);

  // Single 1s interval + visibilitychange checker using absolute timestamps
  useEffect(() => {
    if (!settings.enabled) return;

    const runCheck = () => {
      const currentSettings = settingsRef.current;
      const result = evaluateBellTick({
        enabled: currentSettings.enabled,
        nextBellAt: nextBellAtRef.current,
        nowMs: Date.now(),
        intervalMinutes: currentSettings.intervalMinutes,
        isPopupOpen: popupOpenRef.current,
        isDeferred: isDeferredRef.current,
      });

      if (result.nextBellAt !== nextBellAtRef.current) {
        nextBellAtRef.current = result.nextBellAt;
        setNextBellAt(result.nextBellAt);
      }

      if (result.action === 'trigger') {
        popupOpenRef.current = true;
        setPopupOpen(true);
        void mindfulnessBellAudio
          .playBell(currentSettings.volume, currentSettings.soundEnabled)
          .then((playResult) => {
            setPopupAudioLocked(playResult.audioLocked);
          });
      }
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, 1000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [settings.enabled]);

  const setEnabled = useCallback((enabled: boolean) => {
    if (enabled) {
      void mindfulnessBellAudio.unlockAndPreload();
      setSettings((prev) => {
        const next: MindfulnessBellSettings = { ...prev, enabled: true };
        settingsRef.current = next;
        const target = computeNextBellAt(Date.now(), next.intervalMinutes);
        nextBellAtRef.current = target;
        setNextBellAt(target);
        return next;
      });
    } else {
      setSettings((prev) => {
        const next: MindfulnessBellSettings = { ...prev, enabled: false };
        settingsRef.current = next;
        return next;
      });
      nextBellAtRef.current = null;
      setNextBellAt(null);
    }
  }, []);

  const setIntervalMinutes = useCallback((intervalMinutes: BellIntervalMinutes) => {
    setSettings((prev) => {
      const next: MindfulnessBellSettings = { ...prev, intervalMinutes };
      settingsRef.current = next;
      if (next.enabled) {
        const target = computeNextBellAt(Date.now(), intervalMinutes);
        nextBellAtRef.current = target;
        setNextBellAt(target);
      }
      return next;
    });
  }, []);

  const setSoundEnabled = useCallback((soundEnabled: boolean) => {
    if (soundEnabled) {
      void mindfulnessBellAudio.unlockAndPreload();
    }
    setSettings((prev) => {
      const next: MindfulnessBellSettings = { ...prev, soundEnabled };
      settingsRef.current = next;
      return next;
    });
  }, []);

  const setVolume = useCallback((volume: number) => {
    const clamped = clampBellVolume(volume);
    setSettings((prev) => {
      const next: MindfulnessBellSettings = { ...prev, volume: clamped };
      settingsRef.current = next;
      return next;
    });
  }, []);

  const unlockAudio = useCallback(async () => {
    const unlocked = await mindfulnessBellAudio.unlockAndPreload();
    if (unlocked) {
      setPopupAudioLocked(false);
    }
    return unlocked;
  }, []);

  const triggerTestBell = useCallback(async () => {
    const current = settingsRef.current;
    await mindfulnessBellAudio.unlockAndPreload();
    const res = await mindfulnessBellAudio.playBell(current.volume, current.soundEnabled);
    setPopupAudioLocked(res.audioLocked);
    if (!popupOpenRef.current) {
      popupOpenRef.current = true;
      setPopupOpen(true);
    }
  }, []);

  const triggerEntryBell = useCallback(async () => {
    const current = settingsRef.current;
    if (!current.enabled) return;

    const target = computeNextBellAt(Date.now(), current.intervalMinutes);
    nextBellAtRef.current = target;
    setNextBellAt(target);

    if (!popupOpenRef.current) {
      popupOpenRef.current = true;
      setPopupOpen(true);
    }

    await mindfulnessBellAudio.unlockAndPreload();
    const res = await mindfulnessBellAudio.playBell(current.volume, current.soundEnabled);
    setPopupAudioLocked(res.audioLocked);
  }, []);

  const closePopup = useCallback(() => {
    popupOpenRef.current = false;
    setPopupOpen(false);
    setPopupAudioLocked(false);
  }, []);

  const resetBellSettings = useCallback(() => {
    const fresh = resetMindfulnessBellSettings();
    settingsRef.current = fresh;
    setSettings(fresh);
    const nextTarget = fresh.enabled
      ? computeNextBellAt(Date.now(), fresh.intervalMinutes)
      : null;
    nextBellAtRef.current = nextTarget;
    setNextBellAt(nextTarget);
    popupOpenRef.current = false;
    setPopupOpen(false);
    setPopupAudioLocked(false);
  }, []);

  const setDeferral = useCallback((sourceId: string, active: boolean) => {
    const prevMap = deferralSourcesRef.current;
    const current = Boolean(prevMap[sourceId]);
    if (current === active) return;

    const nextMap = { ...prevMap };
    if (!active) {
      delete nextMap[sourceId];
    } else {
      nextMap[sourceId] = true;
    }

    deferralSourcesRef.current = nextMap;
    isDeferredRef.current = Object.values(nextMap).some(Boolean);
    setDeferralSources(nextMap);
  }, []);

  const value: MindfulnessBellContextValue = useMemo(
    () => ({
      settings: settings ?? DEFAULT_MINDFULNESS_BELL_SETTINGS,
      nextBellAt,
      popupOpen,
      popupAudioLocked,
      isDeferred,
      setEnabled,
      setIntervalMinutes,
      setSoundEnabled,
      setVolume,
      unlockAudio,
      triggerTestBell,
      triggerEntryBell,
      closePopup,
      resetBellSettings,
      setDeferral,
    }),
    [
      settings,
      nextBellAt,
      popupOpen,
      popupAudioLocked,
      isDeferred,
      setEnabled,
      setIntervalMinutes,
      setSoundEnabled,
      setVolume,
      unlockAudio,
      triggerTestBell,
      triggerEntryBell,
      closePopup,
      resetBellSettings,
      setDeferral,
    ]
  );

  return (
    <MindfulnessBellContext.Provider value={value}>
      {children}
    </MindfulnessBellContext.Provider>
  );
};

export function useMindfulnessBell(): MindfulnessBellContextValue {
  const ctx = useContext(MindfulnessBellContext);
  if (!ctx) {
    throw new Error('useMindfulnessBell must be used within MindfulnessBellProvider');
  }
  return ctx;
}

/**
 * Registers a deferral lock while active=true (e.g. guided practice, meditation, timer, background audio)
 * and cleans up automatically on unmount.
 */
export function useMindfulnessBellDeferral(sourceId: string, active: boolean): void {
  const ctx = useContext(MindfulnessBellContext);
  const setDeferral = ctx?.setDeferral;

  useLayoutEffect(() => {
    if (!setDeferral) return;
    setDeferral(sourceId, active);
    return () => {
      setDeferral(sourceId, false);
    };
  }, [setDeferral, sourceId, active]);
}
