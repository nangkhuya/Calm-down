import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  applyThemeToDocument,
  getSystemPrefersDark,
  normalizeThemePreference,
  readThemePreferenceMirror,
  resolveThemeMode,
  type ResolvedTheme,
  writeThemePreferenceMirror,
} from '../config/themeConfig.ts';
import {
  DEFAULT_PREFERENCES,
  getPreferences,
  resetPreferences as dbResetPreferences,
  savePreferences as dbSavePreferences,
} from '../services/storage/db.ts';
import type { AppPreferences } from '../types/index.ts';

interface PreferencesContextValue {
  preferences: AppPreferences;
  resolvedTheme: ResolvedTheme;
  loaded: boolean;
  updatePreferences: (patch: Partial<Omit<AppPreferences, 'id'>>) => Promise<void>;
  resetAllPreferences: () => Promise<void>;
  refreshPreferences: () => Promise<void>;
}

const initialMirroredTheme = readThemePreferenceMirror();

const PreferencesContext = createContext<PreferencesContextValue>({
  preferences: {
    ...DEFAULT_PREFERENCES,
    theme: initialMirroredTheme ?? DEFAULT_PREFERENCES.theme,
  },
  resolvedTheme: resolveThemeMode(
    initialMirroredTheme ?? DEFAULT_PREFERENCES.theme,
    getSystemPrefersDark()
  ),
  loaded: false,
  updatePreferences: async () => {},
  resetAllPreferences: async () => {},
  refreshPreferences: async () => {},
});

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preferences, setPreferences] = useState<AppPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    theme: initialMirroredTheme ?? DEFAULT_PREFERENCES.theme,
  }));
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => getSystemPrefersDark());
  const [loaded, setLoaded] = useState(false);

  const resolvedTheme = resolveThemeMode(preferences.theme, systemPrefersDark);

  const applyDomEffects = useCallback(
    (prefs: AppPreferences, prefersDarkOverride?: boolean) => {
      const darkSystem =
        typeof prefersDarkOverride === 'boolean' ? prefersDarkOverride : getSystemPrefersDark();
      const normalizedTheme = normalizeThemePreference(prefs.theme);
      const nextResolved = resolveThemeMode(normalizedTheme, darkSystem);

      applyThemeToDocument(nextResolved);
      writeThemePreferenceMirror(normalizedTheme);

      const root = document.documentElement;
      if (prefs.reducedOtherMotion) {
        root.classList.add('reduced-motion');
      } else {
        root.classList.remove('reduced-motion');
      }
      if (prefs.largeText) {
        root.classList.add('large-text');
      } else {
        root.classList.remove('large-text');
      }
    },
    []
  );

  const refreshPreferences = useCallback(async () => {
    try {
      let prefs = await getPreferences();
      const normalizedTheme = normalizeThemePreference(prefs.theme);
      if (normalizedTheme !== prefs.theme) {
        prefs = await dbSavePreferences({ theme: normalizedTheme });
      }
      const migrationKey = 'an_tam_giay_muc_la_theme_v1';
      if (typeof window !== 'undefined' && !window.localStorage.getItem(migrationKey)) {
        window.localStorage.setItem(migrationKey, '1');
      }
      const reducedMotionDefaultKey = 'an_tam_reduced_motion_default_v1';
      if (
        typeof window !== 'undefined' &&
        !window.localStorage.getItem(reducedMotionDefaultKey)
      ) {
        if (!prefs.reducedMotion) {
          prefs = await dbSavePreferences({ reducedMotion: true });
        }
        window.localStorage.setItem(reducedMotionDefaultKey, '1');
      }
      setPreferences(prefs);
      applyDomEffects(prefs);
    } catch {
      applyDomEffects(DEFAULT_PREFERENCES);
    } finally {
      setLoaded(true);
    }
  }, [applyDomEffects]);

  useEffect(() => {
    void refreshPreferences();
  }, [refreshPreferences]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
      if (preferences.theme === 'system') {
        applyDomEffects(preferences, event.matches);
      }
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [applyDomEffects, preferences]);

  const updatePreferences = useCallback(
    async (patch: Partial<Omit<AppPreferences, 'id'>>) => {
      const nextPatch =
        patch.theme !== undefined
          ? { ...patch, theme: normalizeThemePreference(patch.theme) }
          : patch;
      const updated = await dbSavePreferences(nextPatch);
      setPreferences(updated);
      applyDomEffects(updated);
    },
    [applyDomEffects]
  );

  const resetAllPreferences = useCallback(async () => {
    const reset = await dbResetPreferences();
    setPreferences(reset);
    applyDomEffects(reset);
  }, [applyDomEffects]);

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        resolvedTheme,
        loaded,
        updatePreferences,
        resetAllPreferences,
        refreshPreferences,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export function usePreferences() {
  return useContext(PreferencesContext);
}
