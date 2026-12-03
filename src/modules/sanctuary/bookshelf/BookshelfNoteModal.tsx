import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileText,
  Palette,
  Pencil,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  BOOKSHELF_ICONS,
  BOOKSHELF_PASTEL_COLORS,
  DEFAULT_BOOK_COLOR,
  DEFAULT_BOOK_ICON,
  MAX_BOOKSHELF_NOTE_LETTERS,
  NOTE_FULL_NOTICE,
  type BookOrientation,
  type BookshelfBlock,
  type BookshelfDraft,
  type BookshelfNote,
} from './bookshelfTypes.ts';
import {
  countBlocksLetters,
  createEmptyBlock,
  formatBookshelfDate,
  getReadableInkForColor,
  parseInlineMarkdown,
  sanitizeExportFilename,
} from './bookshelfUtils.ts';
import { BookshelfIconGlyph } from './BookshelfArtwork.tsx';
import { NotionBlockEditor } from './NotionBlockEditor.tsx';
import {
  exportBookshelfNotesAsPdf,
  exportBookshelfNotesAsWord,
  printBookshelfNotes,
} from './bookshelfExport.ts';

export interface BookshelfNoteModalProps {
  open: boolean;
  mode: 'create' | 'view' | 'edit';
  note: BookshelfNote | null;
  initialDraft: BookshelfDraft | null;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onSaveDraft: (draft: BookshelfDraft) => void;
  onClearDraft: () => void;
  onCreateNote: (input: {
    title: string;
    content: BookshelfBlock[];
    color: string;
    icon: string;
    orientation: BookOrientation;
  }) => Promise<void>;
  onUpdateNote: (
    noteId: string,
    patch: {
      title: string;
      content: BookshelfBlock[];
      color: string;
      icon: string;
      orientation?: BookOrientation;
    }
  ) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onClose: () => void;
  prefersReduced?: boolean;
}

