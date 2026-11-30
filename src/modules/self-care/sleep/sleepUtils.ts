import type { EmotionCheckInEntry, SleepLogEntry } from '../../../types/selfCare.ts';

export function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateSleepDurationHours(bedtime: string, wakeTime: string): number {
  const [bH, bM] = bedtime.split(':').map(Number);
  const [wH, wM] = wakeTime.split(':').map(Number);
  if (
    !Number.isFinite(bH) ||
    !Number.isFinite(bM) ||
    !Number.isFinite(wH) ||
    !Number.isFinite(wM)
  ) {
    return 7;
  }
  const bedMinutes = bH * 60 + bM;
  let wakeMinutes = wH * 60 + wM;
  if (wakeMinutes <= bedMinutes) {
    wakeMinutes += 24 * 60;
  }
  const diffHours = (wakeMinutes - bedMinutes) / 60;
  return Math.max(0, Math.min(24, Math.round(diffHours * 4) / 4));
}

export interface MergedSleepDayPoint {
  dateKey: string;
  label: string;
  durationHours: number | null;
  quality: number | null; // 1 - 5
  source: 'sleep_diary' | 'checkin' | 'none';
  factors: string[];
}

export function buildMergedSleepSeries(
  sleepLogs: SleepLogEntry[],
  checkIns: EmotionCheckInEntry[],
  rangeDays: 14 | 30,
  referenceDate: Date = new Date()
): MergedSleepDayPoint[] {
  const diaryByDay = new Map<string, SleepLogEntry>();
  for (const log of sleepLogs) {
    const prev = diaryByDay.get(log.dateKey);
    if (!prev || log.updatedAt > prev.updatedAt) {
      diaryByDay.set(log.dateKey, log);
    }
  }

  const checkInByDay = new Map<string, EmotionCheckInEntry>();
  for (const ci of checkIns) {
    const dk = toLocalDateKey(ci.timestamp);
    const prev = checkInByDay.get(dk);
    if (!prev || ci.timestamp > prev.timestamp) {
      checkInByDay.set(dk, ci);
    }
  }

  const points: MergedSleepDayPoint[] = [];
  for (let offset = rangeDays - 1; offset >= 0; offset -= 1) {
    const d = new Date(referenceDate);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const dateKey = toLocalDateKey(d.getTime());
    const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

    const diary = diaryByDay.get(dateKey);
    if (diary) {
      points.push({
        dateKey,
        label,
        durationHours: diary.durationHours,
        quality: diary.quality,
        source: 'sleep_diary',
        factors: diary.factors,
      });
      continue;
    }

    const ci = checkInByDay.get(dateKey);
    if (ci && typeof ci.sleepHours === 'number') {
      points.push({
        dateKey,
        label,
        durationHours: ci.sleepHours,
        quality: ci.sleepQuality,
        source: 'checkin',
        factors: [],
      });
      continue;
    }

    points.push({
      dateKey,
      label,
      durationHours: null,
      quality: null,
      source: 'none',
      factors: [],
    });
  }

  return points;
}

export interface SleepDescriptiveSummary {
  loggedDays: number;
  fromDiaryCount: number;
  fromCheckInCount: number;
  avgDurationHours: number | null;
  avgQuality: number | null;
  topFactors: Array<{ label: string; count: number }>;
}

export function summarizeMergedSleepSeries(
  points: MergedSleepDayPoint[]
): SleepDescriptiveSummary {
  const valid = points.filter((p) => p.durationHours !== null && p.quality !== null);
  const fromDiaryCount = valid.filter((p) => p.source === 'sleep_diary').length;
  const fromCheckInCount = valid.filter((p) => p.source === 'checkin').length;

  const avgDurationHours =
    valid.length > 0
      ? Math.round(
          (valid.reduce((sum, p) => sum + (p.durationHours ?? 0), 0) / valid.length) * 10
        ) / 10
      : null;

  const avgQuality =
    valid.length > 0
      ? Math.round((valid.reduce((sum, p) => sum + (p.quality ?? 0), 0) / valid.length) * 10) / 10
      : null;

  const factorCounts = new Map<string, number>();
  for (const p of valid) {
    for (const f of p.factors) {
      factorCounts.set(f, (factorCounts.get(f) ?? 0) + 1);
    }
  }
  const topFactors = Array.from(factorCounts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    loggedDays: valid.length,
    fromDiaryCount,
    fromCheckInCount,
    avgDurationHours,
    avgQuality,
    topFactors,
  };
}
