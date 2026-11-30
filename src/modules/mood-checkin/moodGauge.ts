import type { MoodEntry, MoodState } from '../../types/index.ts';

export const INTENSITY_MIN = 0;
export const INTENSITY_MAX = 5;
export const MOOD_LOCAL_STORAGE_KEY = 'an_tam_mood_records_v1';

export interface IntensityLevelMeta {
  value: number;
  label: string;
  shortLabel: string;
  hint: string;
  darkAccent: string;
  lightAccent: string;
}

export const INTENSITY_LEVELS: readonly IntensityLevelMeta[] = [
  {
    value: 0,
    label: 'Khẽ thoáng qua / Chưa rõ',
    shortLabel: 'Khẽ chạm',
    hint: 'Gần như không đáng kể, chỉ vừa lướt qua nhận biết.',
    darkAccent: 'var(--ink-faint)',
    lightAccent: 'var(--ink-faint)',
  },
  {
    value: 1,
    label: 'Rất nhẹ',
    shortLabel: 'Rất nhẹ',
    hint: 'Có mặt khe khẽ ở nền, chưa ảnh hưởng nhiều đến nhịp thở.',
    darkAccent: 'var(--sage)',
    lightAccent: 'var(--sage)',
  },
  {
    value: 2,
    label: 'Nhẹ',
    shortLabel: 'Nhẹ',
    hint: 'Nhận ra khá rõ nhưng vẫn còn nhiều khoảng thoáng bên trong.',
    darkAccent: 'var(--sage-deep)',
    lightAccent: 'var(--sage-deep)',
  },
  {
    value: 3,
    label: 'Vừa phải',
    shortLabel: 'Vừa phải',
    hint: 'Hiện diện rõ ràng trong tâm trí hoặc cảm giác cơ thể.',
    darkAccent: 'var(--tea-deep)',
    lightAccent: 'var(--tea-deep)',
  },
  {
    value: 4,
    label: 'Khá rõ',
    shortLabel: 'Khá rõ',
    hint: 'Chiếm khá nhiều sự chú ý và cần một chút dịu lại.',
    darkAccent: 'var(--tea)',
    lightAccent: 'var(--tea-deep)',
  },
  {
    value: 5,
    label: 'Rất mạnh',
    shortLabel: 'Rất mạnh',
    hint: 'Tràn đầy hoặc dâng lên rất rõ ngay lúc này.',
    darkAccent: 'var(--seal-text)',
    lightAccent: 'var(--seal-text)',
  },
] as const;

export function clampIntensity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(INTENSITY_MAX, Math.max(INTENSITY_MIN, Math.round(value)));
}

export function getIntensityMeta(value: number): IntensityLevelMeta {
  const safe = clampIntensity(value);
  return INTENSITY_LEVELS[safe] ?? INTENSITY_LEVELS[0];
}

export function getDefaultIntensityForMood(mood: MoodState): number {
  return mood === 'khong_ro' ? 1 : 3;
}

/**
 * Maps intensity 0..5 across a top semicircle from -90deg (left, 0) to +90deg (right, 5).
 */
export function intensityToAngle(value: number): number {
  const clamped = clampIntensity(value);
  return -90 + (clamped / INTENSITY_MAX) * 180;
}

/**
 * Maps a pointer offset (dx, dy) relative to the gauge pivot center
 * onto the nearest integer intensity 0..5.
 * Note: SVG y grows downward, so upper semicircle has dy <= 0.
 */
export function pointerToIntensity(dx: number, dy: number): number {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  if (dx === 0 && dy === 0) return 3;

  // Below the horizontal center line: clamp cleanly to nearest endpoint (0 left, 5 right)
  if (dy > 18) {
    return dx < 0 ? 0 : 5;
  }

  // Angle from left horizontal (-x, 0 -> 0) through top (0, -y -> 2.5) to right (+x, 0 -> 5).
  // Use explicit ternary to avoid IEEE-754 `-0` flipping atan2(-0, -dx) to -PI on the right endpoint.
  const up = dy >= 0 ? 0 : -dy;
  const rad = Math.atan2(up, -dx);
  const ratio = Math.min(1, Math.max(0, rad / Math.PI));
  return clampIntensity(ratio * INTENSITY_MAX);
}

export function readMoodLocalMirror(): MoodEntry[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(MOOD_LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MoodEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.mood === 'string' &&
        typeof item.createdAt === 'number'
    );
  } catch {
    return [];
  }
}

export function writeMoodLocalMirror(entries: MoodEntry[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const ordered = [...entries].sort((a, b) => b.createdAt - a.createdAt);
    window.localStorage.setItem(MOOD_LOCAL_STORAGE_KEY, JSON.stringify(ordered));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearMoodLocalMirror(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(MOOD_LOCAL_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
