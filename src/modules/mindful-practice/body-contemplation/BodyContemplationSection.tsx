import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Hash,
  Layers,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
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

  const [persisted, setPersisted] = useState<BodyContemplationPersistedState>(() =>
    loadBodyContemplationState()
  );
  const [groupFilter, setGroupFilter] = useState<GroupFilterMode>('all');
  const [activePartId, setActivePartId] = useState<number>(() => {
    const initialList = getOrderedBodyParts(loadBodyContemplationState().scanOrder);
    return initialList[0]?.id ?? 1;
  });
  const [hoveredPartId, setHoveredPartId] = useState<number | null>(null);
  const [depthPercent, setDepthPercent] = useState<number>(() => {
    const initialList = getOrderedBodyParts(loadBodyContemplationState().scanOrder);
    return initialList[0]?.idealDepthPercent ?? 0;
  });
  const [compositeAll, setCompositeAll] = useState(false);
  const [showAllPins, setShowAllPins] = useState(false);
  const [showAttributes, setShowAttributes] = useState(true);
  const [isGuidedRunning, setIsGuidedRunning] = useState(false);
  const [secondsInStep, setSecondsInStep] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [roundNotice, setRoundNotice] = useState<string | null>(null);

  const activeRowRef = useRef<HTMLButtonElement | null>(null);
  const sessionStartRef = useRef<number | null>(null);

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

        // Complete current part and advance to next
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

  // Keep active row softly in view inside the scrollable 32-part matrix during guided run
  useEffect(() => {
    if (!isGuidedRunning) return;
    activeRowRef.current?.scrollIntoView({
      block: 'nearest',
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  }, [activePartId, isGuidedRunning, prefersReduced]);

  // Keyboard shortcuts while fullscreen focus modal is open
  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setFullscreenOpen(false);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleStep(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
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

  const groupedCanonicalView =
    (persisted.scanOrder === 'canonical-asc' || persisted.scanOrder === 'canonical-desc') &&
    groupFilter === 'all';

  const activeScanMeta =
    SCAN_ORDER_OPTIONS.find((opt) => opt.id === persisted.scanOrder) ?? SCAN_ORDER_OPTIONS[0];
  const isCurrentDone = contemplatedSet.has(activePart.id);
  const stepProgressPct = isGuidedRunning
    ? Math.min(100, Math.round(((secondsInStep + 1) / persisted.paceSeconds) * 100))
    : 0;

  const renderAtlasStage = (tall = false) => (
    <div className="flex flex-col justify-between rounded-2xl border border-hairline/90 bg-paper/65 p-3 sm:p-4 dark:bg-white/[0.025]">
      {/* Compact top atlas bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        <span className="font-mono-tabular text-[11px] text-ink-faint">
          {compositeAll ? 'Tổng hợp 5 lớp' : `${nearestLayer.label} · ${Math.round(depthPercent)}%`}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={compositeAll}
            onClick={() => setCompositeAll((prev) => !prev)}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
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
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
              showAllPins
                ? 'border-sage bg-mist/80 text-ink'
                : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
            }`}
          >
            <Hash className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
            <span>Số 1–32</span>
          </button>
        </div>
      </div>

      {/* Main anatomical standing SVG figure */}
      <div
        className={`relative mx-auto flex w-full items-center justify-center ${
          tall
            ? 'h-[390px] max-w-[360px] sm:h-[520px] lg:h-[580px]'
            : 'h-[370px] max-w-[340px] sm:h-[465px] lg:h-[505px]'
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
        />
      </div>

      {/* Micro close-up inset + continuous depth peel slider (Ngoài -> Trong) */}
      <div className="mt-2.5 space-y-3 border-t border-hairline/75 pt-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <MicroAnatomyLoupe part={previewPart} isDark={isDark} />
          <p className="text-[11px] leading-relaxed text-ink-faint sm:max-w-[180px] sm:text-right">
            Chạm trực tiếp vào cơ quan hoặc kéo thanh bên dưới để bóc lớp từ ngoài vào trong.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <label htmlFor={tall ? 'body-depth-slider-full' : 'body-depth-slider'} className="font-medium text-ink-soft">
              Lớp giải phẫu · Ngoài → Trong
            </label>
            <span className="font-mono-tabular text-sage-deep">
              {compositeAll ? 'Đang xem tổng hợp' : `${Math.round(depthPercent)}%`}
            </span>
          </div>
          <input
            id={tall ? 'body-depth-slider-full' : 'body-depth-slider'}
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
          <div className="grid grid-cols-5 gap-1 pt-0.5">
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
                  className={`min-h-[30px] cursor-pointer truncate rounded-lg px-1 py-1 text-center text-[10.5px] font-medium transition-colors ${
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
    </div>
  );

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
        className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-colors ${
          isActive
            ? 'border-sage bg-mist/85 text-ink'
            : 'border-transparent bg-paper/55 text-ink-soft hover:border-hairline hover:bg-paper hover:text-ink dark:bg-white/[0.03]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`font-mono-tabular w-6 shrink-0 text-[11px] font-medium ${
              isActive ? 'text-[#7D1E2E] dark:text-[#DF7A84]' : 'text-ink-faint'
            }`}
          >
            {String(part.id).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <span
              className={`block truncate text-xs font-medium ${
                isActive ? 'text-ink' : 'text-ink/90'
              }`}
            >
              {part.name}
            </span>
            <span className="block truncate text-[10.5px] italic text-ink-faint">
              {part.pali}
              {stepNumber !== undefined ? ` · bước ${stepNumber}` : ''}
            </span>
          </div>
        </div>
        {isDone && (
          <Check
            className="h-3.5 w-3.5 shrink-0 text-sage-deep"
            strokeWidth={2.2}
            aria-label="Đã quán"
          />
        )}
      </button>
    );
  };

  const renderActiveFocusDeck = (isFullscreen = false) => (
    <div className="space-y-4">
      {/* Unboxed calm metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-faint">
        <p className="font-mono-tabular">
          <span>
            Phần {String(activePart.id).padStart(2, '0')} / 32
          </span>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{activePart.element === 'earth' ? 'Địa đại' : 'Thủy đại'}</span>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{BODY_REGION_LABELS[activePart.region]}</span>
        </p>
        <span className="font-mono-tabular text-[11px]">
          Bước {activeIndexInSequence + 1}/{visibleParts.length}
        </span>
      </div>

      {/* Part title + Pali + English */}
      <div className="space-y-1">
        <h3
          className={`font-serif-zen font-medium text-ink ${
            isFullscreen ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-[1.9rem]'
          }`}
        >
          {activePart.fullName}
        </h3>
        <p className="text-xs text-ink-soft sm:text-sm">
          <span className="font-serif-zen text-base italic text-[#7D1E2E] dark:text-[#DF7A84]">
            {activePart.pali}
          </span>
          <span aria-hidden="true" className="mx-2 text-ink-faint">·</span>
          <span>{activePart.english}</span>
          <span aria-hidden="true" className="mx-2 text-ink-faint">·</span>
          <span className="text-ink-faint">{activeGroupMeta.rangeLabel}</span>
        </p>
      </div>

      {/* Meditation contemplation cue (hidden in bare-noting mode for silent naming) */}
      {!persisted.bareNoting ? (
        <div aria-live="polite" className="space-y-2.5 border-y border-hairline/75 py-3.5">
          <p
            className={`font-serif-zen italic leading-relaxed text-ink ${
              isFullscreen ? 'text-xl sm:text-2xl' : 'text-lg sm:text-[1.22rem]'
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
        <div aria-live="polite" className="border-y border-hairline/75 py-4 text-center">
          <p className="font-serif-zen text-2xl italic text-ink sm:text-3xl">
            {activePart.pali} — {activePart.name.toLowerCase()}
          </p>
          <p className="mt-1 text-xs text-ink-faint">
            Chế độ ghi nhận thuần · Thở chậm và quán sát rõ ràng
          </p>
        </div>
      )}

      {/* Visuddhimagga 4-aspect contemplative lens */}
      {!persisted.bareNoting && showAttributes && (
        <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-medium text-ink-faint">Màu sắc</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-soft">{activePart.colorNote}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-ink-faint">Hình dáng</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-soft">{activePart.shapeNote}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-ink-faint">Vị trí</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-soft">{activePart.locationNote}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-ink-faint">Bản chất</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-soft">{activePart.natureNote}</dd>
          </div>
        </dl>
      )}

      {/* Prev / Next + Mark Contemplated */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Phần thân thể trước"
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Trước</span>
          </button>
          <button
            type="button"
            onClick={() => handleStep(1, false)}
            aria-label="Phần thân thể tiếp theo"
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
          >
            <span>Sau</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            setPersisted((prev) => toggleContemplatedPart(prev, activePart.id, Date.now()))
          }
          aria-pressed={isCurrentDone}
          className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
            isCurrentDone
              ? 'border-sage bg-mist/85 text-sage-deep'
              : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
          }`}
        >
          <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          <span>{isCurrentDone ? 'Đã quán phần này' : 'Đánh dấu đã quán'}</span>
        </button>
      </div>

      {/* Guided contemplation control bar */}
      <div className="space-y-2.5 border-t border-hairline/75 pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleToggleGuided}
            className={
              isGuidedRunning
                ? 'zen-btn-secondary !min-h-[40px] whitespace-nowrap px-3.5 py-1.5 text-xs'
                : 'zen-btn-primary !min-h-[40px] whitespace-nowrap px-4 py-1.5 text-xs'
            }
          >
            {isGuidedRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                <span>Tạm dừng quán</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                <span>Quán tự động</span>
              </>
            )}
          </button>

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
                    className={`font-mono-tabular min-h-[30px] cursor-pointer whitespace-nowrap rounded-md px-2 text-[11px] font-medium transition-colors ${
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
              aria-label={persisted.bellEnabled ? 'Tắt tiếng chuông chuyển nhóm' : 'Bật tiếng chuông chuyển nhóm'}
              title={persisted.bellEnabled ? 'Chuông nhẹ đang bật' : 'Chuông nhẹ đang tắt'}
              className={`inline-flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-lg border transition-colors ${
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
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[11px] font-medium transition-colors ${
                persisted.bareNoting
                  ? 'border-sage bg-mist/70 text-ink'
                  : 'border-hairline bg-surface text-ink-soft hover:text-ink'
              }`}
            >
              <Eye className="h-3 w-3 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>Thuần tên</span>
            </button>

            {!persisted.bareNoting && !isFullscreen && (
              <button
                type="button"
                onClick={() => setShowAttributes((v) => !v)}
                aria-expanded={showAttributes}
                className="inline-flex min-h-[34px] cursor-pointer items-center whitespace-nowrap rounded-lg border border-hairline bg-surface px-2 text-[11px] font-medium text-ink-soft transition-colors hover:text-ink"
              >
                {showAttributes ? 'Thu gọn chi tiết' : 'Chi tiết'}
              </button>
            )}
          </div>
        </div>

        {/* Smooth per-part guided timer progress line */}
        {isGuidedRunning && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-ink-faint">
              <span>Đang an trú quán “{activePart.name}”</span>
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

        {roundNotice && (
          <p role="status" className="text-xs leading-relaxed text-sage-deep">
            {roundNotice}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <section
      id="body-contemplation-32"
      aria-labelledby="body-contemplation-heading"
      className="zen-card relative p-5 sm:p-8"
    >
      {/* Editorial header matching MindfulnessJournalCard */}
      <header className="flex flex-wrap items-start justify-between gap-3.5 border-b border-hairline pb-4 sm:gap-4 sm:pb-5">
        <div className="min-w-0 max-w-2xl">
          <p className="font-mono-tabular text-xs font-medium tracking-wide text-ink-faint">
            <span>Dvattiṃsākāra</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{ELEMENT_COUNTS.earth} Địa đại · {ELEMENT_COUNTS.water} Thủy đại</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>
              {overallProgress.done}/32 đã quán
              {persisted.completedRounds > 0 ? ` (${persisted.completedRounds} vòng)` : ''}
            </span>
          </p>
          <h2
            id="body-contemplation-heading"
            className="mt-1 font-serif-zen text-2xl font-medium text-ink sm:text-3xl"
          >
            Quán 32 thể trược
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft sm:text-sm">
            Trực quan hóa 32 phần thân thể từ đầu đến chân, từ ngoài vào trong — giúp thấy đúng bản chất duyên hợp để tâm điềm tĩnh, nhẹ bớt chấp thủ (không nhằm chán ghét thân).
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {persisted.contemplatedIds.length > 0 && (
            <button
              type="button"
              onClick={handleResetMarks}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-hairline bg-paper/75 px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink dark:bg-white/[0.04]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>Làm mới vòng</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            aria-label="Mở chế độ thiền quán toàn màn hình"
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-hairline bg-[#EFE9DD]/70 px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-sage/45 hover:text-ink fresh:bg-[#E2ECF4]/80 dark:bg-white/[0.05]"
          >
            <Maximize2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
            <span>Tập trung</span>
          </button>
        </div>
      </header>

      {/* Scan sequence tabs (single-line horizontal scroll escape on very small screens) */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Trình tự quán chiếu 32 thể trược"
          className="zen-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-hairline bg-[#EFE9DD]/70 p-1 fresh:bg-[#E2ECF4]/80 dark:bg-white/[0.05]"
        >
          {SCAN_ORDER_OPTIONS.map((opt) => {
            const active = persisted.scanOrder === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleChangeScanOrder(opt.id)}
                className={`min-h-[34px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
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
        <p className="text-[11.5px] text-ink-faint">{activeScanMeta.description}</p>
      </div>

      {/* Balanced Two-Zone Interactive Stage */}
      <div className="mt-5 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)]">
        {/* LEFT ZONE: 5-Layer Peelable Anatomical Body Atlas */}
        {renderAtlasStage(false)}

        {/* RIGHT ZONE: Active Contemplation Deck + Compact 32-Part Selector */}
        <div className="flex min-w-0 flex-col justify-between gap-5">
          {renderActiveFocusDeck(false)}

          {/* Compact 32-part matrix / directory */}
          <div className="flex min-h-0 flex-1 flex-col border-t border-hairline/75 pt-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink">
                {persisted.scanOrder === 'taca-pancaka'
                  ? `Ngũ phần da · ${sequenceProgress.done}/5`
                  : `Danh mục 32 thể · ${overallProgress.percent}%`}
              </span>
              {persisted.scanOrder !== 'taca-pancaka' && (
                <div
                  role="group"
                  aria-label="Lọc theo nhóm thể trược"
                  className="zen-scrollbar flex max-w-full items-center gap-1 overflow-x-auto text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => handleChangeGroupFilter('all')}
                    className={`shrink-0 cursor-pointer whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors ${
                      groupFilter === 'all'
                        ? 'bg-mist text-ink'
                        : 'text-ink-faint hover:text-ink'
                    }`}
                  >
                    Tất cả
                  </button>
                  {BODY_PART_GROUPS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleChangeGroupFilter(g.id)}
                      className={`shrink-0 cursor-pointer whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors ${
                        groupFilter === g.id
                          ? 'bg-mist text-ink'
                          : 'text-ink-faint hover:text-ink'
                      }`}
                    >
                      {g.rangeLabel}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Overall subtle hairline completion indicator */}
            <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-hairline/80">
              <div
                style={{
                  width: `${
                    persisted.scanOrder === 'taca-pancaka'
                      ? sequenceProgress.percent
                      : overallProgress.percent
                  }%`,
                }}
                className="h-full rounded-full bg-sage transition-[width] duration-300"
              />
            </div>

            <div className="zen-scrollbar max-h-[268px] flex-1 space-y-3 overflow-y-auto pr-1">
              {groupedCanonicalView ? (
                (persisted.scanOrder === 'canonical-desc'
                  ? [...BODY_PART_GROUPS].reverse()
                  : BODY_PART_GROUPS
                ).map((group) => {
                  const items = visibleParts.filter((p) => p.group === group.id);
                  if (items.length === 0) return null;
                  return (
                    <div key={group.id} className="space-y-1.5">
                      <p className="px-1 text-[11px] font-medium text-ink-faint">
                        {group.title}
                      </p>
                      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                        {items.map((part) => renderPartRow(part))}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {visibleParts.map((part, idx) =>
                    renderPartRow(
                      part,
                      persisted.scanOrder === 'head-to-toe' ||
                        persisted.scanOrder === 'outside-to-inside'
                        ? idx + 1
                        : undefined
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quiet scholarly attribution footer line */}
      <p className="mt-5 border-t border-hairline/70 pt-3 text-[11px] leading-relaxed text-ink-faint">
        Tham khảo công thức 32 phần thân thể (<span className="italic">Dvattiṃsākāra</span>) trong Kinh Đại Niệm Xứ (DN 22 / MN 10) và Thanh Tịnh Đạo (<span className="italic">Visuddhimagga</span>, chương VIII). Tiến trình chỉ lưu riêng trên thiết bị của bạn.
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
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
          >
            <div className="zen-card animate-view-enter flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden sm:max-h-[calc(100dvh-2.5rem)]">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-hairline px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <h2
                    id="body-contemplation-modal-title"
                    className="truncate font-serif-zen text-xl font-medium text-ink sm:text-2xl"
                  >
                    Quán 32 thể trược · {activeScanMeta.label}
                  </h2>
                  <p className="font-mono-tabular text-[11px] text-ink-faint">
                    Dùng phím mũi tên ← / → để chuyển phần · Space để tạm dừng / tiếp tục · Esc để đóng
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(false)}
                  aria-label="Đóng chế độ tập trung"
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </button>
              </div>

              <div className="zen-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)]">
                  {renderAtlasStage(true)}
                  <div className="space-y-5">{renderActiveFocusDeck(true)}</div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
};
