import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpenText, Plus, Trash2, X } from 'lucide-react';
import {
  addJournalEntry,
  deleteJournalEntry,
  filterJournalEntriesByTime,
  formatJournalTime,
  groupJournalEntriesByDay,
  JOURNAL_EMOTION_OPTIONS,
  listJournalEntries,
  MINDFULNESS_JOURNAL_UPDATED_EVENT,
  type JournalEmotionId,
  type JournalEmotionTone,
  type JournalTimeFilter,
  type MindfulnessJournalEntry,
} from '../../services/storage/mindfulnessJournalStorage.ts';

const TIME_FILTER_OPTIONS: ReadonlyArray<{ id: JournalTimeFilter; label: string }> = [
  { id: 'day', label: 'Ngày' },
  { id: 'week', label: 'Tuần' },
  { id: 'month', label: 'Tháng' },
];

function getEmotionTextToneClass(tone: JournalEmotionTone): string {
  if (tone === 'positive') {
    return 'text-[#2F6E49] dark:text-[#8CC6A3]';
  }
  if (tone === 'challenging') {
    return 'text-[#C85A3F] dark:text-[#F0947B]';
  }
  return 'text-ink-soft';
}

function getChipToneClasses(tone: JournalEmotionTone, selected: boolean): string {
  if (!selected) {
    return 'border-hairline bg-paper/70 text-ink-soft hover:border-sage/40 hover:text-ink';
  }
  if (tone === 'positive') {
    return 'border-[#2F6E49]/45 bg-[#E6F0EA] text-[#2F6E49] dark:border-[#8CC6A3]/45 dark:bg-[#2F6E49]/25 dark:text-[#8CC6A3]';
  }
  if (tone === 'challenging') {
    return 'border-[#C85A3F]/45 bg-[#F8E7E2] text-[#C85A3F] dark:border-[#F0947B]/45 dark:bg-[#C85A3F]/25 dark:text-[#F0947B]';
  }
  return 'border-ink/35 bg-mist/60 text-ink';
}

