import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Hash,
  Layers,
  List,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useMindfulnessBellDeferral } from '../../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../../hooks/usePreferences.tsx';
import { mindfulnessBellAudio } from '../../../services/bell/mindfulnessBellAudio.ts';
import { recordPracticeSession } from '../../../services/storage/db.ts';
import {
  ANATOMY_LAYERS,
  BODY_PARTS_32,
  BODY_PART_GROUPS,
  BODY_REGION_LABELS,
  type BodyPartItem,
} from './bodyContemplationData.ts';
import {
  GUIDED_PACE_OPTIONS,
  SCAN_ORDER_OPTIONS,
  computeContemplationProgress,
  computeLayerOpacities,
  filterBodyPartsByGroup,
  getBodyPartById,
  getElementCounts,
  getNearestAnatomyLayer,
  getOrderedBodyParts,
  loadBodyContemplationState,
  markPartContemplated,
  saveBodyContemplationState,
  toggleContemplatedPart,
  type BodyContemplationPersistedState,
  type GroupFilterMode,
  type GuidedPaceSeconds,
  type ScanOrderMode,
} from './bodyContemplationEngine.ts';
import { BodyAtlasSvg } from './BodyAtlasSvg.tsx';
import { MicroAnatomyLoupe } from './MicroAnatomyLoupe.tsx';

const ELEMENT_COUNTS = getElementCounts(BODY_PARTS_32);