const ReadOnlyBlockList: React.FC<{
  blocks: readonly BookshelfBlock[];
  onToggleChecklist?: (blockId: string) => void;
}> = ({ blocks, onToggleChecklist }) => {
  let numbered = 0;

  const renderInline = (block: BookshelfBlock) => {
    const runs =
      block.runs && block.runs.length > 0
        ? block.runs
        : block.text
          ? parseInlineMarkdown(block.text)
          : [];
    if (runs.length === 0) return <span className="text-ink-faint/60">&nbsp;</span>;
    return runs.map((run, idx) => {
      let node: React.ReactNode = run.text;
      if (run.strike) node = <s key={`s-${idx}`}>{node}</s>;
      if (run.italic) node = <em key={`i-${idx}`}>{node}</em>;
      if (run.bold) node = <strong key={`b-${idx}`} className="font-semibold">{node}</strong>;
      return <React.Fragment key={idx}>{node}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-2.5 text-[15px] leading-relaxed text-ink">
      {blocks.map((block) => {
        if (block.type === 'numbered') {
          numbered += 1;
        } else {
          numbered = 0;
        }

        if (block.type === 'divider') {
          return <hr key={block.id} className="my-3 border-0 border-t border-hairline" />;
        }

        if (block.type === 'h1') {
          return (
            <h3 key={block.id} className="font-serif-zen text-[1.45rem] font-semibold leading-tight text-ink">
              {renderInline(block)}
            </h3>
          );
        }
        if (block.type === 'h2') {
          return (
            <h4 key={block.id} className="font-serif-zen text-[1.22rem] font-semibold leading-snug text-ink">
              {renderInline(block)}
            </h4>
          );
        }
        if (block.type === 'h3') {
          return (
            <h5 key={block.id} className="font-serif-zen text-[1.08rem] font-semibold leading-snug text-ink">
              {renderInline(block)}
            </h5>
          );
        }
        if (block.type === 'quote') {
          return (
            <blockquote
              key={block.id}
              className="rounded-r-xl bg-mist/35 py-2 pl-3.5 pr-3 font-serif-zen italic text-ink-soft shadow-[inset_2px_0_0_var(--sage)]"
            >
              {renderInline(block)}
            </blockquote>
          );
        }
        if (block.type === 'bullet') {
          return (
            <div key={block.id} className="flex items-start gap-2.5 pl-1">
              <span aria-hidden="true" className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-sage-deep" />
              <div className="min-w-0 flex-1">{renderInline(block)}</div>
            </div>
          );
        }
        if (block.type === 'numbered') {
          return (
            <div key={block.id} className="flex items-start gap-2 pl-1">
              <span aria-hidden="true" className="mt-[1px] min-w-[1.25rem] shrink-0 font-mono-tabular text-[13px] font-medium text-ink-soft">
                {numbered}.
              </span>
              <div className="min-w-0 flex-1">{renderInline(block)}</div>
            </div>
          );
        }
        if (block.type === 'checklist') {
          return (
            <div key={block.id} className="flex items-start gap-2.5 pl-0.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={Boolean(block.checked)}
                aria-label={block.checked ? 'Bỏ đánh dấu việc này' : 'Đánh dấu đã xong'}
                onClick={() => onToggleChecklist?.(block.id)}
                className={`mt-[3px] inline-flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center rounded border transition-colors ${
                  block.checked
                    ? 'border-sage-deep bg-sage-deep text-btn-primary-text'
                    : 'border-ink-faint/55 bg-surface text-transparent hover:border-sage-deep'
                }`}
              >
                <Check className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
              </button>
              <div className={`min-w-0 flex-1 ${block.checked ? 'text-ink-faint line-through' : ''}`}>
                {renderInline(block)}
              </div>
            </div>
          );
        }

        return (
          <p key={block.id} className="min-h-[1.2em] text-ink">
            {renderInline(block)}
          </p>
        );
      })}
    </div>
  );
};

export const BookshelfNoteModal: React.FC<BookshelfNoteModalProps> = ({
  open,
  mode,
  note,
  initialDraft,
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
  onSaveDraft,
  onClearDraft,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onClose,
  prefersReduced,
}) => {
  const osReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(prefersReduced || osReducedMotion);

  const [innerMode, setInnerMode] = useState<'create' | 'view' | 'edit'>(mode);
  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState<BookshelfBlock[]>([createEmptyBlock()]);
  const [color, setColor] = useState(DEFAULT_BOOK_COLOR);
  const [icon, setIcon] = useState(DEFAULT_BOOK_ICON);
  const [orientation, setOrientation] = useState<BookOrientation>('standing');
  const [iconSearch, setIconSearch] = useState('');
  const [showAppearancePanel, setShowAppearancePanel] = useState(true);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportStatusHint, setExportStatusHint] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [leafTurnCycle, setLeafTurnCycle] = useState(0);

  const appearanceSectionRef = useRef<HTMLDivElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const limitNoticeTimerRef = useRef<number | null>(null);
  const draftTimerRef = useRef<number | null>(null);
  const prevOpenNoteRef = useRef<{ open: boolean; noteId: string | null }>({
    open: false,
    noteId: null,
  });

  useEffect(() => {
    if (!open) {
      prevOpenNoteRef.current = { open: false, noteId: null };
      return;
    }

    const currentNoteId = note?.id ?? null;
    const isFreshBookOpen =
      mode === 'view' &&
      currentNoteId !== null &&
      (!prevOpenNoteRef.current.open || prevOpenNoteRef.current.noteId !== currentNoteId);
    prevOpenNoteRef.current = { open: true, noteId: currentNoteId };

    if (isFreshBookOpen) {
      setLeafTurnCycle((c) => c + 1);
    }

    setInnerMode(mode);
    setExportMenuOpen(false);
    setExportStatusHint(null);
    setConfirmDeleteOpen(false);
    setLimitNotice(null);
    setIconSearch('');

    if (mode === 'create') {
      if (initialDraft) {
        setTitle(initialDraft.title ?? '');
        setBlocks(
          initialDraft.content && initialDraft.content.length > 0
            ? initialDraft.content
            : [createEmptyBlock()]
        );
        setColor(initialDraft.color || DEFAULT_BOOK_COLOR);
        setIcon(initialDraft.icon || DEFAULT_BOOK_ICON);
        setOrientation(initialDraft.orientation === 'lying' ? 'lying' : 'standing');
      } else {
        setTitle('');
        setBlocks([createEmptyBlock()]);
        setColor(DEFAULT_BOOK_COLOR);
        setIcon(DEFAULT_BOOK_ICON);
        setOrientation('standing');
      }
      setShowAppearancePanel(true);
    } else if (note) {
      setTitle(note.title);
      setBlocks(note.content.length > 0 ? note.content : [createEmptyBlock()]);
      setColor(note.color);
      setIcon(note.icon);
      setOrientation(note.orientation === 'lying' ? 'lying' : 'standing');
      setShowAppearancePanel(mode === 'edit');
    }
  }, [initialDraft, mode, note, open]);

  // Body scroll lock & Escape handler
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (exportMenuOpen) {
          setExportMenuOpen(false);
          return;
        }
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen, onClose, open]);

  // Close export dropdown on outside click
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [exportMenuOpen]);

  // Debounced auto-save draft while composing a new note
  useEffect(() => {
    if (!open || innerMode !== 'create') return;
    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
    }
    draftTimerRef.current = window.setTimeout(() => {
      onSaveDraft({
        title,
        content: blocks,
        color,
        icon,
        orientation,
        updatedAt: Date.now(),
      });
    }, 280);

    return () => {
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
      }
    };
  }, [blocks, color, icon, innerMode, onSaveDraft, open, orientation, title]);

  useEffect(() => {
    return () => {
      if (limitNoticeTimerRef.current !== null) {
        window.clearTimeout(limitNoticeTimerRef.current);
      }
    };
  }, []);

  const totalLetters = useMemo(() => countBlocksLetters(blocks), [blocks]);

  const filteredIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return BOOKSHELF_ICONS;
    return BOOKSHELF_ICONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.keywords.toLowerCase().includes(q)
    );
  }, [iconSearch]);

  const triggerLimitNotice = () => {
    setLimitNotice(NOTE_FULL_NOTICE);
    if (limitNoticeTimerRef.current !== null) {
      window.clearTimeout(limitNoticeTimerRef.current);
    }
    limitNoticeTimerRef.current = window.setTimeout(() => {
      setLimitNotice(null);
      limitNoticeTimerRef.current = null;
    }, 3600);
  };

  if (typeof document === 'undefined') return null;

  const isFormMode = innerMode === 'create' || innerMode === 'edit';
  const canSave = totalLetters <= MAX_BOOKSHELF_NOTE_LETTERS && !isSaving;

  const handleSave = async () => {
    if (!canSave) return;
    setIsSaving(true);
    try {
      if (innerMode === 'create') {
        await onCreateNote({ title, content: blocks, color, icon, orientation });
        onClearDraft();
        onClose();
      } else if (note) {
        await onUpdateNote(note.id, { title, content: blocks, color, icon, orientation });
        setInnerMode('view');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenAppearanceEditor = () => {
    setInnerMode('edit');
    setShowAppearancePanel(true);
    window.requestAnimationFrame(() => {
      appearanceSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const handleToggleViewChecklist = async (blockId: string) => {
    if (!note) return;
    const nextBlocks = note.content.map((b) =>
      b.id === blockId ? { ...b, checked: !b.checked } : b
    );
    setBlocks(nextBlocks);
    await onUpdateNote(note.id, {
      title: note.title,
      content: nextBlocks,
      color: note.color,
      icon: note.icon,
      orientation: note.orientation ?? 'standing',
    });
  };

  const handleToggleViewOrientation = async () => {
    if (!note) return;
    const nextOrientation: BookOrientation =
      orientation === 'lying' ? 'standing' : 'lying';
    setOrientation(nextOrientation);
    await onUpdateNote(note.id, {
      title: note.title,
      content: note.content,
      color: note.color,
      icon: note.icon,
      orientation: nextOrientation,
    });
  };

  const handleExportAction = async (kind: 'print' | 'pdf' | 'word') => {
    if (!note) return;
    setExportMenuOpen(false);
    const snapshotNote: BookshelfNote = {
      ...note,
      title,
      content: blocks,
      color,
      icon,
      orientation,
    };

    if (kind === 'print') {
      printBookshelfNotes([snapshotNote]);
    } else if (kind === 'word') {
      exportBookshelfNotesAsWord([snapshotNote], sanitizeExportFilename(snapshotNote.title));
      setExportStatusHint('Đã tải xuống tệp Word (.doc).');
    } else {
      const res = await exportBookshelfNotesAsPdf(
        [snapshotNote],
        sanitizeExportFilename(snapshotNote.title)
      );
      setExportStatusHint(
        res.hint ?? 'Đã tạo tệp PDF để bạn lưu lại.'
      );
    }
  };

  const previewInk = getReadableInkForColor(color).ink;
  const activeColorInPresets = BOOKSHELF_PASTEL_COLORS.some(
    (c) => c.hex.toLowerCase() === color.toLowerCase()
  );
  const animateBookOpen = innerMode === 'view' && !shouldReduceMotion;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="bookshelf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={
            innerMode === 'create'
              ? 'Thêm ghi chú mới lên kệ'
              : note?.title || 'Ghi chú trên kệ sách'
          }
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
          style={{ perspective: 1500 }}
          className="fixed inset-0 z-[75] flex items-end justify-center bg-[var(--backdrop-scrim)] backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            key={animateBookOpen ? `book-open-${note?.id ?? 'view'}-${leafTurnCycle}` : 'book-sheet'}
            initial={
              shouldReduceMotion
                ? false
                : animateBookOpen
                  ? { opacity: 0.3, rotateY: -20, scale: 0.94, y: 14 }
                  : { opacity: 0, y: 18 }
            }
            animate={{ opacity: 1, rotateY: 0, scale: 1, y: 0 }}
            exit={
              shouldReduceMotion
                ? undefined
                : animateBookOpen
                  ? { opacity: 0, rotateY: -10, scale: 0.96, y: 8 }
                  : { opacity: 0, y: 14 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : animateBookOpen ? 0.44 : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={
              animateBookOpen
                ? { transformOrigin: 'left center', transformStyle: 'preserve-3d' }
                : undefined
            }
            className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-hairline bg-surface text-ink shadow-[0_24px_60px_-14px_rgba(25,22,16,0.38)] dark:border-white/15 dark:shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)] sm:max-h-[88dvh] sm:max-w-xl sm:rounded-3xl"
          >
            {/* Top subtle spine color accent bar */}
            <div
              aria-hidden="true"
              style={{ backgroundColor: color }}
              className="h-1.5 w-full shrink-0 transition-colors"
            />

        {/* Mobile bottom-sheet drag handle */}
        <div aria-hidden="true" className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1.5 w-10 rounded-full bg-ink-faint/30" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-hairline/75 px-4 pb-3 pt-3 sm:px-6 sm:pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              style={{ backgroundColor: color, color: previewInk }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/15 shadow-sm"
            >
              <BookshelfIconGlyph iconId={icon} color={previewInk} sizeClass="h-4.5 w-4.5 text-base" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-serif-zen text-xl font-medium text-ink sm:text-[1.35rem]">
                {innerMode === 'create'
                  ? 'Một ghi chú mới'
                  : innerMode === 'edit'
                    ? 'Chỉnh sửa ghi chú'
                    : title || 'Ghi chú nhỏ'}
              </h2>
              {note && innerMode === 'view' && (
                <p className="truncate text-[11.5px] text-ink-faint">
                  {formatBookshelfDate(note.createdAt)}
                  {Math.abs(note.updatedAt - note.createdAt) > 60_000 &&
                    ` · Sửa ${formatBookshelfDate(note.updatedAt)}`}
                </p>
              )}
              {innerMode === 'create' && initialDraft && (
                <p className="truncate text-[11px] text-sage-deep">
                  Đang giữ lại bản nháp gần nhất của bạn
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ ghi chú"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-mist/60 hover:text-ink"
          >
            <X className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="zen-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {exportStatusHint && (
            <p
              role="status"
              className="rounded-xl border border-sage/35 bg-mist/65 px-3 py-2 text-xs text-ink"
            >
              {exportStatusHint}
            </p>
          )}

          {isFormMode ? (
            <>
              {/* Title Input */}
              <div className="space-y-1">
                <label htmlFor="bookshelf-note-title" className="sr-only">
                  Tiêu đề ghi chú
                </label>
                <input
                  id="bookshelf-note-title"
                  type="text"
                  value={title}
                  maxLength={90}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tiêu đề nhỏ cho cuốn sách..."
                  className="w-full rounded-xl border border-hairline bg-paper/65 px-3.5 py-2.5 font-serif-zen text-lg font-medium text-ink placeholder:text-ink-faint/75 focus:border-sage focus:outline-none dark:bg-white/[0.04]"
                />
              </div>

              {/* Notion Block Editor */}
              <NotionBlockEditor
                blocks={blocks}
                onChange={setBlocks}
                totalLetters={totalLetters}
                limitNotice={limitNotice}
                onTriggerLimitNotice={triggerLimitNotice}
              />

              {/* Color & Icon Picker */}
              <div
                ref={appearanceSectionRef}
                className="space-y-3.5 rounded-2xl border border-hairline bg-paper/45 p-3.5 dark:bg-white/[0.02]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-soft">
                    Kiểu đặt, màu gáy sách & biểu tượng
                  </span>
                  {innerMode === 'edit' && (
                    <button
                      type="button"
                      onClick={() => setShowAppearancePanel((p) => !p)}
                      className="text-xs font-medium text-sage-deep hover:underline"
                    >
                      {showAppearancePanel ? 'Thu gọn' : 'Mở tùy chỉnh sách'}
                    </button>
                  )}
                </div>

                {showAppearancePanel && (
                  <div className="space-y-3.5">
                    {/* Book Orientation (Standing / Lying & Stackable) */}
                    <div className="space-y-1.5">
                      <div
                        role="radiogroup"
                        aria-label="Cách đặt sách trên kệ"
                        className="inline-flex w-full rounded-xl border border-hairline bg-surface p-1 sm:w-auto"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={orientation === 'standing'}
                          onClick={() => setOrientation('standing')}
                          className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors sm:flex-initial ${
                            orientation === 'standing'
                              ? 'bg-mist text-ink shadow-xs'
                              : 'text-ink-soft hover:text-ink'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="inline-block h-4 w-2 rounded-[2px] border border-current opacity-85"
                          />
                          <span>Đặt đứng</span>
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={orientation === 'lying'}
                          onClick={() => setOrientation('lying')}
                          className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors sm:flex-initial ${
                            orientation === 'lying'
                              ? 'bg-mist text-ink shadow-xs'
                              : 'text-ink-soft hover:text-ink'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="inline-block h-2 w-4 rounded-[2px] border border-current opacity-85"
                          />
                          <span>Đặt nằm</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-ink-faint">
                        Các cuốn đặt nằm cạnh nhau sẽ xếp thành chồng gọn trên kệ.
                      </p>
                    </div>

                    {/* 8 Pastel Swatches + Custom Color */}
                    <div className="flex flex-wrap items-center gap-2">
                      {BOOKSHELF_PASTEL_COLORS.map((swatch) => {
                        const selected = swatch.hex.toLowerCase() === color.toLowerCase();
                        const swatchInk = getReadableInkForColor(swatch.hex).ink;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => setColor(swatch.hex)}
                            aria-label={`Chọn màu ${swatch.label}`}
                            aria-pressed={selected}
                            title={swatch.label}
                            style={{ backgroundColor: swatch.hex }}
                            className={`relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-transform ${
                              selected
                                ? 'scale-110 border-ink ring-2 ring-sage-deep/45'
                                : 'border-black/15 hover:scale-105'
                            }`}
                          >
                            {selected && (
                              <Check
                                className="h-3.5 w-3.5"
                                style={{ color: swatchInk }}
                                strokeWidth={2.5}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}

                      {/* Custom Color Picker */}
                      <label
                        title="Chọn màu tùy chỉnh"
                        className={`relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors ${
                          !activeColorInPresets
                            ? 'border-sage-deep bg-mist/60 text-ink'
                            : 'border-hairline bg-surface text-ink-soft hover:border-sage/45'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            background: !activeColorInPresets
                              ? color
                              : 'conic-gradient(#F6C86E, #EE7960, #CBBFE0, #86C6DB, #ACC6B1, #F6C86E)',
                          }}
                          className="h-4 w-4 rounded-full border border-black/15"
                        />
                        <span>Tùy chọn</span>
                        <input
                          type="color"
                          value={color}
                          aria-label="Chọn màu tùy chỉnh cho cuốn sách"
                          onChange={(e) => setColor(e.target.value)}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    {/* Icon Picker with Search */}
                    <div className="space-y-2">
                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={iconSearch}
                          onChange={(e) => setIconSearch(e.target.value)}
                          placeholder="Tìm biểu tượng trên gáy sách (sen, trà, trăng...)"
                          aria-label="Tìm biểu tượng"
                          className="w-full rounded-xl border border-hairline bg-surface py-1.5 pl-8 pr-3 text-xs text-ink placeholder:text-ink-faint focus:border-sage focus:outline-none"
                        />
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Chọn biểu tượng gáy sách"
                        className="zen-scrollbar grid max-h-[132px] grid-cols-6 gap-1.5 overflow-y-auto p-0.5 sm:grid-cols-8"
                      >
                        {filteredIcons.map((opt) => {
                          const selected = opt.id === icon;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              aria-label={opt.label}
                              title={opt.label}
                              onClick={() => setIcon(opt.id)}
                              className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border text-base transition-all ${
                                selected
                                  ? 'border-sage-deep bg-mist text-ink shadow-sm'
                                  : 'border-hairline/70 bg-surface text-ink-soft hover:border-sage/50 hover:text-ink'
                              }`}
                            >
                              <BookshelfIconGlyph
                                iconId={opt.id}
                                color="currentColor"
                                sizeClass="h-4 w-4 text-[17px]"
                              />
                            </button>
                          );
                        })}
                        {filteredIcons.length === 0 && (
                          <p className="col-span-full py-3 text-center text-xs text-ink-faint">
                            Không tìm thấy biểu tượng phù hợp.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* View Mode — open book reading page with tactile leaf-turn reveal */
            <div className="space-y-4">
              {note && (
                <div
                  style={{ perspective: 1400 }}
                  className="relative overflow-hidden rounded-2xl border border-hairline bg-paper/75 px-5 py-4 shadow-[inset_10px_0_20px_-14px_rgba(43,42,38,0.22)] dark:bg-white/[0.03] dark:shadow-[inset_10px_0_20px_-14px_rgba(0,0,0,0.65)]"
                >
                  {/* Subtle inner spine gutter crease */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/[0.06] to-transparent dark:from-black/30"
                  />

                  {/* Revealed book page content */}
                  <motion.div
                    key={`page-content-${note.id}-${leafTurnCycle}`}
                    initial={
                      shouldReduceMotion || leafTurnCycle === 0
                        ? false
                        : { opacity: 0, x: 8 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.36,
                      delay: shouldReduceMotion || leafTurnCycle === 0 ? 0 : 0.18,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <ReadOnlyBlockList
                      blocks={note.content}
                      onToggleChecklist={handleToggleViewChecklist}
                    />
                  </motion.div>

                  {/* Book Leaf Turn overlays (inner parchment leaf + outer book cover turning open to the left) */}
                  {!shouldReduceMotion && leafTurnCycle > 0 && (
                    <div
                      key={`leaf-turn-stage-${note.id}-${leafTurnCycle}`}
                      aria-hidden="true"
                      style={{ perspective: 1400 }}
                      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
                    >
                      {/* Sweeping soft page shadow across the text page */}
                      <motion.div
                        initial={{ opacity: 0.28, x: '0%' }}
                        animate={{ opacity: 0, x: '-55%' }}
                        transition={{ duration: 0.56, ease: [0.28, 0.08, 0.22, 1] }}
                        className="absolute inset-0 bg-gradient-to-r from-black/25 via-black/10 to-transparent"
                      />

                      {/* Inner parchment paper leaf turning slightly behind the cover */}
                      <motion.div
                        initial={{ rotateY: -3, opacity: 0.94 }}
                        animate={{
                          rotateY: -104,
                          opacity: [0.94, 0.9, 0.55, 0],
                        }}
                        transition={{
                          duration: 0.56,
                          delay: 0.08,
                          times: [0, 0.48, 0.82, 1],
                          ease: [0.3, 0.06, 0.22, 1],
                        }}
                        style={{
                          transformOrigin: 'left center',
                          transformStyle: 'preserve-3d',
                        }}
                        className="absolute inset-0 rounded-2xl border-r border-black/15 bg-surface shadow-[10px_0_24px_-8px_rgba(35,30,24,0.22)] dark:border-white/15 dark:bg-[#2C2A23]"
                      >
                        <div className="h-full w-full bg-gradient-to-r from-black/[0.06] via-transparent to-black/[0.04]" />
                      </motion.div>

                      {/* Outer book cover leaf tinted with the book's own color, icon & title */}
                      <motion.div
                        initial={{ rotateY: 0, opacity: 1 }}
                        animate={{
                          rotateY: -112,
                          opacity: [1, 0.98, 0.65, 0],
                        }}
                        transition={{
                          duration: 0.6,
                          times: [0, 0.45, 0.8, 1],
                          ease: [0.32, 0.04, 0.22, 1],
                        }}
                        style={{
                          transformOrigin: 'left center',
                          transformStyle: 'preserve-3d',
                          backgroundColor: color,
                          color: previewInk,
                        }}
                        className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl border border-black/15 px-6 text-center shadow-[12px_0_28px_-6px_rgba(32,26,18,0.28)]"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/15 to-transparent"
                        />
                        <span
                          aria-hidden="true"
                          className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-current/25 bg-white/15"
                        >
                          <BookshelfIconGlyph
                            iconId={icon}
                            color={previewInk}
                            sizeClass="h-5 w-5 text-lg"
                          />
                        </span>
                        <span className="line-clamp-2 max-w-[240px] font-serif-zen text-lg font-semibold leading-snug opacity-90">
                          {title || 'Ghi chú nhỏ'}
                        </span>
                      </motion.div>
                    </div>
                  )}
                </div>
              )}

              {/* Gentle Delete Confirmation */}
              {confirmDeleteOpen && note && (
                <div
                  role="alertdialog"
                  aria-label="Xác nhận đặt cuốn sách xuống"
                  className="space-y-3 rounded-2xl border border-[var(--seal-border)] bg-[var(--seal-tint)] p-4"
                >
                  <p className="text-sm font-medium text-ink">
                    Đặt cuốn này xuống nhé?
                  </p>
                  <p className="text-xs text-ink-soft">
                    Ghi chú sẽ được gỡ khỏi kệ sách trên thiết bị này.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(false)}
                      className="zen-btn-secondary !min-h-[38px] !px-4 text-xs"
                    >
                      Giữ lại
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteNote(note.id);
                        onClose();
                      }}
                      className="zen-btn-seal !min-h-[38px] !px-4 text-xs"
                    >
                      Đặt xuống
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-hairline/75 bg-surface/95 px-4 py-3 pb-safe sm:px-6 sm:py-3.5">
          {isFormMode ? (
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (innerMode === 'edit') {
                    setInnerMode('view');
                  } else {
                    onClose();
                  }
                }}
                className="zen-btn-secondary !min-h-[42px] px-5 text-sm"
              >
                Để sau
              </button>
              <button
                type="button"
                disabled={!canSave}
                onClick={() => void handleSave()}
                className="zen-btn-primary !min-h-[42px] px-5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {innerMode === 'create' ? 'Đặt lên kệ' : 'Lưu thay đổi'}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setInnerMode('edit');
                    setShowAppearancePanel(false);
                  }}
                  className="zen-btn-glass inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 px-3 text-xs font-medium text-ink hover:text-sage-deep"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sửa</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenAppearanceEditor}
                  className="zen-btn-glass inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 px-3 text-xs font-medium text-ink hover:text-sage-deep"
                >
                  <Palette className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Đổi màu/icon</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleViewOrientation()}
                  aria-label={
                    orientation === 'lying'
                      ? 'Đổi sang đặt đứng trên kệ'
                      : 'Đổi sang đặt nằm trên kệ'
                  }
                  className="zen-btn-glass inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 px-3 text-xs font-medium text-ink hover:text-sage-deep"
                >
                  <span
                    aria-hidden="true"
                    className={`inline-block rounded-[2px] border border-current opacity-85 ${
                      orientation === 'lying' ? 'h-3.5 w-2' : 'h-2 w-3.5'
                    }`}
                  />
                  <span>{orientation === 'lying' ? 'Đặt đứng' : 'Đặt nằm'}</span>
                </button>

                {/* Export Menu */}
                <div ref={exportMenuRef} className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={exportMenuOpen}
                    aria-label="Xuất ghi chú"
                    onClick={() => setExportMenuOpen((prev) => !prev)}
                    className="zen-btn-glass inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 px-3 text-xs font-medium text-ink hover:text-sage-deep"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Xuất</span>
                  </button>

                  {exportMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Tùy chọn xuất ghi chú"
                      className="absolute bottom-full left-0 z-30 mb-2 w-44 rounded-2xl border border-hairline bg-surface p-1.5 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.28)] dark:bg-[#2B2923] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.7)]"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleExportAction('print')}
                        className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-medium text-ink hover:bg-mist/65"
                      >
                        <Printer className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
                        <span>In</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleExportAction('pdf')}
                        className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-medium text-ink hover:bg-mist/65"
                      >
                        <FileText className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleExportAction('word')}
                        className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-medium text-ink hover:bg-mist/65"
                      >
                        <FileText className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
                        <span>Word (.doc)</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canMoveLeft}
                  onClick={onMoveLeft}
                  aria-label="Dời sách sang trái"
                  title="Dời trái"
                  className="zen-btn-glass inline-flex min-h-[38px] cursor-pointer items-center gap-1 px-2.5 text-xs font-medium text-ink-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Dời trái</span>
                </button>

                <button
                  type="button"
                  disabled={!canMoveRight}
                  onClick={onMoveRight}
                  aria-label="Dời sách sang phải"
                  title="Dời phải"
                  className="zen-btn-glass inline-flex min-h-[38px] cursor-pointer items-center gap-1 px-2.5 text-xs font-medium text-ink-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <span className="hidden sm:inline">Dời phải</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen((p) => !p)}
                  aria-label="Xóa ghi chú này"
                  title="Xóa"
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full border border-hairline px-2.5 text-xs font-medium text-seal-text transition-colors hover:border-[var(--seal-border)] hover:bg-[var(--seal-tint)]"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
