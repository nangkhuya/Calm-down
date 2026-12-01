export type ThemePreference = 'light' | 'fresh' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'fresh' | 'dark';

/**
 * Single source of truth for default theme ("Ngày" = 'light').
 * Change this constant to switch the default first-visit experience.
 */
export const DEFAULT_THEME: ThemePreference = 'light';

export const THEME_STORAGE_KEY = 'an_tam_theme_mode_v1';

export const THEME_META_COLORS: Record<ResolvedTheme, string> = {
  light: '#F6F1E7',
  fresh: '#EBF1F6',
  dark: '#1C1B18',
};

export function normalizeThemePreference(value: unknown): ThemePreference {
  if (
    value === 'light' ||
    value === 'fresh' ||
    value === 'dark' ||
    value === 'system'
  ) {
    return value;
  }
  return DEFAULT_THEME;
}

export function resolveThemeMode(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  if (preference === 'system') {
    return systemPrefersDark ? 'dark' : 'light';
  }
  return preference;
}

export function getNextCycledTheme(currentResolved: ResolvedTheme): ThemePreference {
  if (currentResolved === 'light') return 'fresh';
  if (currentResolved === 'fresh') return 'dark';
  return 'light';
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function readThemePreferenceMirror(): ThemePreference | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (
      raw === 'light' ||
      raw === 'fresh' ||
      raw === 'dark' ||
      raw === 'system'
    ) {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeThemePreferenceMirror(theme: ThemePreference): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved);
  root.classList.toggle('dark', resolved === 'dark');
  root.classList.toggle('fresh', resolved === 'fresh');

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', THEME_META_COLORS[resolved]);
  }
}
