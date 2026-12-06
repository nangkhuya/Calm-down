import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  formatLunarDateParen,
  getBuddhistEventForLunarDate,
  solarToVietnameseLunar,
} from '../../utils/vietnameseLunar.ts';
import { formatEntryPrimaryLabels } from '../self-care/emotionCatalog.ts';

const VI_WEEKDAYS = [
  'CHỦ NHẬT',
  'THỨ HAI',
  'THỨ BA',
  'THỨ TƯ',
  'THỨ NĂM',
  'THỨ SÁU',
  'THỨ BẢY',
] as const;

export function formatVietnameseDateLabel(date: Date): string {
  const weekday = VI_WEEKDAYS[date.getDay()] ?? 'HÔM NAY';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${weekday} · ${day}.${month}`;
}

export interface HomeDateMeta {
  solarLabel: string;
  lunarLabel: string;
  buddhistEvent: string | null;
}

export function getHomeDateMeta(date: Date): HomeDateMeta {
  const lunar = solarToVietnameseLunar(date);
  return {
    solarLabel: formatVietnameseDateLabel(date),
    lunarLabel: formatLunarDateParen(lunar),
    buddhistEvent: getBuddhistEventForLunarDate(lunar),
  };
}

import {
  GREETINGS,
  getGreetingByDate,
  getTimeSlot,
  pickGreeting,
  resolveGreetingDate,
} from './greetings.ts';

export {
  GREETINGS,
  getGreetingByDate,
  getTimeSlot,
  pickGreeting,
  resolveGreetingDate,
};

export function getHomeGreetingByHour(hour: number): string {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  const sample = new Date(2026, 0, 1, normalized, 0, 0, 0);
  const slot = getTimeSlot(sample);
  const entry = GREETINGS.find((g) => g.slot === slot);
  return entry?.primary ?? 'Đêm yên';
}

export type HeroSkyPhase = 'morning' | 'noon' | 'sunset' | 'night';

/**
 * Ánh xạ khung giờ trong ngày sang 4 cảnh nền núi trời cho HomeHeroFocusCard:
 * - morning (04:30 - 10:59): mặt trời sau núi
 * - noon    (11:00 - 14:59): mặt trời và mây trên núi
 * - sunset  (15:00 - 18:59): hoàng hôn
 * - night   (19:00 - 04:29): trăng, sao
 */
export function getHeroSkyPhase(date: Date = new Date()): HeroSkyPhase {
  const minutes = date.getHours() * 60 + date.getMinutes();
  if (minutes >= 4 * 60 + 30 && minutes < 11 * 60) {
    return 'morning';
  }
  if (minutes >= 11 * 60 && minutes < 15 * 60) {
    return 'noon';
  }
  if (minutes >= 15 * 60 && minutes < 19 * 60) {
    return 'sunset';
  }
  return 'night';
}

export interface HomeMonkGalleryItem {
  src: string;
  alt: string;
  darkInvert?: boolean;
}

export interface HomeMonkIllustration extends HomeMonkGalleryItem {
  period: 'morning' | 'noon' | 'afternoon' | 'evening' | 'night' | 'late-night';
}

export const HOME_MONK_ROTATION_INTERVAL_MS = 5 * 60 * 1000;

export const HOME_MONK_SEQUENCE: readonly HomeMonkGalleryItem[] = [
  {
    src: '/assets/monks/monk-morning.webp',
    alt: 'Chú tiểu quét lá buổi sáng',
  },
  {
    src: '/assets/monks/monk-sunrise.webp',
    alt: 'Chú tiểu đón ánh nắng bình an',
  },
  {
    src: '/assets/monks/monk-namaste.webp',
    alt: 'Chú tiểu chắp tay chào an lạc',
  },
  {
    src: '/assets/monks/monk-bench.webp',
    alt: 'Chú tiểu ngồi ghế đá ngắm mây',
  },
  {
    src: '/assets/monks/monk-lotus-walk.webp',
    alt: 'Chú tiểu bước nhẹ nâng đóa sen',
  },
  {
    src: '/assets/monks/monk-tea.webp',
    alt: 'Chú tiểu thảnh thơi rót trà',
  },
  {
    src: '/assets/monks/monk-teapot.webp',
    alt: 'Ấm trà tĩnh lặng rót vào chén',
    darkInvert: true,
  },
  {
    src: '/assets/monks/monk-read.webp',
    alt: 'Chú tiểu lặng lẽ đọc sách',
  },
  {
    src: '/assets/monks/monk-lotus-sit.webp',
    alt: 'Chú tiểu chắp tay tĩnh tọa',
  },
  {
    src: '/assets/monks/monk-saffron.webp',
    alt: 'Chú tiểu ngồi thiền trên lá sen',
  },
  {
    src: '/assets/monks/monk-meditate.webp',
    alt: 'Chú tiểu ngồi thiền bên hương trầm',
  },
  {
    src: '/assets/monks/monk-night.webp',
    alt: 'Chú tiểu nghỉ ngơi an yên',
  },
];

export function getInitialHomeMonkIndex(
  now: Date = new Date(),
  total: number = HOME_MONK_SEQUENCE.length
): number {
  if (total <= 0) return 0;
  return Math.floor(now.getTime() / HOME_MONK_ROTATION_INTERVAL_MS) % total;
}

export function getNextHomeMonkIndex(
  currentIndex: number,
  total: number = HOME_MONK_SEQUENCE.length
): number {
  if (total <= 0) return 0;
  return (((currentIndex + 1) % total) + total) % total;
}

export function getHomeMonkByIndex(index: number): HomeMonkGalleryItem {
  const total = HOME_MONK_SEQUENCE.length;
  const safeIndex = ((Math.floor(index) % total) + total) % total;
  return HOME_MONK_SEQUENCE[safeIndex] ?? HOME_MONK_SEQUENCE[0];
}

export function getHomeMonkByHour(hour: number): HomeMonkIllustration {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;

  // Sáng (05:00 - 10:59): hình 3 (quét lá)
  if (normalized >= 5 && normalized < 11) {
    return {
      src: '/assets/monks/monk-morning.webp',
      alt: 'Chú tiểu quét lá buổi sáng',
      period: 'morning',
    };
  }

  // Trưa (11:00 - 13:59): hình 1 (nghỉ trưa yên tĩnh)
  if (normalized >= 11 && normalized < 14) {
    return {
      src: '/assets/monks/monk-night.webp',
      alt: 'Chú tiểu nghỉ trưa yên bình',
      period: 'noon',
    };
  }

  // Chiều (14:00 - 17:59): hình 4 (ngồi thiền tĩnh tại)
  if (normalized >= 14 && normalized < 18) {
    return {
      src: '/assets/monks/monk-meditate.webp',
      alt: 'Chú tiểu ngồi thiền buổi chiều',
      period: 'afternoon',
    };
  }

  // Tối (18:00 - 21:59): hình 4 (ngồi thiền buổi tối)
  if (normalized >= 18 && normalized < 22) {
    return {
      src: '/assets/monks/monk-meditate.webp',
      alt: 'Chú tiểu ngồi thiền buổi tối',
      period: 'evening',
    };
  }

  // Đêm (22:00 - 23:59): hình 1 (chú tiểu gục đầu nghỉ yên)
  if (normalized >= 22) {
    return {
      src: '/assets/monks/monk-night.webp',
      alt: 'Chú tiểu nghỉ ngơi đêm yên',
      period: 'night',
    };
  }

  // Khuya (00:00 - 04:59): hình 4 (tĩnh tọa đêm khuya)
  return {
    src: '/assets/monks/monk-meditate.webp',
    alt: 'Chú tiểu tĩnh tọa đêm khuya',
    period: 'late-night',
  };
}

export function formatRelativeTimeVi(timestampMs: number, nowMs = Date.now()): string {
  const diffMs = Math.max(0, nowMs - timestampMs);
  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 1) return 'vừa xong';
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'hôm qua';
  if (diffDays < 7) return `${diffDays} ngày trước`;

  const d = new Date(timestampMs);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}`;
}

