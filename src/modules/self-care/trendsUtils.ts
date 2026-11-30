import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  getEmotionLabel as getCatalogEmotionLabel,
  getPracticeStateLabel,
  normalizeEntry,
} from './emotionCatalog.ts';

export type TrendRange = 'week' | 'month';

export interface DailySeriesPoint {
  dateKey: string;
  label: string;
  shortLabel: string;
  avgIntensity: number | null;
  count: number;
}

export interface HeatmapCell {
  dateKey: string | null;
  dayNumber: number | null;
  count: number;
  avgIntensity: number | null;
  level: 0 | 1 | 2 | 3;
}

export interface RankedItem {
  id: string;
  label: string;
  count: number;
}

export interface DescriptiveStats {
  totalEntries: number;
  avgIntensity: number | null;
  topEmotions: RankedItem[];
  topPracticeStates: RankedItem[];
  topContexts: RankedItem[];
  avgSleepHours: number | null;
  avgSleepQuality: number | null;
  sleepObservation: string;
}

export function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(base: Date, offset: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + offset);
  return copy;
}

export function getEmotionLabel(emotionId: string): string {
  return getCatalogEmotionLabel(emotionId);
}

export function buildDailySeries(
  entries: EmotionCheckInEntry[],
  range: TrendRange,
  nowMs = Date.now()
): DailySeriesPoint[] {
  const daysCount = range === 'week' ? 7 : 30;
  const endDate = new Date(nowMs);
  const grouped = new Map<string, number[]>();

  for (const entry of entries) {
    const key = toLocalDateKey(entry.timestamp);
    const list = grouped.get(key) ?? [];
    list.push(entry.intensity);
    grouped.set(key, list);
  }

  const points: DailySeriesPoint[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = addDays(endDate, -i);
    const dateKey = toLocalDateKey(d.getTime());
    const vals = grouped.get(dateKey) ?? [];
    const avg =
      vals.length > 0
        ? Math.round((vals.reduce((sum, n) => sum + n, 0) / vals.length) * 10) / 10
        : null;

    const shortLabel = `${d.getDate()}/${d.getMonth() + 1}`;
    const label = new Intl.DateTimeFormat('vi-VN', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    }).format(d);

    points.push({
      dateKey,
      label,
      shortLabel,
      avgIntensity: avg,
      count: vals.length,
    });
  }

  return points;
}

