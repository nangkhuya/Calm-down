import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME,
  THEME_META_COLORS,
  getNextCycledTheme,
  normalizeThemePreference,
  resolveThemeMode,
} from './themeConfig.ts';

describe('themeConfig pure utilities', () => {
  it('defaults DEFAULT_THEME to Day mode (light)', () => {
    assert.equal(DEFAULT_THEME, 'light');
  });

  it('normalizes stored preference safely and falls back to DEFAULT_THEME', () => {
    assert.equal(normalizeThemePreference('light'), 'light');
    assert.equal(normalizeThemePreference('fresh'), 'fresh');
    assert.equal(normalizeThemePreference('dark'), 'dark');
    assert.equal(normalizeThemePreference('system'), 'system');
    assert.equal(normalizeThemePreference('invalid'), DEFAULT_THEME);
    assert.equal(normalizeThemePreference(undefined), DEFAULT_THEME);
  });

  it('resolves explicit light/fresh/dark preferences regardless of OS setting', () => {
    assert.equal(resolveThemeMode('light', true), 'light');
    assert.equal(resolveThemeMode('light', false), 'light');
    assert.equal(resolveThemeMode('fresh', true), 'fresh');
    assert.equal(resolveThemeMode('fresh', false), 'fresh');
    assert.equal(resolveThemeMode('dark', true), 'dark');
    assert.equal(resolveThemeMode('dark', false), 'dark');
  });

  it('resolves system preference dynamically from systemPrefersDark', () => {
    assert.equal(resolveThemeMode('system', false), 'light');
    assert.equal(resolveThemeMode('system', true), 'dark');
  });

  it('cycles cleanly across light -> fresh -> dark -> light', () => {
    assert.equal(getNextCycledTheme('light'), 'fresh');
    assert.equal(getNextCycledTheme('fresh'), 'dark');
    assert.equal(getNextCycledTheme('dark'), 'light');
  });

  it('exposes exact Day/Fresh/Night meta theme colors matching paper tokens', () => {
    assert.equal(THEME_META_COLORS.light, '#F6F1E7');
    assert.equal(THEME_META_COLORS.fresh, '#EBF1F6');
    assert.equal(THEME_META_COLORS.dark, '#1C1B18');
  });
});
