import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME,
  THEME_META_COLORS,
  normalizeThemePreference,
  resolveThemeMode,
} from './themeConfig.ts';

describe('themeConfig pure utilities', () => {
  it('defaults DEFAULT_THEME to Day mode (light)', () => {
    assert.equal(DEFAULT_THEME, 'light');
  });

  it('normalizes stored preference safely and falls back to DEFAULT_THEME', () => {
    assert.equal(normalizeThemePreference('light'), 'light');
    assert.equal(normalizeThemePreference('dark'), 'dark');
    assert.equal(normalizeThemePreference('system'), 'system');
    assert.equal(normalizeThemePreference('invalid'), DEFAULT_THEME);
    assert.equal(normalizeThemePreference(undefined), DEFAULT_THEME);
  });

  it('resolves explicit light/dark preferences regardless of OS setting', () => {
    assert.equal(resolveThemeMode('light', true), 'light');
    assert.equal(resolveThemeMode('light', false), 'light');
    assert.equal(resolveThemeMode('dark', true), 'dark');
    assert.equal(resolveThemeMode('dark', false), 'dark');
  });

  it('resolves system preference dynamically from systemPrefersDark', () => {
    assert.equal(resolveThemeMode('system', false), 'light');
    assert.equal(resolveThemeMode('system', true), 'dark');
  });

  it('exposes exact Day/Night meta theme colors matching paper tokens', () => {
    assert.equal(THEME_META_COLORS.light, '#F6F1E7');
    assert.equal(THEME_META_COLORS.dark, '#1C1B18');
  });
});