export const BodyContemplationSection: React.FC = () => {
  const { preferences, resolvedTheme } = usePreferences();
  const isDark = resolvedTheme === 'dark';
  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const initialLoadedRef = useRef<BodyContemplationPersistedState | null>(null);
  if (initialLoadedRef.current === null) {
    initialLoadedRef.current = loadBodyContemplationState();
  }
  const initialPersisted = initialLoadedRef.current;

  const [persisted, setPersisted] = useState<BodyContemplationPersistedState>(initialPersisted);
  const [groupFilter, setGroupFilter] = useState<GroupFilterMode>('all');
  const [activePartId, setActivePartId] = useState<number>(() => {
    const initialList = getOrderedBodyParts(initialPersisted.scanOrder);
    return initialList[0]?.id ?? 1;
  });
  const [hoveredPartId, setHoveredPartId] = useState<number | null>(null);
  const [depthPercent, setDepthPercent] = useState<number>(() => {
    const initialList = getOrderedBodyParts(initialPersisted.scanOrder);
    return initialList[0]?.idealDepthPercent ?? 0;
  });
  const [compositeAll, setCompositeAll] = useState(false);
  const [showAllPins, setShowAllPins] = useState(false);
  const [showAttributes, setShowAttributes] = useState(true);
  const [mobileGridOpen, setMobileGridOpen] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const [isGuidedRunning, setIsGuidedRunning] = useState(false);
  const [secondsInStep, setSecondsInStep] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [roundNotice, setRoundNotice] = useState<string | null>(null);

  const activeRowRef = useRef<HTMLButtonElement | null>(null);
  const activeStripRef = useRef<HTMLButtonElement | null>(null);
  const modalStripRef = useRef<HTMLButtonElement | null>(null);
  const sessionStartRef = useRef<number | null>(null);
  const swipeTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Defer ambient bell while user runs guided contemplation or fullscreen sitting mode
  useMindfulnessBellDeferral('body-contemplation-32', isGuidedRunning || fullscreenOpen);

  useEffect(() => {
    saveBodyContemplationState(persisted);
  }, [persisted]);

  const orderedParts = useMemo(
    () => getOrderedBodyParts(persisted.scanOrder),
    [persisted.scanOrder]
  );

  const visibleParts = useMemo(() => {
    if (persisted.scanOrder === 'taca-pancaka') return orderedParts;
    return filterBodyPartsByGroup(orderedParts, groupFilter);
  }, [orderedParts, groupFilter, persisted.scanOrder]);

  const activePart = useMemo(() => getBodyPartById(activePartId), [activePartId]);
  const previewPart = useMemo(
    () => (hoveredPartId !== null ? getBodyPartById(hoveredPartId) : activePart),
    [hoveredPartId, activePart]
  );

  const activeIndexInSequence = useMemo(() => {
    const idx = visibleParts.findIndex((p) => p.id === activePartId);
    return idx >= 0 ? idx : 0;
  }, [visibleParts, activePartId]);

  const contemplatedSet = useMemo(
    () => new Set<number>(persisted.contemplatedIds),
    [persisted.contemplatedIds]
  );

  const overallProgress = useMemo(
    () => computeContemplationProgress(persisted.contemplatedIds, BODY_PARTS_32),
    [persisted.contemplatedIds]
  );

  const sequenceProgress = useMemo(
    () => computeContemplationProgress(persisted.contemplatedIds, orderedParts),
    [persisted.contemplatedIds, orderedParts]
  );

  const layerOpacities = useMemo(
    () =>
      computeLayerOpacities(depthPercent, {
        compositeAll,
        focusedLayer: previewPart.layer,
      }),
    [depthPercent, compositeAll, previewPart.layer]
  );

  const nearestLayer = useMemo(() => getNearestAnatomyLayer(depthPercent), [depthPercent]);

  const activeGroupMeta = useMemo(
    () => BODY_PART_GROUPS.find((g) => g.id === activePart.group) ?? BODY_PART_GROUPS[0],
    [activePart.group]
  );

  const ringGentleBell = useCallback(() => {
    if (!persisted.bellEnabled) return;
    void mindfulnessBellAudio.playBell(0.28, true);
  }, [persisted.bellEnabled]);

  const selectPart = useCallback(
    (partId: number, autoPeel = true) => {
      const part = getBodyPartById(partId);
      setActivePartId(part.id);
      setSecondsInStep(0);
      if (autoPeel && !compositeAll) {
        setDepthPercent(part.idealDepthPercent);
      }
    },
    [compositeAll]
  );

  const handleChangeScanOrder = useCallback(
    (nextMode: ScanOrderMode) => {
      setIsGuidedRunning(false);
      setSecondsInStep(0);
      setRoundNotice(null);
      setPersisted((prev) => ({ ...prev, scanOrder: nextMode }));
      if (nextMode === 'taca-pancaka') {
        setGroupFilter('all');
      }
      const nextList = getOrderedBodyParts(nextMode);
      const first = nextList[0];
      if (first) {
        setActivePartId(first.id);
        if (!compositeAll) {
          setDepthPercent(first.idealDepthPercent);
        }
      }
    },
    [compositeAll]
  );

  const handleChangeGroupFilter = useCallback(
    (nextGroup: GroupFilterMode) => {
      setGroupFilter(nextGroup);
      setIsGuidedRunning(false);
      setSecondsInStep(0);
      const nextList = filterBodyPartsByGroup(orderedParts, nextGroup);
      if (nextList.length > 0 && !nextList.some((p) => p.id === activePartId)) {
        selectPart(nextList[0].id);
      }
    },
    [orderedParts, activePartId, selectPart]
  );

  const handleStep = useCallback(
    (delta: -1 | 1, markCurrent = false) => {
      if (visibleParts.length === 0) return;
      if (markCurrent) {
        setPersisted((prev) => {
          const { state, justCompletedFullRound } = markPartContemplated(prev, activePartId);
          if (justCompletedFullRound) {
            setRoundNotice('Bạn đã quán trọn 32 phần thân thể trong sự tỉnh lặng.');
          }
          return state;
        });
      }
      const nextIdx = (activeIndexInSequence + delta + visibleParts.length) % visibleParts.length;
      selectPart(visibleParts[nextIdx].id);
    },
    [visibleParts, activeIndexInSequence, activePartId, selectPart]
  );

  const handleToggleGuided = useCallback(() => {
    setRoundNotice(null);
    setIsGuidedRunning((prev) => {
      const next = !prev;
      if (next) {
        sessionStartRef.current = Date.now();
        ringGentleBell();
      }
      return next;
    });
  }, [ringGentleBell]);

  const handleResetMarks = useCallback(() => {
    setIsGuidedRunning(false);
    setSecondsInStep(0);
    setRoundNotice(null);
    setPersisted((prev) => ({
      ...prev,
      contemplatedIds: [],
    }));
  }, []);

  // Guided auto-advance timer (smooth 1s cadence synced with paceSeconds)
  useEffect(() => {
    if (!isGuidedRunning || visibleParts.length === 0) return;
    const timer = window.setInterval(() => {
      setSecondsInStep((prevSec) => {
        if (prevSec + 1 < persisted.paceSeconds) {
          return prevSec + 1;
        }

        const currentPart = visibleParts[activeIndexInSequence];
        if (currentPart) {
          setPersisted((prev) => {
            const { state, justCompletedFullRound } = markPartContemplated(prev, currentPart.id);
            if (justCompletedFullRound) {
              setRoundNotice('Hoàn tất một vòng quán trọn 32 thể trược — an trú vài nhịp thở nhẹ.');
            }
            return state;
          });
        }

        const nextIdx = activeIndexInSequence + 1;
        if (nextIdx >= visibleParts.length) {
          setIsGuidedRunning(false);
          ringGentleBell();
          const elapsedSec = sessionStartRef.current
            ? Math.max(30, Math.round((Date.now() - sessionStartRef.current) / 1000))
            : visibleParts.length * persisted.paceSeconds;
          void recordPracticeSession('body-contemplation-32', elapsedSec);
          setRoundNotice(
            persisted.scanOrder === 'taca-pancaka'
              ? 'Đã hoàn tất vòng quán 5 phần đầu (Taca-pañcaka). Hít thở sâu và thư giãn.'
              : 'Đã hoàn tất lượt quán chiếu. Hãy nghỉ yên vài hơi thở nhẹ nhàng.'
          );
          return 0;
        }

        const nextPart = visibleParts[nextIdx];
        if (currentPart && nextPart.group !== currentPart.group) {
          ringGentleBell();
        }
        setActivePartId(nextPart.id);
        if (!compositeAll) {
          setDepthPercent(nextPart.idealDepthPercent);
        }
        return 0;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    isGuidedRunning,
    visibleParts,
    activeIndexInSequence,
    persisted.paceSeconds,
    persisted.scanOrder,
    compositeAll,
    ringGentleBell,
  ]);

  const prevSyncedPartRef = useRef<number>(activePartId);

  // Keep active item smoothly visible inside its own scroll container (never scrolls outer page)
  useEffect(() => {
    const partChanged = prevSyncedPartRef.current !== activePartId;
    prevSyncedPartRef.current = activePartId;
    if (!partChanged && !fullscreenOpen) return;

    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';

    const scrollChildIntoVerticalParent = (el: HTMLElement | null) => {
      if (!el || el.offsetParent === null) return;
      let parent = el.parentElement;
      while (parent && parent.scrollHeight <= parent.clientHeight + 2) {
        parent = parent.parentElement;
      }
      if (!parent || parent === document.documentElement || parent === document.body) return;
      const pRect = parent.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      const pad = 28; // leave room for sticky group header
      if (eRect.top < pRect.top + pad) {
        parent.scrollTo({ top: parent.scrollTop - (pRect.top + pad - eRect.top), behavior });
      } else if (eRect.bottom > pRect.bottom - 8) {
        parent.scrollTo({ top: parent.scrollTop + (eRect.bottom - pRect.bottom + 8), behavior });
      }
    };

    const scrollChildIntoHorizontalParent = (el: HTMLElement | null) => {
      if (!el || el.offsetParent === null) return;
      const parent = el.parentElement;
      if (!parent || parent.scrollWidth <= parent.clientWidth + 2) return;
      const targetLeft = el.offsetLeft - parent.clientWidth / 2 + el.clientWidth / 2;
      parent.scrollTo({ left: Math.max(0, targetLeft), behavior });
    };

    if (partChanged) {
      scrollChildIntoVerticalParent(activeRowRef.current);
      scrollChildIntoHorizontalParent(activeStripRef.current);
    }
    if (fullscreenOpen) {
      scrollChildIntoHorizontalParent(modalStripRef.current);
    }
  }, [activePartId, fullscreenOpen, prefersReduced]);

  // Keyboard shortcuts while fullscreen focus modal is open
  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setFullscreenOpen(false);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT') return;
        e.preventDefault();
        handleStep(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT') return;
        e.preventDefault();
        handleStep(-1);
      } else if (e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          e.preventDefault();
          handleToggleGuided();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [fullscreenOpen, handleStep, handleToggleGuided]);

  // Gentle horizontal touch swipe on info card for mobile/tablet thumb stepping
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    swipeTouchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = swipeTouchStartRef.current;
    swipeTouchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      handleStep(dx < 0 ? 1 : -1);
    }
  };

  const handleSectionKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (fullscreenOpen) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleStep(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleStep(-1);
    }
  };

  const groupedCanonicalView =
    (persisted.scanOrder === 'canonical-asc' || persisted.scanOrder === 'canonical-desc') &&
    groupFilter === 'all';

  const activeScanMeta =
    SCAN_ORDER_OPTIONS.find((opt) => opt.id === persisted.scanOrder) ?? SCAN_ORDER_OPTIONS[0];
  const isCurrentDone = contemplatedSet.has(activePart.id);
  const stepProgressPct = isGuidedRunning
    ? Math.min(100, Math.round(((secondsInStep + 1) / persisted.paceSeconds) * 100))
    : 0;
  const activeBarPercent =
    persisted.scanOrder === 'taca-pancaka' ? sequenceProgress.percent : overallProgress.percent;

  const renderScanOrderTabs = (compact = false) => (
    <div
      role="tablist"
      aria-label="Trình tự quán chiếu 32 thể trược"
      className="zen-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-hairline bg-[#EFE9DD]/70 p-0.5 fresh:bg-[#E2ECF4]/80 dark:bg-white/[0.05]"
    >
      {SCAN_ORDER_OPTIONS.map((opt) => {
        const active = persisted.scanOrder === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            title={opt.description}
            onClick={() => handleChangeScanOrder(opt.id)}
            className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg font-medium transition-all ${
              compact ? 'min-h-[30px] px-2 text-[11px]' : 'min-h-[32px] px-2.5 text-xs'
            } ${
              active
                ? 'bg-white text-ink shadow-xs fresh:bg-white fresh:text-ink dark:bg-[#38352E] dark:text-[#EDE6D8]'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );

  const renderOptionsCluster = () => (
    <div className="flex flex-wrap items-center gap-1.5">
      {/* Pace selector (seconds per body part) */}
      <div
        role="group"
        aria-label="Nhịp chuyển mỗi phần thân thể"
        className="inline-flex items-center gap-0.5 rounded-lg border border-hairline bg-paper/75 p-0.5 dark:bg-white/[0.04]"
      >
        {GUIDED_PACE_OPTIONS.map((sec: GuidedPaceSeconds) => {
          const active = persisted.paceSeconds === sec;
          return (
            <button
              key={sec}
              type="button"
              onClick={() => {
                setPersisted((prev) => ({ ...prev, paceSeconds: sec }));
                setSecondsInStep(0);
              }}
              className={`font-mono-tabular min-h-[28px] cursor-pointer whitespace-nowrap rounded-md px-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-surface text-ink shadow-xs dark:bg-[#38352E]'
                  : 'text-ink-faint hover:text-ink'
              }`}
            >
              {sec}s
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() =>
          setPersisted((prev) => ({ ...prev, bellEnabled: !prev.bellEnabled }))
        }
        aria-pressed={persisted.bellEnabled}
        aria-label={
          persisted.bellEnabled ? 'Tắt tiếng chuông chuyển nhóm' : 'Bật tiếng chuông chuyển nhóm'
        }
        title={persisted.bellEnabled ? 'Chuông nhẹ đang bật' : 'Chuông nhẹ đang tắt'}
        className={`inline-flex min-h-[32px] min-w-[32px] cursor-pointer items-center justify-center rounded-lg border transition-colors ${
          persisted.bellEnabled
            ? 'border-sage/50 bg-mist/60 text-sage-deep'
            : 'border-hairline bg-surface text-ink-faint hover:text-ink'
        }`}
      >
        {persisted.bellEnabled ? (
          <Bell className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
        ) : (
          <BellOff className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={() =>
          setPersisted((prev) => ({ ...prev, bareNoting: !prev.bareNoting }))
        }
        aria-pressed={persisted.bareNoting}
        title="Chỉ hiện tên gọi và tiếng Pāli để quán niệm thầm"
        className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[11px] font-medium transition-colors ${
          persisted.bareNoting
            ? 'border-sage bg-mist/70 text-ink'
            : 'border-hairline bg-surface text-ink-soft hover:text-ink'
        }`}
      >
        <Eye className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
        <span>Thuần tên</span>
      </button>
    </div>
  );

  const renderGroupFilterBar = () => {
    if (persisted.scanOrder === 'taca-pancaka') return null;
    return (
      <div
        role="group"
        aria-label="Lọc theo nhóm thể trược"
        className="zen-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto text-[11px]"
      >
        <button
          type="button"
          onClick={() => handleChangeGroupFilter('all')}
          className={`min-h-[28px] shrink-0 cursor-pointer whitespace-nowrap rounded-md px-2 py-0.5 font-medium transition-colors ${
            groupFilter === 'all' ? 'bg-mist text-ink' : 'text-ink-faint hover:text-ink'
          }`}
        >
          Tất cả
        </button>
        {BODY_PART_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => handleChangeGroupFilter(g.id)}
            className={`min-h-[28px] shrink-0 cursor-pointer whitespace-nowrap rounded-md px-2 py-0.5 font-mono-tabular font-medium transition-colors ${
              groupFilter === g.id ? 'bg-mist text-ink' : 'text-ink-faint hover:text-ink'
            }`}
          >
            {g.rangeLabel}
          </button>
        ))}
      </div>
    );
  };

  const renderAtlasStage = (variant: 'inline' | 'fullscreen') => {
    const isFull = variant === 'fullscreen';
    const sliderId = isFull ? 'body-depth-slider-full' : 'body-depth-slider';

    return (
      <div
        className={`flex flex-col justify-between rounded-2xl border border-hairline/90 bg-paper/65 p-2.5 sm:p-3.5 dark:bg-white/[0.025] ${
          isFull ? 'h-full' : 'md:h-[472px] lg:h-[496px]'
        }`}
      >
        {/* Slim top atlas overlay */}
        <div className="flex shrink-0 items-center justify-between gap-2 pb-1">
          <span className="truncate font-mono-tabular text-[11px] text-ink-faint">
            {compositeAll ? 'Tổng hợp 5 lớp' : `${nearestLayer.label} · ${Math.round(depthPercent)}%`}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-pressed={compositeAll}
              onClick={() => setCompositeAll((prev) => !prev)}
              className={`inline-flex min-h-[28px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                compositeAll
                  ? 'border-sage bg-mist/80 text-ink'
                  : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
              }`}
            >
              <Layers className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>Tất cả lớp</span>
            </button>
            <button
              type="button"
              aria-pressed={showAllPins}
              onClick={() => setShowAllPins((prev) => !prev)}
              className={`inline-flex min-h-[28px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                showAllPins
                  ? 'border-sage bg-mist/80 text-ink'
                  : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
              }`}
            >
              <Hash className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>Số</span>
            </button>
          </div>
        </div>

        {/* Standing anatomical SVG with floating corner micro-loupe on sm+ */}
        <div
          className={`relative mx-auto flex min-h-0 w-full flex-1 items-center justify-center ${
            isFull ? 'h-[340px] sm:h-[440px] lg:h-[490px]' : 'h-[296px] sm:h-[340px] md:h-auto'
          }`}
        >
          <BodyAtlasSvg
            activePart={activePart}
            hoveredPartId={hoveredPartId}
            contemplatedSet={contemplatedSet}
            layerOpacities={layerOpacities}
            showAllPins={showAllPins}
            showScanLine={persisted.scanOrder === 'head-to-toe' || isGuidedRunning}
            isGuidedRunning={isGuidedRunning}
            isDark={isDark}
            reducedMotion={prefersReduced}
            onSelectPart={(id) => selectPart(id, true)}
            onHoverPart={setHoveredPartId}
            className="max-h-full max-w-[330px] lg:max-w-[350px]"
          />

          {/* Compact micro anatomy loupe floated into open bottom-right corner on sm+ */}
          <div className="pointer-events-none absolute right-0.5 bottom-0.5 hidden sm:block">
            <MicroAnatomyLoupe part={previewPart} isDark={isDark} compact />
          </div>
        </div>

        {/* Compact continuous depth-peel control (Ngoài → Trong) */}
        <div className="mt-1.5 shrink-0 space-y-1 border-t border-hairline/75 pt-2">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <label htmlFor={sliderId} className="font-medium text-ink-soft">
              Bóc lớp · Ngoài → Trong
            </label>
            <span className="font-mono-tabular text-sage-deep">
              {compositeAll ? 'Tổng hợp' : `${Math.round(depthPercent)}%`}
            </span>
          </div>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(depthPercent)}
            onChange={(e) => {
              setCompositeAll(false);
              setDepthPercent(Number(e.target.value));
            }}
            aria-label="Thanh trượt bóc tách lớp cơ thể từ ngoài vào trong"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-hairline accent-[var(--sage-deep)]"
          />
          <div className="grid grid-cols-5 gap-0.5">
            {ANATOMY_LAYERS.map((layer) => {
              const isLayerActive = !compositeAll && nearestLayer.id === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => {
                    setCompositeAll(false);
                    setDepthPercent(layer.depthPercent);
                  }}
                  className={`min-h-[26px] cursor-pointer truncate rounded-md px-1 text-center text-[10px] font-medium transition-colors ${
                    isLayerActive
                      ? 'bg-mist text-ink'
                      : 'text-ink-faint hover:bg-mist/45 hover:text-ink-soft'
                  }`}
                >
                  {layer.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderPartRow = (part: BodyPartItem, stepNumber?: number) => {
    const isActive = part.id === activePartId;
    const isDone = contemplatedSet.has(part.id);
    return (
      <button
        key={part.id}
        ref={isActive ? activeRowRef : undefined}
        type="button"
        onClick={() => selectPart(part.id, true)}
        onMouseEnter={() => setHoveredPartId(part.id)}
        onMouseLeave={() => setHoveredPartId(null)}
        aria-current={isActive ? 'true' : undefined}
        className={`flex min-h-[36px] w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-left transition-colors ${
          isActive
            ? 'border-sage bg-mist/85 text-ink'
            : 'border-transparent bg-paper/60 text-ink-soft hover:border-hairline hover:bg-paper hover:text-ink dark:bg-white/[0.03]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`font-mono-tabular w-5 shrink-0 text-[10.5px] font-medium ${
              isActive ? 'text-[#7D1E2E] dark:text-[#DF7A84]' : 'text-ink-faint'
            }`}
          >
            {String(part.id).padStart(2, '0')}
          </span>
          <div className="min-w-0 leading-tight">
            <span
              className={`block truncate text-[11.5px] font-medium ${
                isActive ? 'text-ink' : 'text-ink/90'
              }`}
            >
              {part.name}
            </span>
            <span className="block truncate text-[10px] italic text-ink-faint">
              {part.pali}
              {stepNumber !== undefined ? ` · #${stepNumber}` : ''}
            </span>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1">
          {isDone ? (
            <Check
              className="h-3.5 w-3.5 text-sage-deep"
              strokeWidth={2.2}
              aria-label="Đã quán"
            />
          ) : (
            <span
              aria-hidden="true"
              className="font-mono-tabular text-[9px] text-ink-faint/65"
              title={part.element === 'earth' ? 'Địa đại' : 'Thủy đại'}
            >
              {part.element === 'earth' ? 'Đ' : 'T'}
            </span>
          )}
        </span>
      </button>
    );
  };

  const renderDirectoryList = () => (
    <div className="zen-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
      {groupedCanonicalView ? (
        (persisted.scanOrder === 'canonical-desc'
          ? [...BODY_PART_GROUPS].reverse()
          : BODY_PART_GROUPS
        ).map((group) => {
          const items = visibleParts.filter((p) => p.group === group.id);
          if (items.length === 0) return null;
          return (
            <div key={group.id} className="space-y-1">
              <p className="sticky top-0 z-10 bg-surface/95 px-1 py-0.5 text-[10.5px] font-medium text-ink-faint">
                {group.title}
              </p>
              <div className="grid grid-cols-2 gap-1">
                {items.map((part) => renderPartRow(part))}
              </div>
            </div>
          );
        })
      ) : (
        <div className="grid grid-cols-2 gap-1">
          {visibleParts.map((part, idx) =>
            renderPartRow(
              part,
              persisted.scanOrder === 'head-to-toe' || persisted.scanOrder === 'outside-to-inside'
                ? idx + 1
                : undefined
            )
          )}
        </div>
      )}
    </div>
  );

  const renderHorizontalQuickStrip = (targetRef: React.RefObject<HTMLButtonElement | null>) => (
    <div
      role="listbox"
      aria-label="Chọn nhanh trong 32 thể trược"
      className="zen-scrollbar flex snap-x items-center gap-1.5 overflow-x-auto pb-1"
    >
      {visibleParts.map((part) => {
        const isActive = part.id === activePartId;
        const isDone = contemplatedSet.has(part.id);
        return (
          <button
            key={part.id}
            ref={isActive ? targetRef : undefined}
            type="button"
            role="option"
            aria-selected={isActive}
            onClick={() => selectPart(part.id, true)}
            className={`inline-flex min-h-[36px] shrink-0 snap-center cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-1 text-xs transition-colors ${
              isActive
                ? 'border-sage bg-mist text-ink font-medium'
                : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
            }`}
          >
            <span
              className={`font-mono-tabular text-[10.5px] ${
                isActive ? 'text-[#7D1E2E] dark:text-[#DF7A84]' : 'text-ink-faint'
              }`}
            >
              {String(part.id).padStart(2, '0')}
            </span>
            <span>{part.name}</span>
            {isDone && (
              <Check className="h-3 w-3 text-sage-deep" strokeWidth={2.2} aria-hidden="true" />
            )}
          </button>
        );
      })}
    </div>
  );

  const renderActiveInfoBand = (isFullscreen = false) => (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative border-t border-hairline pt-4 ${isFullscreen ? 'border-t-0 pt-0' : ''}`}
    >
      {/* Guided step hairline progress gliding along the top edge */}
      {isGuidedRunning && (
        <div
          className={
            isFullscreen
              ? 'mb-4 space-y-1'
              : 'mb-3.5 space-y-1'
          }
        >
          <div className="flex items-center justify-between text-[11px] text-ink-faint">
            <span>Đang quán tự động · “{activePart.name}”</span>
            <span className="font-mono-tabular text-sage-deep">
              {Math.max(1, persisted.paceSeconds - secondsInStep)}s
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-hairline">
            <div
              style={{ width: `${stepProgressPct}%` }}
              className="h-full rounded-full bg-sage transition-[width] duration-700 ease-linear"
            />
          </div>
        </div>
      )}

      <div
        className={
          isFullscreen
            ? 'space-y-4'
            : `grid grid-cols-1 gap-4 ${
                !persisted.bareNoting && showAttributes
                  ? 'md:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] md:items-start md:gap-6'
                  : ''
              }`
        }
      >
        {/* Primary contemplation column */}
        <div className="min-w-0 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="font-mono-tabular text-[11px] text-ink-faint">
                <span>Phần {String(activePart.id).padStart(2, '0')}/32</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{activePart.element === 'earth' ? 'Địa đại' : 'Thủy đại'}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{BODY_REGION_LABELS[activePart.region]}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{activeGroupMeta.rangeLabel}</span>
              </p>

              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3
                  className={`font-serif-zen font-medium text-ink ${
                    isFullscreen ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-[1.75rem]'
                  }`}
                >
                  {activePart.fullName}
                </h3>
                <span className="font-serif-zen text-base italic text-[#7D1E2E] dark:text-[#DF7A84] sm:text-lg">
                  {activePart.pali}
                </span>
                <span className="text-xs text-ink-faint">({activePart.english})</span>
              </div>
            </div>

            {/* Inline compact micro loupe on narrow mobile (< sm) */}
            <div className="shrink-0 sm:hidden">
              <MicroAnatomyLoupe part={activePart} isDark={isDark} compact />
            </div>
          </div>

          {/* Contemplation cue or bare noting */}
          {!persisted.bareNoting ? (
            <div aria-live="polite" className="space-y-1.5">
              <p
                className={`font-serif-zen italic leading-relaxed text-ink ${
                  isFullscreen ? 'text-xl sm:text-2xl' : 'text-[1.08rem] sm:text-[1.18rem]'
                }`}
              >
                “{activePart.cue}”
              </p>
              <p className="text-xs leading-relaxed text-ink-soft">
                <span className="font-medium text-sage-deep">Hít vào:</span> {activePart.inhaleNote}
                <span aria-hidden="true" className="mx-2 text-ink-faint">·</span>
                <span className="font-medium text-sage-deep">Thở ra:</span> {activePart.exhaleNote}
              </p>
            </div>
          ) : (
            <div aria-live="polite" className="py-1.5">
              <p className="font-serif-zen text-2xl italic text-ink">
                {activePart.pali} — {activePart.name.toLowerCase()}
              </p>
              <p className="mt-0.5 text-xs text-ink-faint">
                Chế độ ghi nhận thuần · Thở chậm và quán sát rõ ràng
              </p>
            </div>
          )}

          {/* Thumb-friendly step & mark bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Phần thân thể trước"
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trước</span>
              </button>
              <span className="font-mono-tabular px-1 text-[11px] text-ink-faint">
                {activeIndexInSequence + 1}/{visibleParts.length}
              </span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Phần thân thể tiếp theo"
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
              >
                <span>Sau</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {!persisted.bareNoting && !isFullscreen && (
                <button
                  type="button"
                  onClick={() => setShowAttributes((v) => !v)}
                  aria-expanded={showAttributes}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-hairline bg-surface px-2.5 py-1.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:text-ink"
                >
                  <span>{showAttributes ? 'Ẩn chi tiết' : 'Chi tiết'}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-200 ${
                      showAttributes ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setPersisted((prev) => toggleContemplatedPart(prev, activePart.id, Date.now()))
                }
                aria-pressed={isCurrentDone}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isCurrentDone
                    ? 'border-sage bg-mist/85 text-sage-deep'
                    : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
                }`}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span>{isCurrentDone ? 'Đã quán' : 'Đánh dấu'}</span>
              </button>
            </div>
          </div>

          {roundNotice && (
            <p role="status" className="pt-0.5 text-xs leading-relaxed text-sage-deep">
              {roundNotice}
            </p>
          )}
        </div>

        {/* Visuddhimagga 4-aspect contemplative details */}
        {!persisted.bareNoting && showAttributes && (
          <dl
            className={`grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs ${
              isFullscreen
                ? 'border-t border-hairline/75 pt-4'
                : 'border-t border-hairline/75 pt-3 md:border-t-0 md:border-l md:border-hairline/75 md:pt-0 md:pl-5'
            }`}
          >
            <div>
              <dt className="text-[10.5px] font-medium text-ink-faint">Màu sắc</dt>
              <dd className="mt-0.5 leading-snug text-ink-soft">{activePart.colorNote}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-medium text-ink-faint">Hình dáng</dt>
              <dd className="mt-0.5 leading-snug text-ink-soft">{activePart.shapeNote}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-medium text-ink-faint">Vị trí</dt>
              <dd className="mt-0.5 leading-snug text-ink-soft">{activePart.locationNote}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-medium text-ink-faint">Bản chất</dt>
              <dd className="mt-0.5 leading-snug text-ink-soft">{activePart.natureNote}</dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );

  return (
    <section
      id="body-contemplation-32"
      aria-labelledby="body-contemplation-heading"
      onKeyDown={handleSectionKeyDown}
      className="zen-card relative p-4 sm:p-6 lg:p-7"
    >
      {/* BAND 1A: Editorial header */}
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3.5 sm:pb-4">
        <div className="min-w-0 max-w-2xl">
          <p className="font-mono-tabular text-[11.5px] font-medium tracking-wide text-ink-faint">
            <span>Dvattiṃsākāra</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{ELEMENT_COUNTS.earth} Địa · {ELEMENT_COUNTS.water} Thủy</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>
              {overallProgress.done}/32 đã quán
              {persisted.completedRounds > 0 ? ` (${persisted.completedRounds} vòng)` : ''}
            </span>
          </p>
          <h2
            id="body-contemplation-heading"
            className="mt-0.5 font-serif-zen text-2xl font-medium text-ink sm:text-[1.95rem]"
          >
            Quán 32 thể trược
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft sm:text-[13px]">
            Quan sát 32 phần thân thể đúng thứ tự kinh điển — thấy rõ tính duyên hợp để tâm điềm tĩnh, nhẹ bớt chấp thủ (không nhằm chán ghét thân).
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {persisted.contemplatedIds.length > 0 && (
            <button
              type="button"
              onClick={handleResetMarks}
              title="Xóa dấu đã quán để bắt đầu vòng mới"
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-hairline bg-paper/75 px-2.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink dark:bg-white/[0.04]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            aria-label="Mở chế độ thiền quán toàn màn hình"
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-hairline bg-[#EFE9DD]/70 px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink fresh:bg-[#E2ECF4]/80 dark:bg-white/[0.05]"
          >
            <Maximize2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
            <span>Tập trung</span>
          </button>
        </div>
      </header>

      {/* BAND 1B: Unified single-row options & guided control bar */}
      <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {renderScanOrderTabs(false)}

        <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleGuided}
              className={
                isGuidedRunning
                  ? 'zen-btn-secondary !min-h-[34px] whitespace-nowrap px-3 py-1 text-xs'
                  : 'zen-btn-primary !min-h-[34px] whitespace-nowrap px-3.5 py-1 text-xs'
              }
            >
              {isGuidedRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  <span>Tạm dừng</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  <span>Quán tự động</span>
                </>
              )}
            </button>

            {/* Mobile toggle for secondary options so top stays ultra-lean */}
            <button
              type="button"
              onClick={() => setMobileOptionsOpen((v) => !v)}
              aria-expanded={mobileOptionsOpen}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 text-xs font-medium transition-colors sm:hidden ${
                mobileOptionsOpen
                  ? 'border-sage bg-mist/75 text-ink'
                  : 'border-hairline bg-surface text-ink-soft'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-sage-deep" aria-hidden="true" />
              <span>{persisted.paceSeconds}s</span>
            </button>
          </div>

          {/* Always visible inline on sm+ */}
          <div className="hidden sm:block">{renderOptionsCluster()}</div>
        </div>

        {/* Collapsible secondary options drawer on narrow mobile (< sm) */}
        {mobileOptionsOpen && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline/80 bg-paper/60 px-2.5 py-2 sm:hidden">
            {renderOptionsCluster()}
          </div>
        )}
      </div>

      {/* BAND 2: Matched-height side-by-side primary pair [ Anatomy | 32 thể trược ] on md+ */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] md:items-stretch md:gap-4 lg:gap-5">
        {/* LEFT: Interactive 5-layer standing human anatomy */}
        {renderAtlasStage('inline')}

        {/* RIGHT (md+ tablet & desktop): Full matched-height 32-part directory */}
        <div className="hidden min-h-0 flex-col rounded-2xl border border-hairline/90 bg-surface p-3 md:flex md:h-[472px] lg:h-[496px]">
          <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
            <span className="font-mono-tabular whitespace-nowrap text-[11px] font-medium text-ink">
              {persisted.scanOrder === 'taca-pancaka'
                ? `Ngũ phần da · ${sequenceProgress.done}/5`
                : `32 thể trược · ${overallProgress.percent}%`}
            </span>
            {renderGroupFilterBar()}
          </div>

          <div className="mb-2.5 h-1 w-full shrink-0 overflow-hidden rounded-full bg-hairline/80">
            <div
              style={{ width: `${activeBarPercent}%` }}
              className="h-full rounded-full bg-sage transition-[width] duration-300"
            />
          </div>

          {renderDirectoryList()}

          <p className="mt-2 shrink-0 border-t border-hairline/65 pt-1.5 text-[10px] text-ink-faint">
            Rê chuột để rọi vị trí · <span className="font-mono-tabular">Đ</span> Địa đại ·{' '}
            <span className="font-mono-tabular">T</span> Thủy đại · Phím ← / →
          </p>
        </div>

        {/* MOBILE (< md): Instant swipeable 32-part quick strip + expandable full list */}
        <div className="space-y-2 md:hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tabular text-[11px] text-ink-faint">
              {persisted.scanOrder === 'taca-pancaka'
                ? `Ngũ phần da · ${sequenceProgress.done}/5`
                : `32 thể · ${overallProgress.done}/32 (${overallProgress.percent}%)`}
            </span>
            <button
              type="button"
              onClick={() => setMobileGridOpen((v) => !v)}
              aria-expanded={mobileGridOpen}
              className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-soft hover:text-ink"
            >
              <List className="h-3 w-3 text-sage-deep" aria-hidden="true" />
              <span>{mobileGridOpen ? 'Thu gọn danh sách' : 'Mở đủ 32'}</span>
            </button>
          </div>

          {renderHorizontalQuickStrip(activeStripRef)}

          {mobileGridOpen && (
            <div className="space-y-2 rounded-2xl border border-hairline bg-surface p-2.5">
              {renderGroupFilterBar()}
              <div className="flex max-h-[260px] flex-col">{renderDirectoryList()}</div>
            </div>
          )}
        </div>
      </div>

      {/* BAND 3: Full-width spacious contemplation info panel BELOW */}
      <div className="mt-4">{renderActiveInfoBand(false)}</div>

      {/* Quiet scholarly attribution line */}
      <p className="mt-4 border-t border-hairline/65 pt-2.5 text-[11px] leading-relaxed text-ink-faint">
        Công thức 32 phần thân thể (<span className="italic">Dvattiṃsākāra</span>) theo Kinh Đại Niệm Xứ (DN 22 / MN 10) và Thanh Tịnh Đạo (<span className="italic">Visuddhimagga</span>, VIII). {activeScanMeta.description} Lưu hoàn toàn trên thiết bị.
      </p>

      {/* Distraction-free fullscreen meditation dialog */}
      {fullscreenOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="body-contemplation-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setFullscreenOpen(false);
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-2.5 backdrop-blur-xs sm:p-5"
          >
            <div className="zen-card animate-view-enter flex max-h-[calc(100dvh-1.25rem)] w-full max-w-5xl flex-col overflow-hidden sm:max-h-[calc(100dvh-2.5rem)]">
              {/* Modal top bar with inline scan order + guided trigger */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-2.5 sm:px-6 sm:py-3">
                <div className="min-w-0">
                  <h2
                    id="body-contemplation-modal-title"
                    className="truncate font-serif-zen text-lg font-medium text-ink sm:text-2xl"
                  >
                    Quán 32 thể trược
                  </h2>
                  <p className="hidden font-mono-tabular text-[10.5px] text-ink-faint sm:block">
                    Phím ← / → chuyển phần · Space tạm dừng / tiếp tục · Esc đóng
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="hidden md:block">{renderScanOrderTabs(true)}</div>
                  <button
                    type="button"
                    onClick={handleToggleGuided}
                    className={
                      isGuidedRunning
                        ? 'zen-btn-secondary !min-h-[34px] whitespace-nowrap px-3 py-1 text-xs'
                        : 'zen-btn-primary !min-h-[34px] whitespace-nowrap px-3.5 py-1 text-xs'
                    }
                  >
                    {isGuidedRunning ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tạm dừng</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Quán tự động</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFullscreenOpen(false)}
                    aria-label="Đóng chế độ tập trung"
                    className="inline-flex min-h-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
                  >
                    <X className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Modal body */}
              <div className="zen-scrollbar min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-5">
                <div className="mb-3 md:hidden">{renderScanOrderTabs(true)}</div>
                <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-[minmax(0,0.98fr)_minmax(0,1.02fr)]">
                  {renderAtlasStage('fullscreen')}
                  <div className="space-y-4">
                    {renderActiveInfoBand(true)}
                    <div className="border-t border-hairline/75 pt-3">{renderOptionsCluster()}</div>
                  </div>
                </div>
              </div>

              {/* Modal pinned bottom quick-strip for jumping directly to any of 32 parts */}
              <div className="shrink-0 border-t border-hairline bg-surface/95 px-3.5 py-2 sm:px-6">
                {renderHorizontalQuickStrip(modalStripRef)}
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
};
