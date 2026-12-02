import { useEffect, useRef } from 'react';

export const APP_SYSTEM_REFRESH_PAUSE_EVENT = 'antam:system-refresh-pause';
export const APP_SYSTEM_REFRESH_RESUME_EVENT = 'antam:system-refresh-resume';
export const APP_SAVE_CONTINUITY_SNAPSHOT_EVENT = 'antam:save-continuity-snapshot';

export const SKIP_WELCOME_ON_RESTORE_KEY = 'antam:skip-welcome-on-restore:v1';
export const ACTIVITY_CONTINUITY_STORAGE_KEY = 'antam:activity-continuity:v1';
const SNAPSHOT_MAX_AGE_MS = 10 * 60 * 1000;

export interface PracticeContinuitySnapshot {
  exerciseId?: string | null;
  status?: 'intro' | 'running' | 'paused' | 'completed';
  remainingSeconds?: number;
  dailyId?: string | null;
  dailyStage?: 'intro' | 'steps' | 'completed';
  dailyStepIndex?: number;
  dailyRemainingSeconds?: number;
  dailyTimerEnabled?: boolean;
  dailyTimerExpired?: boolean;
}

export interface SanctuaryContinuitySnapshot {
  tab?: 'sutra' | 'calligraphy' | 'sounds' | 'koi';
  activeCardIndex?: number;
  activeCalligraphyIndex?: number;
  playingTrackIds?: string[];
  sleepMinutes?: number;
  sleepRemainingSec?: number;
  rainShade?: string;
  bambooShade?: string;
}

export interface OneSutraContinuitySnapshot {
  isActive: boolean;
  isMinimized: boolean;
  isMiniPlayerTucked: boolean;
  isPaused?: boolean;
  selectedSourceId: string;
  selectedMode: 'read' | 'listen';
}

export interface SleepContinuitySnapshot {
  activeTab: 'diary' | 'routine' | 'meditation';
  routineRunning?: boolean;
  routineStepIndex?: number;
  routineCompletedIds?: string[];
  routineSecondsLeft?: number;
  soundType?: 'brown' | 'pink' | 'rain';
  soundWasPlaying?: boolean;
  audioSecondsLeft?: number;
  textScrolling?: boolean;
  activeScriptIndex?: number;
}

export interface CheckInContinuitySnapshot {
  activeTab: 'checkin' | 'trends';
  step: number;
  vedana?: string;
  underneathFamilyId?: string;
  intensity: number;
  contexts: string[];
  sleepHours: number;
  sleepQuality: number;
  note: string;
}

export interface GardenContinuitySnapshot {
  selectedPlot: number | null;
  prefer2DView: boolean;
  mindDiagramOpen: boolean;
  sowType: string;
  sowCategory: string;
  sowName: string;
  sowNote: string;
  careNote: string;
}

export interface StabilizeContinuitySnapshot {
  activeTab: 'exercises' | 'efficacy';
  stage: 'list' | 'before_rating' | 'running' | 'after_rating' | 'saved';
  activeExerciseId: string | null;
  beforeScore: number;
  afterScore: number;
  elapsedDuration: number;
}

export interface HomeContinuitySnapshot {
  dhammapadaOpen: boolean;
  mn10Index: number;
}

export interface ActivityContinuityBag {
  savedAt: number;
  scrollY?: number;
  practice?: PracticeContinuitySnapshot;
  sanctuary?: SanctuaryContinuitySnapshot;
  oneSutra?: OneSutraContinuitySnapshot;
  sleep?: SleepContinuitySnapshot;
  checkIn?: CheckInContinuitySnapshot;
  garden?: GardenContinuitySnapshot;
  stabilize?: StabilizeContinuitySnapshot;
  home?: HomeContinuitySnapshot;
}

function readBag(): ActivityContinuityBag {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return { savedAt: Date.now() };
  }
  try {
    const raw = window.sessionStorage.getItem(ACTIVITY_CONTINUITY_STORAGE_KEY);
    if (!raw) return { savedAt: Date.now() };
    const parsed = JSON.parse(raw) as Partial<ActivityContinuityBag>;
    if (
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > SNAPSHOT_MAX_AGE_MS
    ) {
      window.sessionStorage.removeItem(ACTIVITY_CONTINUITY_STORAGE_KEY);
      return { savedAt: Date.now() };
    }
    return { ...parsed, savedAt: parsed.savedAt };
  } catch {
    return { savedAt: Date.now() };
  }
}

