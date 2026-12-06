export interface BreathingTimerConfig {
  inhaleSeconds: number;
  exhaleSeconds: number;
  /** 0 means continuous/open-ended rounds */
  targetCycles: number;
}

export type BreathingPhase = 'inhale' | 'exhale';

export interface BreathingPhaseState {
  phase: BreathingPhase;
  phaseLabel: string;
  phaseProgress: number; // 0..1 within current phase
  orbScale: number; // 0.58..1.00 smooth visual expansion
  remainingSeconds: number;
  completedCycles: number;
  currentCycle: number;
  isComplete: boolean;
}

export interface BreathingPreset {
  id: string;
  label: string;
  inhaleSeconds: number;
  exhaleSeconds: number;
}

export const BREATHING_INHALE_MIN = 2;
export const BREATHING_INHALE_MAX = 12;
export const BREATHING_EXHALE_MIN = 2;
export const BREATHING_EXHALE_MAX = 16;

export const DEFAULT_BREATHING_CONFIG: BreathingTimerConfig = {
  inhaleSeconds: 4,
  exhaleSeconds: 6,
  targetCycles: 5,
};

export const BREATHING_PRESETS: readonly BreathingPreset[] = [
  {
    id: 'grounding-4-6',
    label: 'Thở dịu 4–6',
    inhaleSeconds: 4,
    exhaleSeconds: 6,
  },
  {
    id: 'balanced-4-4',
    label: 'Cân bằng 4–4',
    inhaleSeconds: 4,
    exhaleSeconds: 4,
  },
  {
    id: 'deep-5-7',
    label: 'Sâu lắng 5–7',
    inhaleSeconds: 5,
    exhaleSeconds: 7,
  },
] as const;

export const BREATHING_CYCLE_TARGETS: readonly number[] = [3, 5, 8, 0];

export const CARE_BREATHING_STORAGE_KEY = 'antam_care_breathing_timer_v1';

export function clampInhaleSeconds(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BREATHING_CONFIG.inhaleSeconds;
  return Math.max(BREATHING_INHALE_MIN, Math.min(BREATHING_INHALE_MAX, Math.round(value)));
}

export function clampExhaleSeconds(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BREATHING_CONFIG.exhaleSeconds;
  return Math.max(BREATHING_EXHALE_MIN, Math.min(BREATHING_EXHALE_MAX, Math.round(value)));
}

export function sanitizeBreathingConfig(raw: unknown): BreathingTimerConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_BREATHING_CONFIG };
  }
  const obj = raw as Partial<BreathingTimerConfig>;
  const targetCycles =
    typeof obj.targetCycles === 'number' &&
    BREATHING_CYCLE_TARGETS.includes(obj.targetCycles)
      ? obj.targetCycles
      : DEFAULT_BREATHING_CONFIG.targetCycles;

  return {
    inhaleSeconds: clampInhaleSeconds(
      typeof obj.inhaleSeconds === 'number' ? obj.inhaleSeconds : DEFAULT_BREATHING_CONFIG.inhaleSeconds
    ),
    exhaleSeconds: clampExhaleSeconds(
      typeof obj.exhaleSeconds === 'number' ? obj.exhaleSeconds : DEFAULT_BREATHING_CONFIG.exhaleSeconds
    ),
    targetCycles,
  };
}

export function readBreathingTimerConfig(storage?: Storage): BreathingTimerConfig {
  const targetStorage =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (!targetStorage) return { ...DEFAULT_BREATHING_CONFIG };
  try {
    const raw = targetStorage.getItem(CARE_BREATHING_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BREATHING_CONFIG };
    return sanitizeBreathingConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_BREATHING_CONFIG };
  }
}

export function saveBreathingTimerConfig(
  config: BreathingTimerConfig,
  storage?: Storage
): BreathingTimerConfig {
  const sanitized = sanitizeBreathingConfig(config);
  const targetStorage =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (targetStorage) {
    try {
      targetStorage.setItem(CARE_BREATHING_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota errors
    }
  }
  return sanitized;
}

const MIN_ORB_SCALE = 0.58;
const MAX_ORB_SCALE = 1.0;

function easeSineInOut(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return (1 - Math.cos(Math.PI * clamped)) / 2;
}

export function computeBreathingPhaseState(
  elapsedMs: number,
  config: BreathingTimerConfig
): BreathingPhaseState {
  const inhaleSec = clampInhaleSeconds(config.inhaleSeconds);
  const exhaleSec = clampExhaleSeconds(config.exhaleSeconds);
  const inhaleMs = inhaleSec * 1000;
  const exhaleMs = exhaleSec * 1000;
  const cycleMs = inhaleMs + exhaleMs;
  const safeElapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);

  const completedCycles = Math.floor(safeElapsed / cycleMs);
  const target = config.targetCycles > 0 ? config.targetCycles : 0;

  if (target > 0 && completedCycles >= target) {
    return {
      phase: 'exhale',
      phaseLabel: 'Hoàn thành',
      phaseProgress: 1,
      orbScale: MIN_ORB_SCALE,
      remainingSeconds: 0,
      completedCycles: target,
      currentCycle: target,
      isComplete: true,
    };
  }

  const posInCycleMs = safeElapsed % cycleMs;
  const currentCycle = completedCycles + 1;

  if (posInCycleMs < inhaleMs) {
    const progress = posInCycleMs / inhaleMs;
    const eased = easeSineInOut(progress);
    return {
      phase: 'inhale',
      phaseLabel: 'Hít vào',
      phaseProgress: progress,
      orbScale: MIN_ORB_SCALE + (MAX_ORB_SCALE - MIN_ORB_SCALE) * eased,
      remainingSeconds: Math.max(1, Math.ceil((inhaleMs - posInCycleMs) / 1000)),
      completedCycles,
      currentCycle,
      isComplete: false,
    };
  }

  const exhaleElapsed = posInCycleMs - inhaleMs;
  const progress = exhaleElapsed / exhaleMs;
  const eased = easeSineInOut(progress);
  return {
    phase: 'exhale',
    phaseLabel: 'Thở ra',
    phaseProgress: progress,
    orbScale: MAX_ORB_SCALE - (MAX_ORB_SCALE - MIN_ORB_SCALE) * eased,
    remainingSeconds: Math.max(1, Math.ceil((exhaleMs - exhaleElapsed) / 1000)),
    completedCycles,
    currentCycle,
    isComplete: false,
  };
}

export function formatBreathingTotalDuration(config: BreathingTimerConfig): string | null {
  if (config.targetCycles <= 0) return null;
  const inhaleSec = clampInhaleSeconds(config.inhaleSeconds);
  const exhaleSec = clampExhaleSeconds(config.exhaleSeconds);
  const totalSec = (inhaleSec + exhaleSec) * config.targetCycles;
  if (totalSec < 60) {
    return `${totalSec}s`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs === 0 ? `${mins}p` : `${mins}p ${secs}s`;
}

export function formatBreathingSummary(config: BreathingTimerConfig): string {
  const inhaleSec = clampInhaleSeconds(config.inhaleSeconds);
  const exhaleSec = clampExhaleSeconds(config.exhaleSeconds);
  const cyclesPart = config.targetCycles > 0 ? `${config.targetCycles} nhịp` : 'Tự do';
  const totalDuration = formatBreathingTotalDuration(config);
  const base = `Hít ${inhaleSec}s · Thở ${exhaleSec}s · ${cyclesPart}`;
  return totalDuration ? `${base} (${totalDuration})` : base;
}
