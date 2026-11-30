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

export function getHomeGreetingByHour(hour: number): string {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 11) return 'Chào buổi sáng';
  if (normalized >= 11 && normalized < 14) return 'Chào buổi trưa';
  if (normalized >= 14 && normalized < 18) return 'Buổi chiều an lành';
  if (normalized >= 18 && normalized < 22) return 'Chào buổi tối';
  return 'Đêm yên';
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