export function buildMonthlyHeatmap(
  entries: EmotionCheckInEntry[],
  year: number,
  monthZeroIndexed: number
): HeatmapCell[] {
  const grouped = new Map<string, number[]>();
  for (const entry of entries) {
    const key = toLocalDateKey(entry.timestamp);
    const list = grouped.get(key) ?? [];
    list.push(entry.intensity);
    grouped.set(key, list);
  }

  const firstDay = new Date(year, monthZeroIndexed, 1);
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  // Monday-first offset (Mon=0 ... Sun=6)
  const leadingEmpty = (firstDay.getDay() + 6) % 7;

  const cells: HeatmapCell[] = [];
  for (let i = 0; i < leadingEmpty; i++) {
    cells.push({
      dateKey: null,
      dayNumber: null,
      count: 0,
      avgIntensity: null,
      level: 0,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey = `${year}-${String(monthZeroIndexed + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const vals = grouped.get(dateKey) ?? [];
    const avg =
      vals.length > 0
        ? Math.round((vals.reduce((sum, n) => sum + n, 0) / vals.length) * 10) / 10
        : null;

    let level: 0 | 1 | 2 | 3 = 0;
    if (avg !== null) {
      if (avg <= 3.5) level = 1;
      else if (avg <= 6.5) level = 2;
      else level = 3;
    }

    cells.push({
      dateKey,
      dayNumber: day,
      count: vals.length,
      avgIntensity: avg,
      level,
    });
  }

  return cells;
}

export function filterEntriesByRange(
  entries: EmotionCheckInEntry[],
  range: TrendRange,
  nowMs = Date.now()
): EmotionCheckInEntry[] {
  const daysCount = range === 'week' ? 7 : 30;
  const startDate = addDays(new Date(nowMs), -(daysCount - 1));
  const startMs = startDate.getTime();
  return entries.filter((entry) => entry.timestamp >= startMs);
}

export function computeDescriptiveStats(entries: EmotionCheckInEntry[]): DescriptiveStats {
  if (entries.length === 0) {
    return {
      totalEntries: 0,
      avgIntensity: null,
      topEmotions: [],
      topPracticeStates: [],
      topContexts: [],
      avgSleepHours: null,
      avgSleepQuality: null,
      sleepObservation:
        'Chưa có đủ dữ liệu trong khoảng thời gian này để mô tả giấc ngủ và tâm trạng.',
    };
  }

  const emotionCounts = new Map<string, number>();
  const practiceCounts = new Map<string, number>();
  const contextCounts = new Map<string, number>();
  let intensitySum = 0;
  let sleepHoursSum = 0;
  let sleepQualitySum = 0;

  const restGroup: number[] = [];
  const shorterSleepGroup: number[] = [];

  for (const rawEntry of entries) {
    const entry = normalizeEntry(rawEntry as EmotionCheckInEntry & Record<string, unknown>);
    intensitySum += entry.intensity;
    sleepHoursSum += entry.sleepHours;
    sleepQualitySum += entry.sleepQuality;

    if (entry.sleepHours >= 7) {
      restGroup.push(entry.intensity);
    } else {
      shorterSleepGroup.push(entry.intensity);
    }

    for (const emotionId of entry.emotions) {
      emotionCounts.set(emotionId, (emotionCounts.get(emotionId) ?? 0) + 1);
    }

    for (const practiceItem of entry.practice ?? []) {
      practiceCounts.set(practiceItem.id, (practiceCounts.get(practiceItem.id) ?? 0) + 1);
    }

    for (const ctx of entry.contexts) {
      contextCounts.set(ctx, (contextCounts.get(ctx) ?? 0) + 1);
    }
  }

  const topEmotions: RankedItem[] = Array.from(emotionCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id, count]) => ({ id, label: getEmotionLabel(id), count }));

  const topPracticeStates: RankedItem[] = Array.from(practiceCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id, count]) => ({ id, label: getPracticeStateLabel(id, false), count }));

  const topContexts: RankedItem[] = Array.from(contextCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([label, count]) => ({ id: label, label, count }));

  const avgIntensity = Math.round((intensitySum / entries.length) * 10) / 10;
  const avgSleepHours = Math.round((sleepHoursSum / entries.length) * 10) / 10;
  const avgSleepQuality = Math.round((sleepQualitySum / entries.length) * 10) / 10;

  let sleepObservation = `Trong ${entries.length} lượt ghi nhận, thời lượng ngủ ghi nhận trung bình là ${avgSleepHours} giờ với chất lượng trung bình ${avgSleepQuality}/5.`;

  if (restGroup.length > 0 && shorterSleepGroup.length > 0) {
    const avgRest =
      Math.round((restGroup.reduce((a, b) => a + b, 0) / restGroup.length) * 10) / 10;
    const avgShort =
      Math.round(
        (shorterSleepGroup.reduce((a, b) => a + b, 0) / shorterSleepGroup.length) * 10
      ) / 10;
    sleepObservation = `Theo số liệu đã ghi: ở ${restGroup.length} lượt có giấc ngủ từ 7 giờ trở lên, cường độ cảm xúc trung bình là ${avgRest}/10; ở ${shorterSleepGroup.length} lượt ngủ dưới 7 giờ, cường độ trung bình là ${avgShort}/10. Đây chỉ là mô tả dữ liệu ghi nhận, không kết luận nguyên nhân.`;
  }

  return {
    totalEntries: entries.length,
    avgIntensity,
    topEmotions,
    topPracticeStates,
    topContexts,
    avgSleepHours,
    avgSleepQuality,
    sleepObservation,
  };
}
