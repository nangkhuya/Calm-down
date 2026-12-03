import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  MoreHorizontal,
  Plus,
  Printer,
} from 'lucide-react';
import {
  ADD_SLOT_ITEM_ID,
  PLANT_ITEM_ID,
  type BookOrientation,
  type BookshelfBlock,
  type BookshelfDraft,
  type BookshelfNote,
  type BookshelfPeriodMode,
} from './bookshelfTypes.ts';
import {
  buildShelfDisplayTiers,
  filterBookshelfOrderByPeriod,
  formatBookshelfPeriodLabel,
  isAnchorInCurrentPeriod,
  stepBookshelfPeriod,
} from './bookshelfUtils.ts';
import {
  BookSpineArt,
  PottedPlantArt,
  WoodenShelfPlank,
} from './BookshelfArtwork.tsx';
import { BookshelfNoteModal } from './BookshelfNoteModal.tsx';
import {
  exportBookshelfNotesAsPdf,
  exportBookshelfNotesAsWord,
  printBookshelfNotes,
} from './bookshelfExport.ts';
import {
  clearBookshelfDraft,
  createBookshelfNote,
  deleteBookshelfNote,
  loadBookshelfDraft,
  loadBookshelfState,
  saveBookshelfDraft,
  saveBookshelfLayoutOrder,
  updateBookshelfNote,
} from '../../../services/storage/bookshelfStorage.ts';

export interface MindfulBookshelfSectionProps {
  prefersReduced: boolean;
}

interface DragState {
  activeId: string;
  pointerX: number;
  pointerY: number;
  targetIndex: number;
  width: number;
  height: number;
}

