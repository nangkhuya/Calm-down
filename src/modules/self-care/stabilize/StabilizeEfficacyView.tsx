import React, { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog.tsx';
import { deleteStabilizeSession } from '../../../services/storage/therapyStorage.ts';
import type { StabilizeSessionEntry } from '../../../types/selfCare.ts';
import { computeStabilizeEfficacy } from './stabilizeEfficacyUtils.ts';

interface StabilizeEfficacyViewProps {
  sessions: StabilizeSessionEntry[];
  onSessionsChange: (next: StabilizeSessionEntry[]) => void;
  onStartExercise: () => void;
}

export const StabilizeEfficacyView: React.FC<StabilizeEfficacyViewProps> = ({
  sessions,
  onSessionsChange,
  onStartExercise,
}) => {
  const [sessionToDelete, setSessionToDelete] = useState<StabilizeSessionEntry | null>(null);
  const report = useMemo(() => computeStabilizeEfficacy(sessions), [sessions]);

  const formatDate = (ts: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));

  const formatDuration = (secs: number) => {
    if (secs < 60) return `${secs} giây`;
    const mins = Math.round((secs / 60) * 10) / 10;
    return `${mins} phút`;
  };

  const handleConfirmDelete = async () => {
    if (!sessionToDelete) return;
    await deleteStabilizeSession(sessionToDelete.id);
    onSessionsChange(sessions.filter((item) => item.id !== sessionToDelete.id));
    setSessionToDelete(null);
  };

  if (sessions.length === 0) {
    return (
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          Chưa có dữ liệu hiệu quả bài tập
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
          {report.descriptiveSummary}
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={onStartExercise}
            className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Chọn một bài ổn định
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Descriptive Summary Card */}
      <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
        <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          Tổng hợp theo trải nghiệm của bạn
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {report.descriptiveSummary}
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {report.summaries.map((item) => (
            <div
              key={item.exerciseId}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-medium text-[var(--text-primary)]">
                  {item.exerciseTitle}
                </h3>
                <span className="font-mono-tabular shrink-0 text-xs text-[var(--text-muted)]">
                  {item.count} lần
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-baseline gap-3 text-xs">
                <span className="text-[var(--text-secondary)]">
                  Trước:{' '}
                  <strong className="font-mono-tabular text-[var(--text-primary)]">
                    {item.avgBefore}/10
                  </strong>
                </span>
                <span aria-hidden="true">→</span>
                <span className="text-[var(--text-secondary)]">
                  Sau:{' '}
                  <strong className="font-mono-tabular text-[var(--text-primary)]">
                    {item.avgAfter}/10
                  </strong>
                </span>
                <span className="font-mono-tabular font-semibold text-[var(--accent-primary)]">
                  {item.avgRelief > 0
                    ? `Dịu -${item.avgRelief} điểm`
                    : item.avgRelief === 0
                      ? 'Giữ nguyên'
                      : `Tăng +${Math.abs(item.avgRelief)} điểm`}
                </span>
              </div>

              <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                Số lần mức sau thấp hơn mức trước: {item.easedSessionsCount}/{item.count}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Session History List */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
            Lịch sử các lượt đã tập
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {sessions.length} lượt
          </span>
        </div>

        <div className="divide-y divide-[var(--border-hairline)] rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {sessions.map((s) => (
            <article
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 p-5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium text-[var(--text-primary)]">
                    {s.exerciseTitle}
                  </span>
                  <span className="font-mono-tabular text-xs text-[var(--accent-primary)]">
                    {s.distressBefore}/10 → {s.distressAfter}/10
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span>{formatDate(s.timestamp)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDuration(s.durationSeconds)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSessionToDelete(s)}
                aria-label={`Xóa lượt tập ${s.exerciseTitle}`}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 py-2 text-xs text-seal-text hover:bg-[var(--seal-tint)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa</span>
              </button>
            </article>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(sessionToDelete)}
        title="Xóa lượt tập này?"
        description="Bản ghi sẽ được xóa khỏi thiết bị của bạn."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setSessionToDelete(null)}
      />
    </div>
  );
};
