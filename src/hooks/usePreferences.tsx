import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_PREFERENCES,
  getPreferences,
  resetPreferences as dbResetPreferences,
  savePreferences as dbSavePreferences,
} from '../services/storage/db.ts';
import type { AppPreferences } from '../types/index.ts';

interface PreferencesContextValue {
  preferences: AppPreferences;
  loaded: boolean;
  updatePreferences: (patch: Partial<Omit<AppPreferences, 'id'>>) => Promise<void>;
  resetAllPreferences: () => Promise<void>;
  refreshPreferences: () => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  preferences: DEFAULT_PREFERENCES,
  loaded: false,
  updatePreferences: async () => {},
  resetAllPreferences: async () => {},
  refreshPreferences: async () => {},
});

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [loaded, setLoaded] = useState(false);

  const applyDomEffects = useCallback((prefs: AppPreferences) => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (prefs.reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }
    if (prefs.largeText) {
      root.classList.add('large-text');
    } else {
      root.classList.remove('large-text');
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', prefs.theme === 'dark' ? '#22221E' : '#FDFBF7');
    }
  }, []);

  const refreshPreferences = useCallback(async () => {
    try {
      let prefs = await getPreferences();
      const migrationKey = 'an_tam_giay_gio_theme_v2';
      if (typeof window !== 'undefined' && !window.localStorage.getItem(migrationKey)) {
        if (prefs.theme !== 'light') {
          prefs = await dbSavePreferences({ theme: 'light' });
        }
        window.localStorage.setItem(migrationKey, '1');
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

  const updatePreferences = useCallback(
    async (patch: Partial<Omit<AppPreferences, 'id'>>) => {
      const updated = await dbSavePreferences(patch);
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
