import {
  BELL_INTERVAL_OPTIONS,
  DEFAULT_MINDFULNESS_BELL_SETTINGS,
  MINDFULNESS_BELL_STORAGE_KEY,
  MINUTE_MS,
  type BellIntervalMinutes,
  type MindfulnessBellSettings,
} from '../../config/mindfulnessBellConfig.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function isValidBellInterval(value: unknown): value is BellIntervalMinutes {
  return (
    typeof value === 'number' &&
    (BELL_INTERVAL_OPTIONS as readonly number[]).includes(value)
  );
}

export function clampBellVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MINDFULNESS_BELL_SETTINGS.volume;
  const clamped = Math.max(0, Math.min(1, value));
  return Math.round(clamped * 100) / 100;
}

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadMindfulnessBellSettings(storage?: StorageLike): MindfulnessBellSettings {
  const store = getSafeStorage(storage);
  if (!store) return { ...DEFAULT_MINDFULNESS_BELL_SETTINGS };
  try {
    const raw = store.getItem(MINDFULNESS_BELL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MINDFULNESS_BELL_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<MindfulnessBellSettings>;
    return {
      version: 1,
      enabled:
        typeof parsed.enabled === 'boolean'
          ? parsed.enabled
          : DEFAULT_MINDFULNESS_BELL_SETTINGS.enabled,
      intervalMinutes: isValidBellInterval(parsed.intervalMinutes)
        ? parsed.intervalMinutes
        : DEFAULT_MINDFULNESS_BELL_SETTINGS.intervalMinutes,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean'
          ? parsed.soundEnabled
          : DEFAULT_MINDFULNESS_BELL_SETTINGS.soundEnabled,
      volume:
        typeof parsed.volume === 'number'
          ? clampBellVolume(parsed.volume)
          : DEFAULT_MINDFULNESS_BELL_SETTINGS.volume,
    };
  } catch {
    return { ...DEFAULT_MINDFULNESS_BELL_SETTINGS };
  }
}

export function saveMindfulnessBellSettings(
  next: MindfulnessBellSettings,
  storage?: StorageLike
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(MINDFULNESS_BELL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or security errors cleanly
  }
}

export function resetMindfulnessBellSettings(storage?: StorageLike): MindfulnessBellSettings {
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.removeItem(MINDFULNESS_BELL_STORAGE_KEY);
    } catch {
      // Ignore storage errors cleanly
    }
  }
  return { ...DEFAULT_MINDFULNESS_BELL_SETTINGS };
}

export function computeNextBellAt(
  nowMs: number,
  intervalMinutes: BellIntervalMinutes,
  minuteMs = MINUTE_MS
): number {
  return nowMs + intervalMinutes * minuteMs;
}

export interface EvaluateBellTickInput {
  enabled: boolean;
  nextBellAt: number | null;
  nowMs: number;
  intervalMinutes: BellIntervalMinutes;
  isPopupOpen: boolean;
  isDeferred: boolean;
  minuteMs?: number;
}

export type BellTickAction = 'idle' | 'schedule' | 'wait' | 'trigger' | 'defer' | 'skip_open';

export interface EvaluateBellTickResult {
  action: BellTickAction;
  nextBellAt: number | null;
}

export function evaluateBellTick(input: EvaluateBellTickInput): EvaluateBellTickResult {
  const minuteMs = input.minuteMs ?? MINUTE_MS;

  if (!input.enabled) {
    return { action: 'idle', nextBellAt: null };
  }

  if (input.nextBellAt === null) {
    return {
      action: 'schedule',
      nextBellAt: computeNextBellAt(input.nowMs, input.intervalMinutes, minuteMs),
    };
  }

  if (input.nowMs < input.nextBellAt) {
    return { action: 'wait', nextBellAt: input.nextBellAt };
  }

  // Reached or passed nextBellAt: always advance once from nowMs (never stack multiple rings)
  const followingBellAt = computeNextBellAt(input.nowMs, input.intervalMinutes, minuteMs);

  if (input.isPopupOpen) {
    return { action: 'skip_open', nextBellAt: followingBellAt };
  }

  if (input.isDeferred) {
    return { action: 'defer', nextBellAt: followingBellAt };
  }

  return { action: 'trigger', nextBellAt: followingBellAt };
}

export function formatBellTimeHHMM(timestampMs: number): string {
  const date = new Date(timestampMs);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
