import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpenText,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import {
  addJournalEntry,
  deleteJournalEntry,
  filterJournalEntriesByTime,
  formatJournalLinkDisplay,
  formatJournalTime,
  groupJournalEntriesByDay,
  JOURNAL_EMOTION_OPTIONS,
  listJournalEntries,
  MINDFULNESS_JOURNAL_UPDATED_EVENT,
  sanitizeSafeHttpUrl,
  updateJournalEntry,
  type JournalEmotionId,
  type JournalEmotionTone,
  type JournalTimeFilter,
  type MindfulnessJournalEntry,
} from '../../services/storage/mindfulnessJournalStorage.ts';
import {
  exportJournalAsDoc,
  exportJournalAsPdf,
  printJournalDocument,
} from '../../services/privacy/journalExportService.ts';
import { JournalLinksEditor, useJournalLinkDraft } from './JournalLinksEditor.tsx';

const TIME_FILTER_OPTIONS: ReadonlyArray<{ id: JournalTimeFilter; label: string }> = [
  { id: 'day', label: 'Ngày' },
  { id: 'week', label: 'Tuần' },
  { id: 'month', label: 'Tháng' },
];

const INLINE_URL_REGEX = /(https?:\/\/[^\s<>"']+)/gi;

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

function renderNoteWithInlineLinks(noteText: string): React.ReactNode {
  const parts = noteText.split(INLINE_URL_REGEX);
  if (parts.length <= 1) return noteText;

  return parts.map((part, index) => {
    if (index % 2 === 1) {
      const trailingPunctMatch = part.match(/[.,;:!?)]+$/);
      const trailing = trailingPunctMatch ? trailingPunctMatch[0] : '';
      const rawUrl = trailing ? part.slice(0, -trailing.length) : part;
      const safeUrl = sanitizeSafeHttpUrl(rawUrl);
      if (safeUrl) {
        return (
          <React.Fragment key={`${index}-${safeUrl}`}>
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()}
              className="break-all font-medium text-sage-deep underline decoration-sage/50 underline-offset-2 hover:text-ink"
            >
              {rawUrl}
            </a>
            {trailing}
          </React.Fragment>
        );
      }
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

export const MindfulnessJournalCard: React.FC = () => {
  const [entries, setEntries] = useState<MindfulnessJournalEntry[]>(() => listJournalEntries());
  const [timeFilter, setTimeFilter] = useState<JournalTimeFilter>('week');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  // Quick-add compose state
  const [composeOpen, setComposeOpen] = useState(false);
  const [emotionId, setEmotionId] = useState<JournalEmotionId>('binh_yen');
  const [note, setNote] = useState('');
  const composeLinkDraft = useJournalLinkDraft();

  // Inline edit state
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editEmotionId, setEditEmotionId] = useState<JournalEmotionId>('binh_yen');
  const [editNote, setEditNote] = useState('');
  const editLinkDraft = useJournalLinkDraft();

  // Export dropdown state
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState<'pdf' | 'doc' | 'print' | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);
  const editInputRef = useRef<HTMLTextAreaElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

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

  useEffect(() => {
    if (!editingEntryId) return;
    const focusTimer = window.setTimeout(() => {
      editInputRef.current?.focus();
      editInputRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 40);
    return () => window.clearTimeout(focusTimer);
  }, [editingEntryId]);

  useEffect(() => {
    if (!exportMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExportMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showTransientFeedback = useCallback((message: string) => {
    setExportFeedback(message);
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setExportFeedback(null);
    }, 3200);
  }, []);

  const filteredEntries = useMemo(
    () => filterJournalEntriesByTime(entries, timeFilter),
    [entries, timeFilter]
  );

  const dayGroups = useMemo(
    () => groupJournalEntriesByDay(filteredEntries),
    [filteredEntries]
  );

  const shouldUseScrollFrame = filteredEntries.length > 3;

  const exportEntries = filteredEntries.length > 0 ? filteredEntries : entries;
  const isUsingAllFallback = filteredEntries.length === 0 && entries.length > 0;

  const todayHeaderDate = useMemo(() => {
    const now = new Date();
    return `${now.getDate()} thg ${now.getMonth() + 1}`;
  }, []);

  const handleQuickAdd = (event: React.FormEvent) => {
    event.preventDefault();
    const resolvedLinks = composeLinkDraft.resolveForSave();
    if (resolvedLinks === null) return;

    const created = addJournalEntry({
      emotionId,
      note,
      links: resolvedLinks,
    });
    setNote('');
    composeLinkDraft.reset();
    setComposeOpen(false);
    setSelectedEntryId(created.id);
    refreshEntries();
  };

  const startEditingEntry = (entry: MindfulnessJournalEntry) => {
    setEditingEntryId(entry.id);
    setSelectedEntryId(entry.id);
    setEditEmotionId(entry.emotionId);
    setEditNote(entry.note);
    editLinkDraft.reset(entry.links ?? []);
    if (entry.links && entry.links.length > 0) {
      editLinkDraft.setIsExpanded(false);
    }
  };

  const cancelEditing = () => {
    setEditingEntryId(null);
    setEditNote('');
    editLinkDraft.reset();
  };

  const handleSaveEdit = (event: React.FormEvent, entryId: string) => {
    event.preventDefault();
    const resolvedLinks = editLinkDraft.resolveForSave();
    if (resolvedLinks === null) return;

    updateJournalEntry(entryId, {
      emotionId: editEmotionId,
      note: editNote,
      links: resolvedLinks,
    });

    setEditingEntryId(null);
    editLinkDraft.reset();
    refreshEntries();
  };

  const handleDelete = (id: string) => {
    const updated = deleteJournalEntry(id);
    setEntries(updated);
    if (selectedEntryId === id) {
      setSelectedEntryId(null);
    }
    if (editingEntryId === id) {
      cancelEditing();
    }
  };

  const handleExportPrint = () => {
    if (exportEntries.length === 0) return;
    setExportMenuOpen(false);
    setExportBusy('print');
    try {
      printJournalDocument(exportEntries, { filter: timeFilter });
      showTransientFeedback('Đang mở hộp thoại in nhật ký…');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportPdf = async () => {
    if (exportEntries.length === 0) return;
    setExportMenuOpen(false);
    setExportBusy('pdf');
    try {
      await exportJournalAsPdf(exportEntries, { filter: timeFilter });
      showTransientFeedback('Đã tải xuống bản PDF nhật ký.');
    } catch {
      printJournalDocument(exportEntries, { filter: timeFilter });
      showTransientFeedback('Đã mở hộp thoại in — bạn có thể chọn Lưu thành PDF.');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportDoc = () => {
    if (exportEntries.length === 0) return;
    setExportMenuOpen(false);
    setExportBusy('doc');
    try {
      exportJournalAsDoc(exportEntries, { filter: timeFilter });
      showTransientFeedback('Đã tải xuống tệp Word (.doc).');
    } finally {
      setExportBusy(null);
    }
  };

  const timelineContent = (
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
              const isEditing = editingEntryId === entry.id;

              return (
                <li key={entry.id} className="group relative">
                  {/* Điểm mốc trên trục timeline */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-6 top-3.5 flex h-4 w-4 items-center justify-center sm:-left-7"
                  >
                    <span
                      className={`rounded-full transition-all duration-200 ${
                        isSelected || isEditing
                          ? 'h-2.5 w-2.5 bg-[var(--seal)] ring-4 ring-[var(--seal)]/18'
                          : 'h-2 w-2 bg-ink-faint/45 group-hover:h-2.5 group-hover:w-2.5 group-hover:bg-[var(--seal)] group-hover:ring-4 group-hover:ring-[var(--seal)]/15'
                      }`}
                    />
                  </span>

                  {isEditing ? (
                    <form
                      onSubmit={(event) => handleSaveEdit(event, entry.id)}
                      onClick={(event) => event.stopPropagation()}
                      className="rounded-xl border border-sage/40 bg-paper/90 p-3.5 dark:bg-[#2F2C26]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-soft">
                          Chỉnh sửa ghi chép · {formatJournalTime(entry.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          aria-label="Hủy chỉnh sửa"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-ink-faint hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                        </button>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Chọn cảm xúc cho ghi chép"
                        className="mt-2.5 flex flex-wrap gap-1.5"
                      >
                        {JOURNAL_EMOTION_OPTIONS.map((option) => {
                          const selected = editEmotionId === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => setEditEmotionId(option.id)}
                              className={`min-h-[32px] cursor-pointer rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${getChipToneClasses(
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
                        ref={editInputRef}
                        rows={2}
                        value={editNote}
                        onChange={(event) => setEditNote(event.target.value)}
                        placeholder="Nội dung ghi chú..."
                        className="mt-2.5 w-full resize-none rounded-xl border border-hairline bg-surface px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-sage focus:outline-none"
                      />

                      <JournalLinksEditor draft={editLinkDraft} compact />

                      <div className="mt-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelEditing}
                          className="zen-btn-secondary min-h-[34px] px-3 py-1 text-xs"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          className="zen-btn-primary min-h-[34px] px-3.5 py-1 text-xs"
                        >
                          Lưu thay đổi
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      onClick={() =>
                        setSelectedEntryId((prev) =>
                          prev === entry.id ? null : entry.id
                        )
                      }
                      className={`cursor-pointer rounded-xl px-3.5 py-2.5 transition-colors duration-150 ${
                        isSelected
                          ? 'bg-[#EAE4D7]/80 fresh:bg-[#DCE7F0]/80 dark:bg-white/[0.08]'
                          : 'hover:bg-[#EFEAE0]/70 fresh:hover:bg-[#E4EEF5]/75 dark:hover:bg-white/[0.05]'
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

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              startEditingEntry(entry);
                            }}
                            aria-label="Chỉnh sửa ghi chép này"
                            title="Chỉnh sửa"
                            className={`flex h-8 w-8 items-center justify-center rounded-full text-ink-faint transition-all hover:bg-black/5 hover:text-ink dark:hover:bg-white/10 ${
                              isSelected
                                ? 'opacity-100'
                                : 'opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
                            }`}
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleDelete(entry.id);
                            }}
                            aria-label="Xóa ghi chép này"
                            title="Xóa"
                            className={`flex h-8 w-8 items-center justify-center rounded-full text-ink-faint transition-all hover:bg-black/5 hover:text-seal-text dark:hover:bg-white/10 ${
                              isSelected
                                ? 'opacity-100'
                                : 'opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
                            }`}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {entry.note && (
                        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink">
                          {renderNoteWithInlineLinks(entry.note)}
                        </p>
                      )}

                      {entry.links && entry.links.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {entry.links.map((link) => (
                            <a
                              key={link.url}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(event) => event.stopPropagation()}
                              title={link.url}
                              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sage/30 bg-mist/40 px-2.5 py-0.5 text-xs font-medium text-sage-deep transition-colors hover:border-sage/55 hover:bg-mist/70"
                            >
                              <ExternalLink
                                className="h-3 w-3 shrink-0"
                                strokeWidth={1.7}
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {formatJournalLinkDisplay(link)}
                              </span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <section
      id="mindfulness-journal"
      aria-labelledby="mindfulness-journal-heading"
      className="zen-card relative p-5 sm:p-8"
    >
      {/* Header kiểu trang nhật ký tối giản + bộ lọc Ngày / Tuần / Tháng + menu Xuất */}
      <header className="flex flex-wrap items-start justify-between gap-3.5 border-b border-hairline pb-4 sm:gap-4 sm:pb-5">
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

        <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <div
            role="tablist"
            aria-label="Lọc nhật ký theo khoảng thời gian"
            className="inline-flex items-center gap-0.5 rounded-xl border border-hairline bg-[#EFE9DD]/70 p-1 fresh:bg-[#E2ECF4]/80 dark:bg-white/[0.05]"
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
                  className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'bg-white text-ink shadow-xs fresh:bg-white fresh:text-ink dark:bg-[#38352E] dark:text-[#EDE6D8]'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Nút menu Xuất (In / PDF / DOC) nằm ngay sau bộ lọc thời gian */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              aria-label="Mở menu xuất nhật ký"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              disabled={exportBusy !== null}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-[#EFE9DD]/70 px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink disabled:opacity-60 fresh:bg-[#E2ECF4]/80 dark:bg-white/[0.05]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
              <span>{exportBusy ? 'Đang xuất…' : 'Xuất'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 opacity-70 transition-transform duration-150 ${
                  exportMenuOpen ? 'rotate-180' : ''
                }`}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                aria-label="Tùy chọn xuất nhật ký chánh niệm"
                className="animate-view-enter absolute right-0 z-30 mt-2 w-56 rounded-2xl border border-hairline bg-surface p-1.5 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.22)] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.6)]"
              >
                <div className="border-b border-hairline/70 px-3 py-1.5 text-[11px] text-ink-faint">
                  {exportEntries.length === 0
                    ? 'Chưa có ghi chép để xuất'
                    : isUsingAllFallback
                    ? `Xuất tất cả (${exportEntries.length} ghi chép)`
                    : `Xuất ${exportEntries.length} ghi chép đang xem`}
                </div>

                <button
                  type="button"
                  role="menuitem"
                  disabled={exportEntries.length === 0}
                  onClick={handleExportPrint}
                  className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-mist/55 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Printer className="h-4 w-4 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                  <span>In nhật ký</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={exportEntries.length === 0}
                  onClick={() => void handleExportPdf()}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-mist/55 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <FileText className="h-4 w-4 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                  <span>Xuất PDF (.pdf)</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={exportEntries.length === 0}
                  onClick={handleExportDoc}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-mist/55 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <FileText className="h-4 w-4 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                  <span>Xuất Word (.doc)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {exportFeedback && (
        <p
          role="status"
          className="mt-3 rounded-xl border border-sage/30 bg-mist/40 px-3.5 py-2 text-xs text-sage-deep"
        >
          {exportFeedback}
        </p>
      )}

      {/* Dòng thời gian nhật ký (chuyển sang khung tự cuộn nếu > 3 ghi chép) */}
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
        ) : shouldUseScrollFrame ? (
          <div
            data-testid="journal-scroll-frame"
            aria-label="Khung danh sách nhật ký có thể cuộn"
            className="zen-scrollbar max-h-[304px] overflow-y-auto overscroll-contain rounded-2xl border border-hairline bg-paper/55 p-3.5 pr-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] sm:max-h-[344px] sm:p-4 sm:pr-3 dark:bg-white/[0.02] dark:shadow-none"
          >
            {timelineContent}
          </div>
        ) : (
          timelineContent
        )}
      </div>

      {/* Thanh ghi nhanh nổi ở cuối thẻ nhật ký */}
      <div className="mt-6 pt-2">
        {!composeOpen ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="inline-flex min-h-[44px] w-full max-w-md cursor-pointer items-center gap-2.5 rounded-2xl border border-hairline bg-white/95 px-4 py-2.5 text-left text-sm text-ink-soft shadow-[0_10px_26px_-10px_rgba(43,42,38,0.18),0_2px_6px_-1px_rgba(43,42,38,0.06)] transition-all hover:border-sage/45 hover:text-ink fresh:bg-white fresh:shadow-[0_10px_26px_-10px_rgba(15,28,46,0.12),0_2px_6px_-1px_rgba(15,28,46,0.05)] dark:bg-[#2F2C26] dark:shadow-[0_10px_26px_-10px_rgba(0,0,0,0.45)]"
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
                onClick={() => {
                  setComposeOpen(false);
                  composeLinkDraft.reset();
                }}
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

            <JournalLinksEditor draft={composeLinkDraft} />

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setComposeOpen(false);
                  composeLinkDraft.reset();
                }}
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