function writeBag(bag: ActivityContinuityBag): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(
      ACTIVITY_CONTINUITY_STORAGE_KEY,
      JSON.stringify({ ...bag, savedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function writeContinuitySection<K extends Exclude<keyof ActivityContinuityBag, 'savedAt'>>(
  section: K,
  value: ActivityContinuityBag[K]
): void {
  const bag = readBag();
  bag[section] = value;
  writeBag(bag);
}

export function mergeContinuitySection<K extends Exclude<keyof ActivityContinuityBag, 'savedAt'>>(
  section: K,
  patch: Partial<NonNullable<ActivityContinuityBag[K]>>
): void {
  const bag = readBag();
  const current =
    bag[section] && typeof bag[section] === 'object' ? bag[section] : ({} as NonNullable<ActivityContinuityBag[K]>);
  bag[section] = {
    ...(current as Record<string, unknown>),
    ...(patch as Record<string, unknown>),
  } as unknown as ActivityContinuityBag[K];
  writeBag(bag);
}

export function peekContinuitySection<K extends Exclude<keyof ActivityContinuityBag, 'savedAt'>>(
  section: K
): ActivityContinuityBag[K] | null {
  const bag = readBag();
  return bag[section] ?? null;
}

export function consumeContinuitySection<K extends Exclude<keyof ActivityContinuityBag, 'savedAt'>>(
  section: K
): ActivityContinuityBag[K] | null {
  const bag = readBag();
  const value = bag[section] ?? null;
  if (value !== null && value !== undefined) {
    delete bag[section];
    writeBag(bag);
    return value;
  }
  return null;
}

export function markSkipWelcomeOnRestore(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(SKIP_WELCOME_ON_RESTORE_KEY, '1');
  } catch {
    // Ignore
  }
}

export function consumeSkipWelcomeOnRestore(): boolean {
  if (typeof window === 'undefined' || !window.sessionStorage) return false;
  try {
    const val = window.sessionStorage.getItem(SKIP_WELCOME_ON_RESTORE_KEY);
    if (val === '1') {
      window.sessionStorage.removeItem(SKIP_WELCOME_ON_RESTORE_KEY);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function emitSystemRefreshPause(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(APP_SYSTEM_REFRESH_PAUSE_EVENT));
}

export function emitSystemRefreshResume(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(APP_SYSTEM_REFRESH_RESUME_EVENT));
}

export function emitSaveContinuitySnapshot(): void {
  if (typeof window === 'undefined') return;
  if (typeof window.scrollY === 'number' && window.scrollY > 0) {
    writeContinuitySection('scrollY', Math.round(window.scrollY));
  }
  window.dispatchEvent(new CustomEvent(APP_SAVE_CONTINUITY_SNAPSHOT_EVENT));
}

/**
 * Hook giúp các hoạt động đang chạy (nghe/đọc/thở/thiền/giấc ngủ...)
 * tự động tạm dừng khi hệ thống làm mới cập nhật và tiếp tục lại đúng chỗ ngay sau đó.
 */
export function useSystemRefreshPause(options: {
  isActive: () => boolean;
  onPause: () => void;
  onResume: () => void;
}): void {
  const pausedBySystemRef = useRef(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const handlePause = () => {
      if (optionsRef.current.isActive()) {
        pausedBySystemRef.current = true;
        optionsRef.current.onPause();
      }
    };

    const handleResume = () => {
      if (!pausedBySystemRef.current) return;
      pausedBySystemRef.current = false;
      optionsRef.current.onResume();
    };

    window.addEventListener(APP_SYSTEM_REFRESH_PAUSE_EVENT, handlePause);
    window.addEventListener(APP_SYSTEM_REFRESH_RESUME_EVENT, handleResume);
    return () => {
      window.removeEventListener(APP_SYSTEM_REFRESH_PAUSE_EVENT, handlePause);
      window.removeEventListener(APP_SYSTEM_REFRESH_RESUME_EVENT, handleResume);
    };
  }, []);
}

export function useSaveContinuitySnapshot(onSave: () => void): void {
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  useEffect(() => {
    const handleSave = () => {
      onSaveRef.current();
    };
    window.addEventListener(APP_SAVE_CONTINUITY_SNAPSHOT_EVENT, handleSave);
    return () => {
      window.removeEventListener(APP_SAVE_CONTINUITY_SNAPSHOT_EVENT, handleSave);
    };
  }, []);
}
