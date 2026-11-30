import type { BehavioralTaskEntry } from '../../../types/selfCare.ts';

export interface MoodBoostInsight {
  title: string;
  count: number;
  avgPredictedEnjoyment: number;
  avgActualEnjoyment: number;
  avgActualMastery: number;
  enjoymentLift: number;
}

export function getWeekStartTimestamp(now: Date = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const jsDay = d.getDay(); // 0=Sun..6=Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  d.setDate(d.getDate() + diffToMonday);
  return d.getTime();
}

export function countCompletedThisWeek(
  tasks: BehavioralTaskEntry[],
  now: Date = new Date()
): number {
  const weekStart = getWeekStartTimestamp(now);
  return tasks.filter(
    (t) => t.status === 'completed' && (t.completedAt ?? t.updatedAt) >= weekStart
  ).length;
}

/**
 * Chỉ mô tả dữ liệu: tổng hợp các việc đã làm kèm mức Vui và Thành tựu thực tế,
 * sắp xếp theo mức độ nâng tâm trạng thực tế cao nhất.
 */
export function computeMoodBoostInsights(
  tasks: BehavioralTaskEntry[]
): MoodBoostInsight[] {
  const completed = tasks.filter(
    (t) =>
      t.status === 'completed' &&
      typeof t.actualEnjoyment === 'number' &&
      typeof t.actualMastery === 'number'
  );
  if (completed.length === 0) return [];

  const grouped = new Map<string, BehavioralTaskEntry[]>();
  for (const t of completed) {
    const key = t.title.trim();
    const list = grouped.get(key) ?? [];
    list.push(t);
    grouped.set(key, list);
  }

  const insights: MoodBoostInsight[] = [];
  for (const [title, list] of grouped.entries()) {
    const count = list.length;
    const avgPredictedEnjoyment =
      Math.round(
        (list.reduce((s, item) => s + item.predictedEnjoyment, 0) / count) * 10
      ) / 10;
    const avgActualEnjoyment =
      Math.round(
        (list.reduce((s, item) => s + (item.actualEnjoyment ?? 0), 0) / count) * 10
      ) / 10;
    const avgActualMastery =
      Math.round(
        (list.reduce((s, item) => s + (item.actualMastery ?? 0), 0) / count) * 10
      ) / 10;
    const enjoymentLift =
      Math.round((avgActualEnjoyment - avgPredictedEnjoyment) * 10) / 10;

    insights.push({
      title,
      count,
      avgPredictedEnjoyment,
      avgActualEnjoyment,
      avgActualMastery,
      enjoymentLift,
    });
  }

  insights.sort((a, b) => {
    const scoreA = a.avgActualEnjoyment + a.avgActualMastery;
    const scoreB = b.avgActualEnjoyment + b.avgActualMastery;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.enjoymentLift - a.enjoymentLift;
  });

  return insights;
}
