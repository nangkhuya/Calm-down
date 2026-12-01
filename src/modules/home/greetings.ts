import { solarToVietnameseLunar } from '../../utils/vietnameseLunar.ts';

export type TimeSlotId =
  | 'early-morning'
  | 'morning'
  | 'late-morning'
  | 'noon'
  | 'early-afternoon'
  | 'afternoon'
  | 'late-afternoon'
  | 'sunset'
  | 'evening'
  | 'night'
  | 'late-night'
  | 'pre-dawn';

export interface GreetingDefinition {
  slot: TimeSlotId;
  label: string;
  startMinutes: number;
  endMinutes: number;
  primary: string;
  variants: readonly string[];
}

export const GREETINGS: readonly GreetingDefinition[] = [
  {
    slot: 'early-morning',
    label: 'Sáng sớm',
    startMinutes: 4 * 60 + 30, // 04:30
    endMinutes: 6 * 60 + 59, // 06:59
    primary: 'Chào buổi sớm',
    variants: [
      'Hơi thở đầu tiên của ngày',
      'Sớm mai bình yên',
      'Chào buổi tinh mơ',
    ],
  },
  {
    slot: 'morning',
    label: 'Sáng',
    startMinutes: 7 * 60, // 07:00
    endMinutes: 9 * 60 + 29, // 09:29
    primary: 'Chào buổi sáng',
    variants: [
      'Sáng nay, bạn muốn mang theo điều gì?',
      'Ngày mới còn trong lành',
    ],
  },
  {
    slot: 'late-morning',
    label: 'Gần trưa',
    startMinutes: 9 * 60 + 30, // 09:30
    endMinutes: 10 * 60 + 59, // 10:59
    primary: 'Gần trưa rồi',
    variants: ['Nắng đã lên cao', 'Giữa buổi, dừng một nhịp'],
  },
  {
    slot: 'noon',
    label: 'Trưa',
    startMinutes: 11 * 60, // 11:00
    endMinutes: 12 * 60 + 59, // 12:59
    primary: 'Chào buổi trưa',
    variants: [
      'Đến giờ ăn rồi, ăn chậm một chút',
      'Trưa nay thân thể cần được nuôi dưỡng',
    ],
  },
  {
    slot: 'early-afternoon',
    label: 'Xế',
    startMinutes: 13 * 60, // 13:00
    endMinutes: 14 * 60 + 59, // 14:59
    primary: 'Xế trưa rồi',
    variants: [
      'Cơn mệt đầu chiều hay ghé thăm',
      'Đứng dậy, duỗi người một chút',
    ],
  },
  {
    slot: 'afternoon',
    label: 'Chiều',
    startMinutes: 15 * 60, // 15:00
    endMinutes: 16 * 60 + 59, // 16:59
    primary: 'Chào buổi chiều',
    variants: ['Chiều đã nghiêng', 'Vai, cổ, lưng đang thế nào?'],
  },
  {
    slot: 'late-afternoon',
    label: 'Chiều tà',
    startMinutes: 17 * 60, // 17:00
    endMinutes: 17 * 60 + 59, // 17:59
    primary: 'Chiều tà',
    variants: ['Nắng chiều đã nhạt', 'Ngày làm việc sắp khép lại'],
  },
  {
    slot: 'sunset',
    label: 'Hoàng hôn',
    startMinutes: 18 * 60, // 18:00
    endMinutes: 18 * 60 + 59, // 18:59
    primary: 'Hoàng hôn rồi',
    variants: ['Trời đang đổi màu', 'Một ngày sắp sang trang'],
  },
  {
    slot: 'evening',
    label: 'Tối',
    startMinutes: 19 * 60, // 19:00
    endMinutes: 21 * 60 + 29, // 21:29
    primary: 'Chào buổi tối',
    variants: ['Tối rồi, về với mình', 'Nhìn lại ngày bằng mắt hiền'],
  },
  {
    slot: 'night',
    label: 'Đêm',
    startMinutes: 21 * 60 + 30, // 21:30
    endMinutes: 23 * 60 + 29, // 23:29
    primary: 'Đêm yên',
    variants: ['Đêm xuống rồi', 'Đêm nay, buông bớt một chút'],
  },
  {
    slot: 'late-night',
    label: 'Khuya',
    startMinutes: 23 * 60 + 30, // 23:30 (qua nửa đêm)
    endMinutes: 1 * 60 + 59, // 01:59
    primary: 'Khuya rồi',
    variants: ['Khuya rồi, thân đang cần nghỉ', 'Đêm sâu, thở chậm thôi'],
  },
  {
    slot: 'pre-dawn',
    label: 'Cuối khuya',
    startMinutes: 2 * 60, // 02:00
    endMinutes: 4 * 60 + 29, // 04:29
    primary: 'Cuối khuya, trời sắp sáng',
    variants: ['Canh khuya, bạn không một mình', 'Đêm rồi cũng qua'],
  },
] as const;

