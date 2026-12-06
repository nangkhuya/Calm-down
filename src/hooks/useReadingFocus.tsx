import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useLocation } from 'react-router-dom';
import {
  detectDeepReadingRoute,
  getNextReadingFocusMode,
  readStoredReadingFocusMode,
  resolveEffectiveReadingFocus,
  writeStoredReadingFocusMode,
  type ReadingFocusMode,
} from '../components/layout/readingFocusUtils.ts';

interface ReadingFocusContextValue {
  mode: ReadingFocusMode;
  effectiveMode: ReadingFocusMode;
  isDeepReadingContext: boolean;
  deepReadingLabel: string | null;
  hasInlineSutraOpen: boolean;
  isNavDimmed: boolean;
  isNavHidden: boolean;
  isFocusApplied: boolean;
  setMode: (mode: ReadingFocusMode) => void;
  cycleMode: () => void;
  exitFocusMode: () => void;
  registerReadingSurface: (id: string, active: boolean, label?: string) => void;
}

const DEFAULT_VALUE: ReadingFocusContextValue = {
  mode: 'off',
  effectiveMode: 'off',
  isDeepReadingContext: false,
  deepReadingLabel: null,
  hasInlineSutraOpen: false,
  isNavDimmed: false,
  isNavHidden: false,
  isFocusApplied: false,
  setMode: () => {},
  cycleMode: () => {},
  exitFocusMode: () => {},
  registerReadingSurface: () => {},
};

const ReadingFocusContext = createContext<ReadingFocusContextValue>(DEFAULT_VALUE);

export const ReadingFocusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const [mode, setModeState] = useState<ReadingFocusMode>(() => readStoredReadingFocusMode());
  const [activeSurfaces, setActiveSurfaces] = useState<Record<string, string>>({});

  const setMode = useCallback((next: ReadingFocusMode) => {
    setModeState(next);
    writeStoredReadingFocusMode(next);
  }, []);

  const cycleMode = useCallback(() => {
    setModeState((prev) => {
      const next = getNextReadingFocusMode(prev);
      writeStoredReadingFocusMode(next);
      return next;
    });
  }, []);

  const exitFocusMode = useCallback(() => {
    setModeState('off');
    writeStoredReadingFocusMode('off');
  }, []);

  const registerReadingSurface = useCallback((id: string, active: boolean, label = 'Đọc sâu') => {
    setActiveSurfaces((prev) => {
      const hasEntry = Object.prototype.hasOwnProperty.call(prev, id);
      if (active) {
        if (hasEntry && prev[id] === label) return prev;
        return { ...prev, [id]: label };
      }
      if (!hasEntry) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const routeMatch = useMemo(
    () =>
      detectDeepReadingRoute({
        pathname: location.pathname,
        search: location.search,
        hash: location.hash,
      }),
    [location.pathname, location.search, location.hash]
  );

  const surfaceLabels = Object.values(activeSurfaces);
  const isDeepReadingContext = routeMatch.isDeepReading || surfaceLabels.length > 0;
  const deepReadingLabel = surfaceLabels[0] ?? routeMatch.label;
  const hasInlineSutraOpen = Boolean(activeSurfaces['one-sutra-inline']);

  const resolved = useMemo(
    () =>
      resolveEffectiveReadingFocus({
        mode,
        isDeepReadingContext,
      }),
    [mode, isDeepReadingContext]
  );

  // Allow Escape to restore hidden navigation cleanly when no modal/dialog/menu is open
  useEffect(() => {
    if (!resolved.isHidden || typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (
        document.querySelector(
          '[role="dialog"], [aria-modal="true"], [role="menu"], [role="listbox"]'
        )
      ) {
        return;
      }
      event.preventDefault();
      exitFocusMode();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resolved.isHidden, exitFocusMode]);

  // Notify layout listeners (such as OneSutraSessionHost inline rect sync) immediately after nav collapse/expand
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      raf2 = window.requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
      });
    });
    return () => {
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [resolved.isHidden, resolved.isDimmed]);

  const value = useMemo<ReadingFocusContextValue>(
    () => ({
      mode,
      effectiveMode: resolved.effectiveMode,
      isDeepReadingContext,
      deepReadingLabel,
      hasInlineSutraOpen,
      isNavDimmed: resolved.isDimmed,
      isNavHidden: resolved.isHidden,
      isFocusApplied: resolved.isFocusApplied,
      setMode,
      cycleMode,
      exitFocusMode,
      registerReadingSurface,
    }),
    [
      mode,
      resolved.effectiveMode,
      isDeepReadingContext,
      deepReadingLabel,
      hasInlineSutraOpen,
      resolved.isDimmed,
      resolved.isHidden,
      resolved.isFocusApplied,
      setMode,
      cycleMode,
      exitFocusMode,
      registerReadingSurface,
    ]
  );

  return (
    <ReadingFocusContext.Provider value={value}>
      {children}
    </ReadingFocusContext.Provider>
  );
};

export function useReadingFocus(): ReadingFocusContextValue {
  return useContext(ReadingFocusContext);
}

export function useDeepReadingSurface(id: string, active: boolean, label?: string): void {
  const { registerReadingSurface } = useReadingFocus();

  useEffect(() => {
    registerReadingSurface(id, active, label);
    return () => {
      registerReadingSurface(id, false);
    };
  }, [id, active, label, registerReadingSurface]);
}