export function formatLatestCheckInLine(
  entry: EmotionCheckInEntry | null | undefined,
  nowMs = Date.now()
): string | null {
  if (!entry) return null;
  const rel = formatRelativeTimeVi(entry.timestamp, nowMs);
  const labels = formatEntryPrimaryLabels(entry).slice(0, 2);
  if (labels.length === 0) {
    return `Lần gần nhất: ${rel}`;
  }
  return `Lần gần nhất: ${rel} · ${labels.join(', ')}`;
}

export const DAILY_DHAMMAPADA_OPENED_KEY = 'antam:daily-dhammapada-opened:v1';

export function getHomeLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function hasOpenedDailyDhammapadaToday(
  now: Date = new Date(),
  storage?: Storage
): boolean {
  const targetStorage =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (!targetStorage) return false;
  try {
    return targetStorage.getItem(DAILY_DHAMMAPADA_OPENED_KEY) === getHomeLocalDateKey(now);
  } catch {
    return false;
  }
}

export function markDailyDhammapadaOpenedToday(
  now: Date = new Date(),
  storage?: Storage
): void {
  const targetStorage =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (!targetStorage) return;
  try {
    targetStorage.setItem(DAILY_DHAMMAPADA_OPENED_KEY, getHomeLocalDateKey(now));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const LAST_BREATH_PULSE_DATE_KEY = 'lastBreathPulseDate';
export const BREATH_PULSE_REPEAT: number = Infinity;

export function shouldShowBreathPulse(
  now: Date = new Date(),
  storage?: Storage
): boolean {
  const targetStorage =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (!targetStorage) return false;
  try {
    return targetStorage.getItem(LAST_BREATH_PULSE_DATE_KEY) !== getHomeLocalDateKey(now);
  } catch {
    return true;
  }
}

export function markBreathPulseClicked(
  now: Date = new Date(),
  storage?: Storage
): void {
  const targetStorage =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (!targetStorage) return;
  try {
    targetStorage.setItem(LAST_BREATH_PULSE_DATE_KEY, getHomeLocalDateKey(now));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export interface HomeGardenSummary {
  totalActive: number;
  flowerCount: number;
  weedCount: number;
  bloomingCount: number;
  summaryLine: string;
}

export function summarizeMindGardenForHome(
  plots: ReadonlyArray<{ type: 'flower' | 'weed'; stage: string } | null>
): HomeGardenSummary {
  let flowerCount = 0;
  let weedCount = 0;
  let bloomingCount = 0;

  for (const item of plots) {
    if (!item) continue;
    if (item.type === 'flower') {
      flowerCount += 1;
      if (item.stage === 'blooming' || item.stage === 'fruiting') {
        bloomingCount += 1;
      }
    } else if (item.type === 'weed') {
      weedCount += 1;
    }
  }

  const totalActive = flowerCount + weedCount;
  if (totalActive === 0) {
    return {
      totalActive: 0,
      flowerCount: 0,
      weedCount: 0,
      bloomingCount: 0,
      summaryLine: 'Nơi cất giữ cảm xúc, hạt giống an lành và dòng chảy nhật ký của bạn.',
    };
  }

  const parts: string[] = [];
  if (flowerCount > 0) {
    parts.push(`${flowerCount} mầm lành đang nuôi dưỡng`);
  }
  if (bloomingCount > 0) {
    parts.push(`${bloomingCount} đã nở rộ`);
  }
  if (weedCount > 0) {
    parts.push(`${weedCount} điều đang được nhận diện`);
  }

  return {
    totalActive,
    flowerCount,
    weedCount,
    bloomingCount,
    summaryLine: parts.join(' · '),
  };
}
