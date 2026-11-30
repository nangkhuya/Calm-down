import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Edit3, FileText, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog.tsx';
import { deleteThoughtRecord } from '../../../services/storage/therapyStorage.ts';
import type { ThoughtRecordEntry } from '../../../types/selfCare.ts';
import { getEmotionLabel } from '../trendsUtils.ts';
import { getCognitiveTrapById } from './cognitiveTrapsData.ts';

interface ThoughtRecordHistoryViewProps {
  records: ThoughtRecordEntry[];
  onRecordsChange: (next: ThoughtRecordEntry[]) => void;
  onEditOrResume: (record: ThoughtRecordEntry) => void;
  onStartNew: () => void;
}

export const ThoughtRecordHistoryView: React.FC<ThoughtRecordHistoryViewProps> = ({
  records,
  onRecordsChange,
  onEditOrResume,
  onStartNew,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<ThoughtRecordEntry | null>(null);

  const drafts = records.filter((r) => r.status === 'draft');
  const completed = records.filter((r) => r.status === 'completed');

  const formatDate = (ts: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    await deleteThoughtRecord(recordToDelete.id);
    onRecordsChange(records.filter((r) => r.id !== recordToDelete.id));
    setRecordToDelete(null);
  };

  if (records.length === 0) {
    return (
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-canvas)] text-[var(--accent-primary)]">
          <FileText className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          Chưa có ghi chép gỡ rối suy nghĩ nào
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
          Khi có một suy nghĩ làm bạn bận lòng, bạn có thể viết từng bước theo nhịp riêng, lưu nháp giữa chừng nếu cần, và quay lại bất kỳ lúc nào.
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={onStartNew}
            className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Bắt đầu ghi chép mới
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Drafts Section */}
      {drafts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Bản nháp đang viết dở
            </h2>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              {drafts.length} bản nháp
            </span>
          </div>
          <div className="space-y-3">
            {drafts.map((draft) => {
              const hotThought = draft.automaticThoughts.find((t) => t.isHot) ?? draft.automaticThoughts[0];
              return (
                <article
                  key={draft.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface)] p-5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-lg bg-[var(--accent-primary)]/15 px-2.5 py-0.5 font-medium text-[var(--accent-primary)]">
                        Bản nháp · Bước {draft.currentStep}/7
                      </span>
                      <span className="font-mono-tabular text-[var(--text-muted)]">
                        Cập nhật {formatDate(draft.updatedAt)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {draft.situation || hotThought?.text || 'Ghi chép chưa đặt tiêu đề'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEditOrResume(draft)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tiếp tục viết</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecordToDelete(draft)}
                      aria-label="Xóa bản nháp"
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 py-2 text-xs text-seal-text hover:bg-[var(--seal-tint)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Completed Records Section */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
            Lịch sử đã hoàn tất
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {completed.length} bản ghi
          </span>
        </div>

        {completed.length === 0 ? (
          <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
            Bạn chưa hoàn tất bản ghi nào (hiện chỉ có bản nháp ở trên).
          </div>
        ) : (
          <div className="space-y-3">
            {completed.map((rec) => {
              const expanded = expandedId === rec.id;
              const hotThought =
                rec.automaticThoughts.find((t) => t.isHot) ?? rec.automaticThoughts[0];
              const emotionDelta = rec.emotionIntensityAfter - rec.emotionIntensityBefore;
              const beliefDelta = rec.beliefAfter - rec.beliefBefore;

              return (
                <article
                  key={rec.id}
                  className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="font-mono-tabular">{formatDate(rec.timestamp)}</span>
                        {rec.emotions.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{rec.emotions.map(getEmotionLabel).join(', ')}</span>
                          </>
                        )}
                      </div>

                      <h3 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                        {rec.situation || '(Chưa ghi tình huống)'}
                      </h3>

                      {hotThought && (
                        <p className="text-xs text-[var(--text-secondary)]">
                          Suy nghĩ nóng nhất: “{hotThought.text}”
                        </p>
                      )}

                      {/* Before / After Change Badges */}
                      <div className="flex flex-wrap gap-2 pt-1 text-xs">
                        <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono-tabular text-[var(--text-primary)]">
                          Cảm xúc: {rec.emotionIntensityBefore}/10 → {rec.emotionIntensityAfter}/10
                          {emotionDelta !== 0
                            ? ` (${emotionDelta > 0 ? `+${emotionDelta}` : emotionDelta})`
                            : ''}
                        </span>
                        <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono-tabular text-[var(--text-primary)]">
                          Mức tin: {rec.beliefBefore}% → {rec.beliefAfter}%
                          {beliefDelta !== 0
                            ? ` (${beliefDelta > 0 ? `+${beliefDelta}%` : `${beliefDelta}%`})`
                            : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setExpandedId(expanded ? null : rec.id)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
                      >
                        {expanded ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Thu gọn</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Xem lại</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditOrResume(rec)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecordToDelete(rec)}
                        aria-label="Xóa ghi chép suy nghĩ"
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 py-2 text-xs text-seal-text hover:bg-[var(--seal-tint)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-5 space-y-4 border-t border-[var(--border-hairline)] pt-4 text-sm">
                      {rec.automaticThoughts.length > 0 && (
                        <div>
                          <div className="text-xs font-medium text-[var(--text-muted)]">
                            Các suy nghĩ tự động
                          </div>
                          <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-primary)]">
                            {rec.automaticThoughts.map((t) => (
                              <li key={t.id} className="flex items-start gap-2">
                                <span aria-hidden="true">·</span>
                                <span>
                                  {t.text}{' '}
                                  {t.isHot && (
                                    <span className="rounded bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
                                      Suy nghĩ nóng nhất
                                    </span>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {rec.cognitiveTrapIds.length > 0 && (
                        <div>
                          <div className="text-xs font-medium text-[var(--text-muted)]">
                            Thẻ bẫy tư duy bạn tự gắn
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {rec.cognitiveTrapIds.map((trapId) => {
                              const trap = getCognitiveTrapById(trapId);
                              return (
                                <span
                                  key={trapId}
                                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                                >
                                  {trap?.name ?? trapId}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                          <div className="text-xs font-medium text-[var(--text-muted)]">
                            Bằng chứng ủng hộ
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-primary)]">
                            {rec.evidenceFor || 'Chưa ghi'}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                          <div className="text-xs font-medium text-[var(--text-muted)]">
                            Bằng chứng phản bác
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-primary)]">
                            {rec.evidenceAgainst || 'Chưa ghi'}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] p-4">
                        <div className="text-xs font-medium text-[var(--accent-primary)]">
                          Suy nghĩ cân bằng hơn
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                          {rec.balancedThought || 'Chưa ghi'}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(recordToDelete)}
        title="Xóa ghi chép này?"
        description="Bản ghi suy nghĩ sẽ bị xóa khỏi thiết bị của bạn."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setRecordToDelete(null)}
      />
    </div>
  );
};