export const LUNAR_SPECIAL_GREETINGS = {
  day1: 'Mùng một, khởi đầu mới',
  day15: 'Rằm rồi, trăng tròn',
} as const;

export const LUNAR_SPECIAL_SLOTS: ReadonlySet<TimeSlotId> = new Set<TimeSlotId>([
  'morning',
  'evening',
  'night',
]);

const GREETING_BY_SLOT = new Map<TimeSlotId, GreetingDefinition>(
  GREETINGS.map((entry) => [entry.slot, entry])
);

function minutesInRange(minutes: number, startMinutes: number, endMinutes: number): boolean {
  if (startMinutes <= endMinutes) {
    return minutes >= startMinutes && minutes <= endMinutes;
  }
  // Crosses midnight (e.g., 23:30 -> 01:59)
  return minutes >= startMinutes || minutes <= endMinutes;
}

export function getTimeSlot(date: Date): TimeSlotId {
  const minutes = date.getHours() * 60 + date.getMinutes();
  for (const entry of GREETINGS) {
    if (minutesInRange(minutes, entry.startMinutes, entry.endMinutes)) {
      return entry.slot;
    }
  }
  return 'night';
}

function hashSeedToUnitFloat(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Murmur3 32-bit finalizer for uniform distribution across consecutive dates
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function formatLocalDateSeed(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function pickGreeting(slot: TimeSlotId, date: Date): string {
  const entry = GREETING_BY_SLOT.get(slot) ?? GREETINGS[0];
  const roll = hashSeedToUnitFloat(`${formatLocalDateSeed(date)}:${slot}`);

  if (roll < 0.5) {
    return entry.primary;
  }

  if (LUNAR_SPECIAL_SLOTS.has(slot)) {
    const lunar = solarToVietnameseLunar(date);
    const special =
      lunar.day === 1
        ? LUNAR_SPECIAL_GREETINGS.day1
        : lunar.day === 15
          ? LUNAR_SPECIAL_GREETINGS.day15
          : null;

    if (special) {
      // ~50% primary, ~40% lunar special greeting (replaces regular variants), ~10% regular variants
      if (roll < 0.9) {
        return special;
      }
      if (entry.variants.length > 0) {
        const variantRatio = (roll - 0.9) / 0.1;
        const idx = Math.min(
          entry.variants.length - 1,
          Math.floor(variantRatio * entry.variants.length)
        );
        return entry.variants[idx] ?? entry.primary;
      }
    }
  }

  if (entry.variants.length === 0) {
    return entry.primary;
  }

  const variantRatio = (roll - 0.5) / 0.5;
  const idx = Math.min(
    entry.variants.length - 1,
    Math.floor(variantRatio * entry.variants.length)
  );
  return entry.variants[idx] ?? entry.primary;
}

/**
 * Cho phép kiểm thử từng khung giờ bằng tham số URL `?hour=HH:MM` (hoặc `?hour=H:MM`).
 */
export function resolveGreetingDate(baseDate: Date, search?: string): Date {
  const rawSearch =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';

  if (!rawSearch) return baseDate;

  try {
    const params = new URLSearchParams(rawSearch);
    const hourParam = params.get('hour');
    if (!hourParam) return baseDate;

    const match = /^(\d{1,2}):(\d{2})$/.exec(hourParam.trim());
    if (!match) return baseDate;

    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (
      !Number.isInteger(hour) ||
      !Number.isInteger(minute) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      return baseDate;
    }

    const simulated = new Date(baseDate.getTime());
    simulated.setHours(hour, minute, 0, 0);
    return simulated;
  } catch {
    return baseDate;
  }
}

export function getGreetingByDate(date: Date, search?: string): string {
  const resolved = resolveGreetingDate(date, search);
  const slot = getTimeSlot(resolved);
  return pickGreeting(slot, resolved);
}
