import type {
  StabilizeExerciseId,
  StabilizeSessionEntry,
} from '../../../types/selfCare.ts';
import { STABILIZE_EXERCISES } from './stabilizeData.ts';

export interface ExerciseEfficacySummary {
  exerciseId: StabilizeExerciseId;
  exerciseTitle: string;
  count: number;
  avgBefore: number;
  avgAfter: number;
  avgRelief: number; // before - after (positive means intensity eased)
  easedSessionsCount: number;
}

export interface OverallEfficacyReport {
  totalSessions: number;
  summaries: ExerciseEfficacySummary[];
  mostHelpful: ExerciseEfficacySummary | null;
  descriptiveSummary: string;
}

export function computeStabilizeEfficacy(
  sessions: StabilizeSessionEntry[]
): OverallEfficacyReport {
  if (sessions.length === 0) {
    return {
      totalSessions: 0,
      summaries: [],
      mostHelpful: null,
      descriptiveSummary:
        'Chưa có buổi tập nào được lưu trên thiết bị. Sau khi bạn hoàn tất một bài ổn định, số liệu trước/sau sẽ hiện tại đây.',
    };
  }

  const grouped = new Map<StabilizeExerciseId, StabilizeSessionEntry[]>();
  for (const s of sessions) {
    const arr = grouped.get(s.exerciseId) ?? [];
    arr.push(s);
    grouped.set(s.exerciseId, arr);
  }

  const summaries: ExerciseEfficacySummary[] = [];

  for (const [exerciseId, list] of grouped.entries()) {
    const metaTitle =
      STABILIZE_EXERCISES.find((ex) => ex.id === exerciseId)?.title ||
      list[0].exerciseTitle;
    const count = list.length;
    const avgBefore =
      Math.round((list.reduce((sum, item) => sum + item.distressBefore, 0) / count) * 10) /
      10;
    const avgAfter =
      Math.round((list.reduce((sum, item) => sum + item.distressAfter, 0) / count) * 10) /
      10;
    const avgRelief = Math.round((avgBefore - avgAfter) * 10) / 10;
    const easedSessionsCount = list.filter(
      (item) => item.distressAfter < item.distressBefore
    ).length;

    summaries.push({
      exerciseId,
      exerciseTitle: metaTitle,
      count,
      avgBefore,
      avgAfter,
      avgRelief,
      easedSessionsCount,
    });
  }

  summaries.sort((a, b) => {
    if (b.avgRelief !== a.avgRelief) return b.avgRelief - a.avgRelief;
    return b.count - a.count;
  });

  const best = summaries[0] ?? null;
  let descriptiveSummary = `Bạn đã ghi nhận ${sessions.length} lượt tập ổn định trên thiết bị.`;
  if (best && best.avgRelief > 0) {
    descriptiveSummary = `Theo ${sessions.length} lượt bạn đã lưu, bài "${best.exerciseTitle}" thường đi kèm mức dịu xuống trung bình ${best.avgRelief} điểm (từ ${best.avgBefore}/10 xuống ${best.avgAfter}/10 qua ${best.count} lượt). Đây là số liệu mô tả cá nhân, không phải đánh giá đúng sai.`;
  } else if (best) {
    descriptiveSummary = `Theo ${sessions.length} lượt bạn đã lưu, mức khó chịu sau khi tập gần như tương đương trước khi tập. Bạn có thể thử thêm các bài khác để quan sát bài nào hợp nhịp với mình hơn.`;
  }

  return {
    totalSessions: sessions.length,
    summaries,
    mostHelpful: best && best.avgRelief > 0 ? best : null,
    descriptiveSummary,
  };
}