export const MindfulBookshelfSection: React.FC<MindfulBookshelfSectionProps> = ({
  prefersReduced,
}) => {
  const [notesMap, setNotesMap] = useState<Record<string, BookshelfNote>>({});
  const [order, setOrder] = useState<string[]>([PLANT_ITEM_ID]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [savedDraft, setSavedDraft] = useState<BookshelfDraft | null>(null);

  const [containerWidth, setContainerWidth] = useState<number>(380);
  const shelfRootRef = useRef<HTMLDivElement | null>(null);

  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: 'create' | 'view' | 'edit';
    noteId: string | null;
  }>({ open: false, mode: 'create', noteId: null });

  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [activeDecorId, setActiveDecorId] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');
  const [shelfMenuOpen, setShelfMenuOpen] = useState(false);
  const [shelfExportHint, setShelfExportHint] = useState<string | null>(null);
  const [periodMode, setPeriodMode] = useState<BookshelfPeriodMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const shelfMenuRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Long-press drag-and-drop state (~400ms hold so touch scroll never conflicts)
  const [dragState, setDragState] = useState<DragState | null>(null);
  const pressSessionRef = useRef<{
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    timerId: number | null;
    activated: boolean;
  } | null>(null);
  const suppressNextClickIdRef = useRef<string | null>(null);

  // Initial load from Dexie IndexedDB
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadBookshelfState(), loadBookshelfDraft()])
      .then(([state, draft]) => {
        if (cancelled) return;
        const nextMap: Record<string, BookshelfNote> = {};
        for (const n of state.notes) {
          nextMap[n.id] = n;
        }
        setNotesMap(nextMap);
        setOrder(state.order);
        setSavedDraft(draft);
        setIsLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setIsLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Measure shelf width responsively for dynamic tier item capacity N
  useEffect(() => {
    const el = shelfRootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    setContainerWidth(el.clientWidth || 380);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Shelf options menu outside-click & Escape
  useEffect(() => {
    if (!shelfMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (shelfMenuRef.current && !shelfMenuRef.current.contains(e.target as Node)) {
        setShelfMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShelfMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shelfMenuOpen]);

  // Dismiss decorative item popover on outside tap
  useEffect(() => {
    if (!activeDecorId) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-decor-controls="true"]')) return;
      if (target?.closest(`[data-shelf-item-id="${activeDecorId}"]`)) return;
      setActiveDecorId(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [activeDecorId]);

  const isCompactViewport = containerWidth < 520;

  const visibleOrder = useMemo(
    () => filterBookshelfOrderByPeriod(order, notesMap, periodMode, anchorDate),
    [anchorDate, notesMap, order, periodMode]
  );

  const tiers = useMemo(
    () => buildShelfDisplayTiers(visibleOrder, notesMap, containerWidth, true),
    [containerWidth, notesMap, visibleOrder]
  );

  const allOrderedNotes = useMemo(
    () =>
      order
        .map((id) => notesMap[id])
        .filter((n): n is BookshelfNote => Boolean(n)),
    [notesMap, order]
  );

  const visibleOrderedNotes = useMemo(
    () =>
      visibleOrder
        .map((id) => notesMap[id])
        .filter((n): n is BookshelfNote => Boolean(n)),
    [notesMap, visibleOrder]
  );

  const periodLabel = useMemo(
    () => formatBookshelfPeriodLabel(periodMode, anchorDate),
    [anchorDate, periodMode]
  );

  const isCurrentPeriod = useMemo(
    () => isAnchorInCurrentPeriod(periodMode, anchorDate),
    [anchorDate, periodMode]
  );

  const moveItemToVisibleIndex = useCallback(
    (itemId: string, nextVisibleIndex: number) => {
      const currentVisibleIdx = visibleOrder.indexOf(itemId);
      if (currentVisibleIdx < 0) return;
      const clampedVisibleTarget = Math.max(
        0,
        Math.min(visibleOrder.length - 1, nextVisibleIndex)
      );
      if (clampedVisibleTarget === currentVisibleIdx) return;

      const anchorTargetId = visibleOrder[clampedVisibleTarget];
      if (!anchorTargetId) return;

      setOrder((prev) => {
        const currentIdx = prev.indexOf(itemId);
        if (currentIdx < 0) return prev;
        const next = [...prev];
        next.splice(currentIdx, 1);
        const anchorIdx = next.indexOf(anchorTargetId);
        if (anchorIdx < 0) return prev;
        const insertAt =
          clampedVisibleTarget > currentVisibleIdx ? anchorIdx + 1 : anchorIdx;
        next.splice(insertAt, 0, itemId);
        void saveBookshelfLayoutOrder(next);
        setLiveAnnouncement(`Đã dời sang vị trí thứ ${clampedVisibleTarget + 1} trên kệ.`);
        return next;
      });
    },
    [visibleOrder]
  );

  const moveItemByDelta = useCallback(
    (itemId: string, delta: -1 | 1) => {
      const idx = visibleOrder.indexOf(itemId);
      if (idx < 0) return;
      moveItemToVisibleIndex(itemId, idx + delta);
    },
    [moveItemToVisibleIndex, visibleOrder]
  );

  // Compute nearest drop index based on bounding rects of visible movable items
  const computeDropTargetIndex = useCallback(
    (clientX: number, clientY: number, activeId: string): number => {
      const activeIdx = visibleOrder.indexOf(activeId);
      if (activeIdx < 0) return 0;

      let bestIdx = activeIdx;
      let bestDist = Number.POSITIVE_INFINITY;

      visibleOrder.forEach((id, idx) => {
        const el = itemRefs.current[id];
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        // Weight vertical distance moderately so both tier rows and lying stacks remain accurate
        const dx = clientX - cx;
        const dy = (clientY - cy) * 1.5;
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      return bestIdx;
    },
    [visibleOrder]
  );

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const session = pressSessionRef.current;
      if (!session || event.pointerId !== session.pointerId) return;

      if (!session.activated) {
        const dx = event.clientX - session.startX;
        const dy = event.clientY - session.startY;
        // User scrolled or swiped before 400ms -> cancel drag immediately so page scroll wins
        if (dx * dx + dy * dy > 64) {
          if (session.timerId !== null) {
            window.clearTimeout(session.timerId);
          }
          pressSessionRef.current = null;
        }
        return;
      }

      event.preventDefault();
      const targetIndex = computeDropTargetIndex(
        event.clientX,
        event.clientY,
        session.id
      );
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              pointerX: event.clientX,
              pointerY: event.clientY,
              targetIndex,
            }
          : null
      );
    };

    const finishPointerSession = (event: PointerEvent) => {
      const session = pressSessionRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      if (session.timerId !== null) {
        window.clearTimeout(session.timerId);
      }

      const wasActivated = session.activated;
      const draggedId = session.id;
      pressSessionRef.current = null;

      if (wasActivated) {
        suppressNextClickIdRef.current = draggedId;
        window.setTimeout(() => {
          if (suppressNextClickIdRef.current === draggedId) {
            suppressNextClickIdRef.current = null;
          }
        }, 120);

        setDragState((currentDrag) => {
          if (currentDrag) {
            moveItemToVisibleIndex(currentDrag.activeId, currentDrag.targetIndex);
          }
          return null;
        });
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', finishPointerSession);
    window.addEventListener('pointercancel', finishPointerSession);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishPointerSession);
      window.removeEventListener('pointercancel', finishPointerSession);
    };
  }, [computeDropTargetIndex, moveItemToVisibleIndex]);

  const startLongPress = (id: string, event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (pressSessionRef.current?.timerId) {
      window.clearTimeout(pressSessionRef.current.timerId);
    }

    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    const rect = event.currentTarget.getBoundingClientRect();

    const timerId = window.setTimeout(() => {
      if (!pressSessionRef.current || pressSessionRef.current.id !== id) return;
      pressSessionRef.current.activated = true;
      setActiveDecorId(null);
      setDragState({
        activeId: id,
        pointerX: startX,
        pointerY: startY,
        targetIndex: Math.max(0, visibleOrder.indexOf(id)),
        width: rect.width,
        height: rect.height,
      });
    }, 400);

    pressSessionRef.current = {
      id,
      pointerId,
      startX,
      startY,
      timerId,
      activated: false,
    };
  };

  const handleCreateNote = async (input: {
    title: string;
    content: BookshelfBlock[];
    color: string;
    icon: string;
    orientation: BookOrientation;
  }) => {
    const { note, order: nextOrder } = await createBookshelfNote(input);
    setNotesMap((prev) => ({ ...prev, [note.id]: note }));
    setOrder(nextOrder);
    setSavedDraft(null);
    if (!isAnchorInCurrentPeriod(periodMode, anchorDate)) {
      setAnchorDate(new Date());
    }
    setNewlyAddedId(note.id);
    window.setTimeout(() => {
      setNewlyAddedId((curr) => (curr === note.id ? null : curr));
    }, 750);
  };

  const handleUpdateNote = async (
    noteId: string,
    patch: {
      title: string;
      content: BookshelfBlock[];
      color: string;
      icon: string;
      orientation?: BookOrientation;
    }
  ) => {
    const updated = await updateBookshelfNote(noteId, patch);
    if (updated) {
      setNotesMap((prev) => ({ ...prev, [updated.id]: updated }));
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    const nextOrder = await deleteBookshelfNote(noteId);
    setNotesMap((prev) => {
      const copy = { ...prev };
      delete copy[noteId];
      return copy;
    });
    setOrder(nextOrder);
  };

  const handleShelfExportAll = async (kind: 'print' | 'pdf' | 'word') => {
    setShelfMenuOpen(false);
    const exportList = visibleOrderedNotes;
    if (exportList.length === 0) return;
    if (kind === 'print') {
      printBookshelfNotes(exportList);
    } else if (kind === 'word') {
      exportBookshelfNotesAsWord(exportList);
      setShelfExportHint('Đã tải xuống kệ sách dạng Word (.doc).');
    } else {
      const res = await exportBookshelfNotesAsPdf(exportList);
      setShelfExportHint(res.hint ?? 'Đã tải xuống kệ sách dạng PDF.');
    }
  };

  const activeModalNote = modalState.noteId ? notesMap[modalState.noteId] ?? null : null;
  const activeModalIdx = modalState.noteId ? visibleOrder.indexOf(modalState.noteId) : -1;

  return (
    <section
      ref={shelfRootRef}
      aria-label="Kệ sách ghi chú"
      className="mx-auto mt-6 w-full max-w-3xl pb-8 pt-2 sm:mt-7 sm:pb-6"
    >
      {/* Subtle Shelf Header & Shelf-level Menu */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="font-serif-zen text-lg font-medium text-ink sm:text-xl">
            Kệ sách ghi chú
          </h2>
          <span className="font-mono-tabular text-xs text-ink-faint">
            · {visibleOrderedNotes.length} cuốn
          </span>
        </div>

        {/* Subtle Shelf Menu ("Xuất cả kệ") */}
        <div ref={shelfMenuRef} className="relative shrink-0">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={shelfMenuOpen}
            aria-label="Tùy chọn kệ sách"
            onClick={() => setShelfMenuOpen((prev) => !prev)}
            className="zen-btn-glass inline-flex !min-h-[36px] !min-w-[36px] items-center justify-center gap-1.5 px-2.5 text-xs font-medium text-ink-soft hover:text-ink"
          >
            <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">Xuất cả kệ</span>
          </button>

          {shelfMenuOpen && (
            <div
              role="menu"
              aria-label="Xuất cả kệ sách"
              className="zen-notification-surface absolute right-0 top-full z-40 mt-2 w-52 rounded-2xl border p-2 shadow-[0_18px_40px_-12px_rgba(43,42,38,0.26)] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.68)]"
            >
              <p className="px-2.5 pb-1.5 pt-0.5 text-[11px] font-medium text-ink-soft">
                {visibleOrderedNotes.length === allOrderedNotes.length
                  ? `Xuất cả kệ (${visibleOrderedNotes.length} cuốn)`
                  : `Xuất kỳ đang xem (${visibleOrderedNotes.length} cuốn)`}
              </p>
              {visibleOrderedNotes.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-ink-faint">
                  Khi có ghi chú trong khoảng thời gian này, bạn có thể xuất tại đây.
                </p>
              ) : (
                <div className="space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleShelfExportAll('print')}
                    className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-white/70 dark:hover:bg-white/10"
                  >
                    <Printer className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
                    <span>In</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleShelfExportAll('pdf')}
                    className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-white/70 dark:hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleShelfExportAll('word')}
                    className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-white/70 dark:hover:bg-white/10"
                  >
                    <FileText className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
                    <span>Word (.doc)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Period Filter Bar (< Ngày / Tuần / Tháng >) placed directly below the heading */}
      <div className="mb-3.5 mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setAnchorDate((prev) => stepBookshelfPeriod(periodMode, prev, -1))
            }
            aria-label={
              periodMode === 'day'
                ? 'Ngày trước'
                : periodMode === 'week'
                  ? 'Tuần trước'
                  : 'Tháng trước'
            }
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper/75 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink dark:bg-white/[0.06]"
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          </button>

          <span className="truncate px-1 font-mono-tabular text-xs font-medium text-ink sm:text-[13px]">
            {periodLabel}
          </span>

          <button
            type="button"
            onClick={() =>
              setAnchorDate((prev) => stepBookshelfPeriod(periodMode, prev, 1))
            }
            aria-label={
              periodMode === 'day'
                ? 'Ngày sau'
                : periodMode === 'week'
                  ? 'Tuần sau'
                  : 'Tháng sau'
            }
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper/75 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink dark:bg-white/[0.06]"
          >
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          </button>

          {!isCurrentPeriod && (
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="ml-0.5 cursor-pointer rounded-full border border-hairline bg-paper/75 px-2.5 py-0.5 text-[11px] font-medium text-sage-deep transition-colors hover:border-sage/45 hover:bg-mist/45 dark:bg-white/[0.06]"
            >
              Hôm nay
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Lọc ghi chú theo ngày, tuần hoặc tháng"
          className="inline-flex shrink-0 items-center rounded-full border border-hairline bg-paper/85 p-0.5 dark:bg-white/[0.05]"
        >
          {(
            [
              { id: 'day', label: 'Ngày' },
              { id: 'week', label: 'Tuần' },
              { id: 'month', label: 'Tháng' },
            ] as const
          ).map((option) => {
            const active = periodMode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPeriodMode(option.id)}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                  active
                    ? 'bg-[var(--sage-deep)] text-white shadow-xs dark:bg-[#55695A] dark:text-[#F6F1E7]'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {shelfExportHint && (
        <p className="mb-3 rounded-xl border border-sage/35 bg-mist/60 px-3 py-2 text-xs text-ink">
          {shelfExportHint}
        </p>
      )}

      {/* Accessible screen-reader live region for keyboard/button reorders */}
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Multi-tier Bookshelf */}
      <div className={`space-y-6 transition-opacity duration-200 ${isLoaded ? 'opacity-100' : 'opacity-60'}`}>
        {tiers.map((tierSlots, tierIdx) => {
          const renderBookSlotItem = (
            note: BookshelfNote,
            orientation: BookOrientation,
            inStack: boolean
          ) => {
            const globalIdx = visibleOrder.indexOf(note.id);
            const draggedIdx = dragState ? visibleOrder.indexOf(dragState.activeId) : -1;
            const isDragged = dragState?.activeId === note.id;
            const isDropTarget =
              dragState !== null &&
              dragState.activeId !== note.id &&
              dragState.targetIndex === globalIdx;
            const isDropSlotBefore = isDropTarget && draggedIdx > globalIdx;
            const isDropSlotAfter = isDropTarget && draggedIdx < globalIdx;

            const shiftClass =
              dragState && !isDragged
                ? inStack
                  ? globalIdx >= dragState.targetIndex && globalIdx < draggedIdx
                    ? '-translate-y-0.5'
                    : globalIdx <= dragState.targetIndex && globalIdx > draggedIdx
                      ? 'translate-y-0.5'
                      : ''
                  : globalIdx >= dragState.targetIndex && globalIdx < draggedIdx
                    ? 'translate-x-1.5'
                    : globalIdx <= dragState.targetIndex && globalIdx > draggedIdx
                      ? '-translate-x-1.5'
                      : ''
                : '';

            const isNew = newlyAddedId === note.id;
            const isOpenBook = modalState.open && modalState.noteId === note.id;

            return (
              <motion.div
                key={note.id}
                ref={(el) => {
                  itemRefs.current[note.id] = el;
                }}
                data-shelf-item-id={note.id}
                data-movable-shelf-id={note.id}
                role={inStack ? undefined : 'listitem'}
                layout={!prefersReduced && !dragState}
                initial={
                  isNew && !prefersReduced
                    ? { opacity: 0, x: 22, y: -10 }
                    : false
                }
                animate={{ opacity: isDragged ? 0.28 : 1, x: 0, y: 0 }}
                transition={{ duration: prefersReduced ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] }}
                className={`relative shrink-0 transition-transform duration-200 ${shiftClass}`}
              >
                {isDropSlotBefore && (
                  <span
                    aria-hidden="true"
                    className={
                      inStack
                        ? 'pointer-events-none absolute -bottom-[2px] left-1 right-1 z-30 h-[3px] rounded-full bg-sage-deep/85'
                        : 'pointer-events-none absolute -left-1 bottom-2 top-3 z-30 w-1 rounded-full bg-sage-deep/85'
                    }
                  />
                )}
                {isDropSlotAfter && (
                  <span
                    aria-hidden="true"
                    className={
                      inStack
                        ? 'pointer-events-none absolute -top-[2px] left-1 right-1 z-30 h-[3px] rounded-full bg-sage-deep/85'
                        : 'pointer-events-none absolute -right-1 bottom-2 top-3 z-30 w-1 rounded-full bg-sage-deep/85'
                    }
                  />
                )}

                <button
                  type="button"
                  onPointerDown={(e) => startLongPress(note.id, e)}
                  onClick={() => {
                    if (suppressNextClickIdRef.current === note.id) return;
                    setActiveDecorId(null);
                    setModalState({ open: true, mode: 'view', noteId: note.id });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      moveItemByDelta(note.id, -1);
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      moveItemByDelta(note.id, 1);
                    }
                  }}
                  aria-label={`Sách ghi chú${orientation === 'lying' ? ' (đặt nằm)' : ''}: ${note.title}. Nhấn để mở, hoặc giữ kéo / dùng mũi tên trái phải để dời chỗ.`}
                  className={`group block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] ${
                    orientation === 'lying' ? 'rounded-[5px]' : 'rounded-t-[6px]'
                  } ${isDragged ? 'touch-none' : ''}`}
                >
                  <BookSpineArt
                    note={note}
                    orientation={orientation}
                    isLifted={isOpenBook || isDragged}
                    isCompactViewport={isCompactViewport}
                  />
                </button>
              </motion.div>
            );
          };

          return (
            <div key={`tier-${tierIdx}`} className="relative">
              {/* Items resting directly on the shelf surface */}
              <div
                role="list"
                aria-label={`Tầng kệ ${tierIdx + 1}`}
                className="relative z-10 flex min-h-[138px] items-end justify-start gap-1 px-3 sm:min-h-[154px] sm:gap-1.5 sm:px-5"
              >
                {tierSlots.map((slot) => {
                  if (slot.kind === 'add') {
                    return (
                      <div
                        key={ADD_SLOT_ITEM_ID}
                        role="listitem"
                        className="ml-1.5 flex shrink-0 flex-col items-center pb-2 sm:ml-2.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setModalState({ open: true, mode: 'create', noteId: null })
                          }
                          aria-label="Thêm một ghi chú mới lên kệ"
                          className="group inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-dashed border-ink-soft/45 bg-surface/85 text-sage-deep shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-sage-deep hover:bg-mist/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] dark:border-white/25 dark:bg-[#2B2923]/85 sm:h-12 sm:w-12"
                        >
                          <Plus
                            className="h-5 w-5 transition-transform duration-200 group-hover:scale-110"
                            strokeWidth={1.85}
                            aria-hidden="true"
                          />
                        </button>
                        <span className="mt-1.5 max-w-[82px] text-center text-[11px] leading-tight text-ink-soft/80">
                          Thêm một ghi chú
                        </span>
                      </div>
                    );
                  }

                  if (slot.kind === 'plant') {
                    const itemId = slot.id;
                    const globalIdx = visibleOrder.indexOf(itemId);
                    const draggedIdx = dragState ? visibleOrder.indexOf(dragState.activeId) : -1;
                    const isDragged = dragState?.activeId === itemId;
                    const isDropTarget =
                      dragState !== null &&
                      dragState.activeId !== itemId &&
                      dragState.targetIndex === globalIdx;
                    const isDropSlotBefore = isDropTarget && draggedIdx > globalIdx;
                    const isDropSlotAfter = isDropTarget && draggedIdx < globalIdx;
                    const shiftClass =
                      dragState && !isDragged
                        ? globalIdx >= dragState.targetIndex && globalIdx < draggedIdx
                          ? 'translate-x-1.5'
                          : globalIdx <= dragState.targetIndex && globalIdx > draggedIdx
                            ? '-translate-x-1.5'
                            : ''
                        : '';
                    const itemLabel = 'Chậu cây lá xanh (vật trang trí)';
                    const showControls = activeDecorId === itemId;

                    return (
                      <div
                        key={itemId}
                        ref={(el) => {
                          itemRefs.current[itemId] = el;
                        }}
                        data-shelf-item-id={itemId}
                        data-movable-shelf-id={itemId}
                        role="listitem"
                        className={`relative mr-1 shrink-0 transition-transform duration-200 sm:mr-1.5 ${shiftClass} ${
                          isDragged ? 'opacity-25' : 'opacity-100'
                        }`}
                      >
                        {isDropSlotBefore && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-1 bottom-2 top-3 z-30 w-1 rounded-full bg-sage-deep/85"
                          />
                        )}
                        {isDropSlotAfter && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-1 bottom-2 top-3 z-30 w-1 rounded-full bg-sage-deep/85"
                          />
                        )}

                        {showControls && (
                          <div
                            data-decor-controls="true"
                            className="absolute -top-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-hairline bg-surface/95 px-1.5 py-1 shadow-md dark:bg-[#2B2923]"
                          >
                            <button
                              type="button"
                              disabled={globalIdx <= 0}
                              onClick={() => moveItemByDelta(itemId, -1)}
                              aria-label={`Dời ${itemLabel} sang trái`}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-mist/70 disabled:opacity-30"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
                            </button>
                            <button
                              type="button"
                              disabled={globalIdx >= visibleOrder.length - 1}
                              onClick={() => moveItemByDelta(itemId, 1)}
                              aria-label={`Dời ${itemLabel} sang phải`}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-mist/70 disabled:opacity-30"
                            >
                              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onPointerDown={(e) => startLongPress(itemId, e)}
                          onClick={() => {
                            if (suppressNextClickIdRef.current === itemId) return;
                            setActiveDecorId((prev) => (prev === itemId ? null : itemId));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowLeft') {
                              e.preventDefault();
                              moveItemByDelta(itemId, -1);
                            } else if (e.key === 'ArrowRight') {
                              e.preventDefault();
                              moveItemByDelta(itemId, 1);
                            }
                          }}
                          aria-label={`${itemLabel}. Nhấn giữ kéo thả hoặc dùng phím mũi tên trái phải để dời vị trí.`}
                          className={`group relative -mb-[3px] block cursor-grab rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] active:cursor-grabbing ${
                            isDragged ? 'touch-none' : ''
                          }`}
                        >
                          <PottedPlantArt className="h-[100px] w-[86px] transition-transform duration-200 group-hover:-translate-y-0.5 sm:h-[116px] sm:w-[98px]" />
                        </button>
                      </div>
                    );
                  }

                  if (slot.kind === 'lying-stack') {
                    return (
                      <div
                        key={`stack-${slot.ids[0]}`}
                        role="listitem"
                        className="flex shrink-0 flex-col-reverse items-center gap-[1px]"
                      >
                        {slot.ids.map((noteId) => {
                          const note = notesMap[noteId];
                          if (!note) return null;
                          return renderBookSlotItem(note, 'lying', true);
                        })}
                      </div>
                    );
                  }

                  const note = notesMap[slot.id];
                  if (!note) return null;
                  return renderBookSlotItem(note, 'standing', false);
                })}
              </div>

              {/* Reddish-brown shelf plank with pale grain and grey brackets */}
              <div className="relative z-0">
                <WoodenShelfPlank />
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-2 px-1 text-center text-[11.5px] text-ink-faint">
        {visibleOrderedNotes.length === 0 && allOrderedNotes.length > 0
          ? `Trong ${periodMode === 'day' ? 'ngày' : periodMode === 'week' ? 'tuần' : 'tháng'} này chưa có ghi chú nào · Bấm < hoặc > để xem thời gian khác.`
          : 'Chạm vào cuốn sách để đọc lại, hoặc nhấn giữ nhẹ để dời chỗ trên kệ.'}
      </p>

      {/* Floating Drag Ghost Preview */}
      {dragState &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden="true"
            style={{
              left: `${dragState.pointerX}px`,
              top: `${dragState.pointerY}px`,
              transform: 'translate(-50%, -65%) scale(1.06)',
            }}
            className="pointer-events-none fixed z-[80] opacity-90 drop-shadow-[0_18px_28px_rgba(35,30,24,0.34)]"
          >
            {dragState.activeId === PLANT_ITEM_ID ? (
              <PottedPlantArt />
            ) : notesMap[dragState.activeId] ? (
              <BookSpineArt
                note={notesMap[dragState.activeId]}
                orientation={notesMap[dragState.activeId].orientation ?? 'standing'}
                isLifted
                isCompactViewport={isCompactViewport}
              />
            ) : null}
          </div>,
          document.body
        )}

      {/* Add / View / Edit Note Modal */}
      <BookshelfNoteModal
        open={modalState.open}
        mode={modalState.mode}
        note={activeModalNote}
        initialDraft={modalState.mode === 'create' ? savedDraft : null}
        canMoveLeft={activeModalIdx > 0}
        canMoveRight={activeModalIdx >= 0 && activeModalIdx < visibleOrder.length - 1}
        onMoveLeft={() => {
          if (activeModalNote) moveItemByDelta(activeModalNote.id, -1);
        }}
        onMoveRight={() => {
          if (activeModalNote) moveItemByDelta(activeModalNote.id, 1);
        }}
        onSaveDraft={(draft) => {
          setSavedDraft(draft);
          void saveBookshelfDraft(draft);
        }}
        onClearDraft={() => {
          setSavedDraft(null);
          void clearBookshelfDraft();
        }}
        onCreateNote={handleCreateNote}
        onUpdateNote={handleUpdateNote}
        onDeleteNote={handleDeleteNote}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        prefersReduced={prefersReduced}
      />
    </section>
  );
};
