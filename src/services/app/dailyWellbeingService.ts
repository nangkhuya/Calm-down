export type EnergyLevelId = 'low' | 'medium' | 'high';

export interface EnergyLevelOption {
  id: EnergyLevelId;
  percent: number;
  label: string;
}

export const ENERGY_LEVEL_OPTIONS: readonly EnergyLevelOption[] = [
  {
    id: 'low',
    percent: 30,
    label: 'Hơi mệt',
  },
  {
    id: 'medium',
    percent: 65,
    label: 'Bình ổn',
  },
  {
    id: 'high',
    percent: 100,
    label: 'Tràn đầy',
  },
] as const;

export const BLESSING_ABOVE_50 = '🙏 nguyện Người nhiều an lành 😊';
export const BLESSING_BELOW_50 = '🙏 gởi an lành đến người nhé 🙂';

export const EVENING_PROMPT_START_HOUR = 20;
export const DAILY_WELLBEING_STORAGE_KEY = 'antam:daily-wellbeing-checkin:v1';

export interface DailyWellbeingState {
  dateKey: string;
  morningOrFirstShown: boolean;
  eveningShown: boolean;
  lastUpdatedAt?: string;
  lastEnergyLevel?: EnergyLevelId;
}

export function getWellbeingBlessing(percent: number): string {
  return percent > 50 ? BLESSING_ABOVE_50 : BLESSING_BELOW_50;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function resolveStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function createFreshState(dateKey: string): DailyWellbeingState {
  return {
    dateKey,
    morningOrFirstShown: false,
    eveningShown: false,
  };
}

export function readDailyWellbeingState(
  now: Date = new Date(),
  storage?: Storage
): DailyWellbeingState {
  const todayKey = getLocalDateKey(now);
  const store = resolveStorage(storage);
  if (!store) return createFreshState(todayKey);

  try {
    const raw = store.getItem(DAILY_WELLBEING_STORAGE_KEY);
    if (!raw) return createFreshState(todayKey);
    const parsed = JSON.parse(raw) as Partial<DailyWellbeingState>;
    if (parsed.dateKey !== todayKey) {
      return createFreshState(todayKey);
    }
    return {
      dateKey: todayKey,
      morningOrFirstShown: Boolean(parsed.morningOrFirstShown),
      eveningShown: Boolean(parsed.eveningShown),
      ...(typeof parsed.lastUpdatedAt === 'string'
        ? { lastUpdatedAt: parsed.lastUpdatedAt }
        : {}),
      ...(parsed.lastEnergyLevel === 'low' ||
      parsed.lastEnergyLevel === 'medium' ||
      parsed.lastEnergyLevel === 'high'
        ? { lastEnergyLevel: parsed.lastEnergyLevel }
        : {}),
    };
  } catch {
    return createFreshState(todayKey);
  }
}

function writeDailyWellbeingState(state: DailyWellbeingState, storage?: Storage): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(DAILY_WELLBEING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Hiển thị tối đa 2 lần mỗi ngày:
 * - Lần đầu tiên trong ngày truy cập app
 * - Lần cuối trong ngày (từ 20:00 trở đi), nếu chưa hiển thị trong khung giờ tối
 * Nếu lần truy cập đầu tiên trong ngày đã sau 20:00 thì chỉ hiển thị 1 lần đó.
 */
export function shouldShowDailyWellbeingPrompt(
  now: Date = new Date(),
  storage?: Storage
): boolean {
  const state = readDailyWellbeingState(now, storage);
  const isEveningWindow = now.getHours() >= EVENING_PROMPT_START_HOUR;

  if (!state.morningOrFirstShown) {
    return true;
  }

  if (isEveningWindow && !state.eveningShown) {
    return true;
  }

  return false;
}

export function recordDailyWellbeingShown(
  now: Date = new Date(),
  storage?: Storage
): DailyWellbeingState {
  const prev = readDailyWellbeingState(now, storage);
  const isEveningWindow = now.getHours() >= EVENING_PROMPT_START_HOUR;

  const next: DailyWellbeingState = {
    ...prev,
    dateKey: getLocalDateKey(now),
    morningOrFirstShown: true,
    eveningShown: isEveningWindow ? true : prev.eveningShown,
    lastUpdatedAt: now.toISOString(),
  };

  writeDailyWellbeingState(next, storage);
  return next;
}

export function recordDailyWellbeingSelection(
  levelId: EnergyLevelId,
  now: Date = new Date(),
  storage?: Storage
): DailyWellbeingState {
  const prev = readDailyWellbeingState(now, storage);
  const isEveningWindow = now.getHours() >= EVENING_PROMPT_START_HOUR;

  const next: DailyWellbeingState = {
    ...prev,
    dateKey: getLocalDateKey(now),
    morningOrFirstShown: true,
    eveningShown: isEveningWindow ? true : prev.eveningShown,
    lastEnergyLevel: levelId,
    lastUpdatedAt: now.toISOString(),
  };

  writeDailyWellbeingState(next, storage);
  return next;
}