export const MindfulnessJournalCard: React.FC = () => {
  const [entries, setEntries] = useState<MindfulnessJournalEntry[]>(() => listJournalEntries());
  const [timeFilter, setTimeFilter] = useState<JournalTimeFilter>('week');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [emotionId, setEmotionId] = useState<JournalEmotionId>('binh_yen');
  const [note, setNote] = useState('');

  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);

  const refreshEntries = useCallback(() => {
    setEntries(listJournalEntries());
  }, []);

  useEffect(() => {
    const handleUpdate = () => refreshEntries();
    window.addEventListener(MINDFULNESS_JOURNAL_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(MINDFULNESS_JOURNAL_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [refreshEntries]);

  useEffect(() => {
    if (!composeOpen) return;
    const focusTimer = window.setTimeout(() => {
      noteInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(focusTimer);
  }, [composeOpen]);

  const filteredEntries = useMemo(
    () => filterJournalEntriesByTime(entries, timeFilter),
    [entries, timeFilter]
  );

  const dayGroups = useMemo(
    () => groupJournalEntriesByDay(filteredEntries),
    [filteredEntries]
  );

  const todayHeaderDate = useMemo(() => {
    const now = new Date();
    return `${now.getDate()} thg ${now.getMonth() + 1}`;
  }, []);

  const handleQuickAdd = (event: React.FormEvent) => {
    event.preventDefault();
    const created = addJournalEntry({
      emotionId,
      note,
    });
    setNote('');
    setComposeOpen(false);
    setSelectedEntryId(created.id);
    refreshEntries();
  };

  const handleDelete = (id: string) => {
    const updated = deleteJournalEntry(id);
    setEntries(updated);
    if (selectedEntryId === id) {
      setSelectedEntryId(null);
    }
  };

  return (
    <section
      id="mindfulness-journal"
      aria-labelledby="mindfulness-journal-heading"
      className="zen-card relative overflow-hidden p-5 sm:p-8"
    >
      {/* Header kiểu trang nhật ký tối giản + bộ lọc Ngày / Tuần / Tháng */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <p className="text-xs font-medium tracking-wide text-ink-faint">
            <span>{todayHeaderDate}</span>
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            <span>Lưu riêng trên thiết bị</span>
          </p>
          <h2
            id="mindfulness-journal-heading"
            className="mt-1 font-serif-zen text-2xl font-medium text-ink sm:text-3xl"
          >
            Nhật ký chánh niệm
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Lọc nhật ký theo khoảng thời gian"
          className="inline-flex items-center gap-0.5 rounded-xl border border-hairline bg-[#EFE9DD]/70 p-1 dark:bg-white/[0.05]"
        >
          {TIME_FILTER_OPTIONS.map((tab) => {
            const active = timeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTimeFilter(tab.id)}
                className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                  active
                    ? 'bg-white text-ink shadow-xs dark:bg-[#38352E] dark:text-[#EDE6D8]'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Dòng thời gian nhật ký */}
      <div className="mt-5">
        {dayGroups.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-hairline bg-paper/45 px-5 py-8 text-center">
            <BookOpenText
              className="h-6 w-6 text-ink-faint"
              strokeWidth={1.4}
              aria-hidden="true"
            />
            <p className="mt-2.5 max-w-md text-sm leading-relaxed text-ink-soft">
              Chưa có ghi chép nào trong khoảng thời gian này. Sau mỗi phiên thực tập, hoặc ngay lúc này, bạn có thể ghi lại một dòng cảm xúc nhẹ nhàng.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {dayGroups.map((group) => (
              <div key={group.dayKey} className="relative pl-6 sm:pl-7">
                {/* Đường trục thời gian dọc */}
                <div
                  aria-hidden="true"
                  className="absolute bottom-2 left-[7px] top-2 w-px border-l border-dashed border-hairline"
                />

                {/* Tiêu đề nhóm ngày */}
                <div className="relative mb-2 flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="absolute -left-6 flex h-4 w-4 items-center justify-center sm:-left-7"
                  >
                    <span className="h-2 w-2 rounded-full bg-ink-faint/60" />
                  </span>
                  <h3 className="text-sm font-medium text-ink">{group.label}</h3>
                  <span className="text-xs text-ink-faint">
                    · {group.entries.length} ghi chép
                  </span>
                </div>

                {/* Danh sách ghi chép trong ngày */}
                <ul className="space-y-1.5">
                  {group.entries.map((entry) => {
                    const isSelected = selectedEntryId === entry.id;
                    return (
                      <li key={entry.id} className="group relative">
                        {/* Điểm mốc trên trục timeline (sáng rõ khi chọn/rê chuột) */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -left-6 top-3.5 flex h-4 w-4 items-center justify-center sm:-left-7"
                        >
                          <span
                            className={`rounded-full transition-all duration-200 ${
                              isSelected
                                ? 'h-2.5 w-2.5 bg-[var(--seal)] ring-4 ring-[var(--seal)]/18'
                                : 'h-2 w-2 bg-ink-faint/45 group-hover:h-2.5 group-hover:w-2.5 group-hover:bg-[var(--seal)] group-hover:ring-4 group-hover:ring-[var(--seal)]/15'
                            }`}
                          />
                        </span>

                        <div
                          onClick={() =>
                            setSelectedEntryId((prev) =>
                              prev === entry.id ? null : entry.id
                            )
                          }
                          className={`cursor-pointer rounded-xl px-3.5 py-2.5 transition-colors duration-150 ${
                            isSelected
                              ? 'bg-[#EAE4D7]/80 dark:bg-white/[0.08]'
                              : 'hover:bg-[#EFEAE0]/70 dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="rounded-full border border-dashed border-hairline px-2 py-0.5 font-mono-tabular text-[11px] text-ink-faint">
                                {formatJournalTime(entry.createdAt)}
                              </span>
                              <span
                                className={`text-xs font-medium ${getEmotionTextToneClass(
                                  entry.emotionTone
                                )}`}
                              >
                                {entry.emotionLabel}
                              </span>
                              {entry.exerciseTitle && (
                                <span className="text-xs text-ink-faint">
                                  · {entry.exerciseTitle}
                                  {entry.durationLabel ? ` (${entry.durationLabel})` : ''}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleDelete(entry.id);
                              }}
                              aria-label="Xóa ghi chép này"
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-faint transition-all hover:bg-black/5 hover:text-seal-text dark:hover:bg-white/10 ${
                                isSelected
                                  ? 'opacity-100'
                                  : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                            </button>
                          </div>

                          {entry.note && (
                            <p className="mt-1.5 text-sm leading-relaxed text-ink">
                              {entry.note}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Thanh ghi nhanh nổi ở cuối thẻ nhật ký (tham chiếu hình 1) */}
      <div className="mt-6 pt-2">
        {!composeOpen ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="inline-flex min-h-[44px] w-full max-w-md cursor-pointer items-center gap-2.5 rounded-2xl border border-hairline bg-white/95 px-4 py-2.5 text-left text-sm text-ink-soft shadow-[0_10px_26px_-10px_rgba(43,42,38,0.18),0_2px_6px_-1px_rgba(43,42,38,0.06)] transition-all hover:border-sage/45 hover:text-ink dark:bg-[#2F2C26] dark:shadow-[0_10px_26px_-10px_rgba(0,0,0,0.45)]"
            >
              <Plus className="h-4 w-4 shrink-0 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>Ghi nhanh cảm xúc lúc này...</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleQuickAdd}
            className="animate-view-enter rounded-2xl border border-hairline bg-paper/80 p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-soft">
                Lúc này bạn đang cảm thấy thế nào?
              </span>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                aria-label="Đóng khung ghi nhanh"
                className="flex h-7 w-7 items-center justify-center rounded-full text-ink-faint hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>

            <div
              role="radiogroup"
              aria-label="Chọn cảm xúc hiện tại"
              className="mt-2.5 flex flex-wrap gap-1.5"
            >
              {JOURNAL_EMOTION_OPTIONS.map((option) => {
                const selected = emotionId === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setEmotionId(option.id)}
                    className={`min-h-[34px] cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${getChipToneClasses(
                      option.tone,
                      selected
                    )}`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <textarea
              ref={noteInputRef}
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ghi vài chữ ngắn về hơi thở hay tâm trạng lúc này (tùy chọn)..."
              className="mt-3 w-full resize-none rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-sage focus:outline-none"
            />

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="zen-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs"
              >
                Đóng
              </button>
              <button type="submit" className="zen-btn-primary min-h-[38px] px-4 py-1.5 text-xs">
                Lưu ghi chú
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
};
