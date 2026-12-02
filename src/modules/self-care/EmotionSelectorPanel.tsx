import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import type {
  CheckInMode,
  EmotionOption,
  Step1IntensityLevel,
  Step1SelectionItem,
} from '../../types/selfCare.ts';
import { EmotionIcon } from './EmotionIcon.tsx';
import {
  BODY_SENSATIONS,
  CHECKIN_MODES,
  EMOTION_FAMILIES,
  EXCLUSIVE_BODY_SENSATION_ID,
  getBodySensationLabel,
  getEmotionFamilyById,
  getPracticeStateInfo,
  getStep1IntensityLabel,
  PRACTICE_STATES,
  STEP1_INTENSITY_LEVELS,
  UNNAMED_EMOTION,
} from './emotionCatalog.ts';
import {
  ALL_EMOTION_IDS,
  ALL_PRACTICE_IDS,
  createSelectionItemFromDeck,
  formatSelectionAnnouncement,
  formatStep1ChipText,
  getHiddenSelectionsForMode,
  loopPassedBackToDeck,
  removeSelectionFromTray,
  STEP1_MAX_BODY_SENSATIONS,
  STEP1_MAX_SELECTIONS,
  swipeLeftInDeck,
  toggleBodySensationExclusive,
  upsertSelectionItem,
  type DeckQueueState,
  type Step1DraftState,
} from './step1DeckEngine.ts';
import { SwipeableTrayChip, SwipeCardDeck, type DeckCardData } from './SwipeCardDeck.tsx';

const PRACTICE_ICON_MAP: Record<string, EmotionOption['iconName']> = {
  'tinh-lang': 'Sun',
  'rong-mo': 'Sunrise',
  'sang-ro': 'Sun',
  xa: 'Feather',
  'hy-lac': 'Smile',
  'gom-tu': 'CircleDashed',
  'kinh-nguong': 'Heart',
  'ham-muon': 'Flame',
  'ue-oai-buon-ngu': 'BatteryLow',
  'bon-chon-chay-rong': 'Waves',
  'hoai-nghi': 'Compass',
};

const HINDRANCE_PRACTICE_IDS = new Set([
  'ham-muon',
  'ue-oai-buon-ngu',
  'bon-chon-chay-rong',
  'hoai-nghi',
]);

interface UndoSnapshot {
  chuaGoiTen: boolean;
  danhSach: Step1SelectionItem[];
  bodySensationIds: string[];
  emotionQueue: DeckQueueState;
  practiceQueue: DeckQueueState;
}

interface DetailTarget {
  loai: 'camxuc' | 'trangthai';
  id: string;
}

function useViewportState() {
  const getSnapshot = () => {
    if (typeof window === 'undefined') {
      return { width: 1280, height: 800 };
    }
    return { width: window.innerWidth, height: window.innerHeight };
  };

  const [size, setSize] = useState(getSnapshot);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setSize(getSnapshot());
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const isMobile = size.width < 640;
  const isTablet = size.width >= 640 && size.width < 1024;
  const isDesktop = size.width >= 1024;
  const isLandscape = size.width >= size.height;

  return { isMobile, isTablet, isDesktop, isLandscape };
}

export interface EmotionSelectorPanelProps {
  mode: CheckInMode;
  onModeChange: (nextMode: CheckInMode) => void;
  draft: Step1DraftState;
  onDraftChange: React.Dispatch<React.SetStateAction<Step1DraftState>>;
  title: string;
  subtitle: string;
  headingAs?: 'h2' | 'h3';
  resetSignal?: number;
  onContinueStep?: () => void;
  onSkipStep?: () => void;
  canContinue?: boolean;
}

export const EmotionSelectorPanel: React.FC<EmotionSelectorPanelProps> = ({
  mode,
  onModeChange,
  draft,
  onDraftChange,
  title,
  subtitle,
  headingAs = 'h2',
  resetSignal = 0,
  onContinueStep,
  onSkipStep,
  canContinue = false,
}) => {
  const { preferences } = usePreferences();
  const [osReducedMotion, setOsReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => setOsReducedMotion(event.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const prefersReduced = preferences.reducedOtherMotion || osReducedMotion;
  const { isMobile, isTablet, isDesktop, isLandscape } = useViewportState();

  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [detailTarget, setDetailTarget] = useState<DetailTarget | null>(null);
  const [pendingCapDo, setPendingCapDo] = useState<Step1IntensityLevel | null>(3);
  const [bodyAccordionOpen, setBodyAccordionOpen] = useState<boolean>(draft.chuaGoiTen);
  const [confirmBodyOpen, setConfirmBodyOpen] = useState(false);
  const [cardLimitNotice, setCardLimitNotice] = useState(false);
  const [bodyLimitNotice, setBodyLimitNotice] = useState(false);
  const [trayShakeTick, setTrayShakeTick] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [lastFocusedDeck, setLastFocusedDeck] = useState<'camxuc' | 'trangthai'>('camxuc');
  const [externalDeckAction, setExternalDeckAction] = useState<{
    id: number;
    deck: 'camxuc' | 'trangthai';
    type: 'left' | 'right';
    cardId: string;
  } | null>(null);

  const cardLimitTimerRef = useRef<number | null>(null);
  const bodyLimitTimerRef = useRef<number | null>(null);
  const bodyAccordionRef = useRef<HTMLDivElement | null>(null);
  const mobileStickyRef = useRef<HTMLDivElement | null>(null);
  const [sheetBottomOffset, setSheetBottomOffset] = useState(184);

  // Mobile bottom sheet drag state
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const sheetDragRef = useRef<{ pointerId: number | null; startY: number; dy: number }>({
    pointerId: null,
    startY: 0,
    dy: 0,
  });

  useEffect(() => {
    return () => {
      if (cardLimitTimerRef.current !== null) window.clearTimeout(cardLimitTimerRef.current);
      if (bodyLimitTimerRef.current !== null) window.clearTimeout(bodyLimitTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (resetSignal > 0) {
      setUndoStack([]);
      setDetailTarget(null);
      setPendingCapDo(3);
      setBodyAccordionOpen(false);
      setConfirmBodyOpen(false);
      setCardLimitNotice(false);
      setBodyLimitNotice(false);
      setAnnouncement('');
    }
  }, [resetSignal]);

  useEffect(() => {
    if (mode === 'simple') {
      setDetailTarget(null);
    }
  }, [mode]);

  useEffect(() => {
    if (draft.chuaGoiTen) {
      setDetailTarget(null);
      setBodyAccordionOpen(true);
    }
  }, [draft.chuaGoiTen]);

  useLayoutEffect(() => {
    const el = mobileStickyRef.current;
    if (!isMobile || !el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const offsetFromBottom = Math.max(72, Math.round(window.innerHeight - rect.top));
      setSheetBottomOffset(offsetFromBottom);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update);
      observer.observe(el);
    }
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, [isMobile, draft.danhSach.length, draft.chuaGoiTen, cardLimitNotice, detailTarget]);

  const pushUndoSnapshot = useCallback((source: Step1DraftState) => {
    setUndoStack((prev) => [
      ...prev.slice(-29),
      {
        chuaGoiTen: source.chuaGoiTen,
        danhSach: source.danhSach,
        bodySensationIds: source.bodySensationIds,
        emotionQueue: source.emotionQueue,
        practiceQueue: source.practiceQueue,
      },
    ]);
  }, []);

  const triggerCardLimitAlert = useCallback(() => {
    setCardLimitNotice(true);
    setTrayShakeTick((n) => n + 1);
    setAnnouncement('Đã đủ 3 mục. Bỏ một mục để chọn thêm.');
    if (cardLimitTimerRef.current !== null) {
      window.clearTimeout(cardLimitTimerRef.current);
    }
    cardLimitTimerRef.current = window.setTimeout(() => {
      setCardLimitNotice(false);
    }, 3000);
  }, []);

  const triggerBodyLimitAlert = useCallback(() => {
    setBodyLimitNotice(true);
    setAnnouncement('Đã đủ 3 cảm giác. Bỏ một cảm giác để chọn thêm.');
    if (bodyLimitTimerRef.current !== null) {
      window.clearTimeout(bodyLimitTimerRef.current);
    }
    bodyLimitTimerRef.current = window.setTimeout(() => {
      setBodyLimitNotice(false);
    }, 3000);
  }, []);

  const vibrateSelect = useCallback(() => {
    if (!prefersReduced && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore vibrate block
      }
    }
  }, [prefersReduced]);

  const emotionCardMap = useMemo(() => {
    const map = new Map<string, DeckCardData>();
    for (const f of EMOTION_FAMILIES) {
      map.set(f.id, {
        id: f.id,
        loai: 'camxuc',
        label: f.label,
        gloss: f.gloss,
        iconName: f.iconName,
        positive: f.tone === 'gentle',
      });
    }
    return map;
  }, []);

  const practiceCardMap = useMemo(() => {
    const map = new Map<string, DeckCardData>();
    for (const p of PRACTICE_STATES) {
      map.set(p.id, {
        id: p.id,
        loai: 'trangthai',
        label: p.label,
        sub: p.sub,
        gloss: p.gloss,
        iconName: PRACTICE_ICON_MAP[p.id] ?? 'CircleDashed',
        positive: !HINDRANCE_PRACTICE_IDS.has(p.id),
      });
    }
    return map;
  }, []);

  const emotionCards = useMemo(
    () =>
      draft.emotionQueue.remainingIds
        .map((id) => emotionCardMap.get(id))
        .filter((c): c is DeckCardData => Boolean(c)),
    [draft.emotionQueue.remainingIds, emotionCardMap]
  );

  const practiceCards = useMemo(
    () =>
      draft.practiceQueue.remainingIds
        .map((id) => practiceCardMap.get(id))
        .filter((c): c is DeckCardData => Boolean(c)),
    [draft.practiceQueue.remainingIds, practiceCardMap]
  );

  const handleSwipeRight = useCallback(
    (kind: 'camxuc' | 'trangthai', cardId: string) => {
      setLastFocusedDeck(kind);
      if (draft.danhSach.length >= STEP1_MAX_SELECTIONS && !draft.chuaGoiTen) {
        triggerCardLimitAlert();
        return;
      }

      const capDoForNew: Step1IntensityLevel | null =
        mode === 'simple'
          ? null
          : detailTarget?.loai === kind && detailTarget.id === cardId
            ? pendingCapDo
            : 3;

      const newItem = createSelectionItemFromDeck(kind, cardId, mode, null, capDoForNew);
      if (!newItem) return;

      const baseList = draft.chuaGoiTen ? [] : draft.danhSach;
      const res = upsertSelectionItem(baseList, draft.emotionQueue, draft.practiceQueue, newItem);
      if (!res.ok) {
        triggerCardLimitAlert();
        return;
      }

      pushUndoSnapshot(draft);
      onDraftChange((prev) => ({
        ...prev,
        chuaGoiTen: false,
        danhSach: res.nextDanhSach,
        bodySensationIds: [],
        emotionQueue: res.nextEmotionQueue,
        practiceQueue: res.nextPracticeQueue,
      }));
      vibrateSelect();
      setAnnouncement(formatSelectionAnnouncement(newItem, res.nextDanhSach.length));

      if (detailTarget?.loai === kind && detailTarget.id === cardId) {
        setDetailTarget(null);
      }
    },
    [
      detailTarget,
      draft,
      mode,
      onDraftChange,
      pendingCapDo,
      pushUndoSnapshot,
      triggerCardLimitAlert,
      vibrateSelect,
    ]
  );

  const handleSwipeLeft = useCallback(
    (kind: 'camxuc' | 'trangthai', cardId: string) => {
      setLastFocusedDeck(kind);
      pushUndoSnapshot(draft);
      onDraftChange((prev) => ({
        ...prev,
        emotionQueue:
          kind === 'camxuc' ? swipeLeftInDeck(prev.emotionQueue, cardId) : prev.emotionQueue,
        practiceQueue:
          kind === 'trangthai' ? swipeLeftInDeck(prev.practiceQueue, cardId) : prev.practiceQueue,
      }));
      if (detailTarget?.loai === kind && detailTarget.id === cardId) {
        setDetailTarget(null);
      }
      const label =
        kind === 'camxuc'
          ? emotionCardMap.get(cardId)?.label
          : practiceCardMap.get(cardId)?.label;
      if (label) {
        setAnnouncement(`Để lại ${label}`);
      }
    },
    [detailTarget, draft, emotionCardMap, onDraftChange, practiceCardMap, pushUndoSnapshot]
  );

  const handleLoopDeck = useCallback(
    (kind: 'camxuc' | 'trangthai') => {
      pushUndoSnapshot(draft);
      onDraftChange((prev) => {
        const selectedEmotionIds = prev.danhSach
          .filter((d) => d.loai === 'camxuc')
          .map((d) => d.id);
        const selectedPracticeIds = prev.danhSach
          .filter((d) => d.loai === 'trangthai')
          .map((d) => d.id);
        return {
          ...prev,
          emotionQueue:
            kind === 'camxuc'
              ? loopPassedBackToDeck(prev.emotionQueue, ALL_EMOTION_IDS, selectedEmotionIds)
              : prev.emotionQueue,
          practiceQueue:
            kind === 'trangthai'
              ? loopPassedBackToDeck(prev.practiceQueue, ALL_PRACTICE_IDS, selectedPracticeIds)
              : prev.practiceQueue,
        };
      });
    },
    [draft, onDraftChange, pushUndoSnapshot]
  );

  const handleRemoveFromTray = useCallback(
    (item: Step1SelectionItem) => {
      pushUndoSnapshot(draft);
      const res = removeSelectionFromTray(
        draft.danhSach,
        draft.emotionQueue,
        draft.practiceQueue,
        item
      );
      onDraftChange((prev) => ({
        ...prev,
        danhSach: res.nextDanhSach,
        emotionQueue: res.nextEmotionQueue,
        practiceQueue: res.nextPracticeQueue,
      }));
      if (detailTarget?.loai === item.loai && detailTarget.id === item.id) {
        setDetailTarget(null);
      }
      setCardLimitNotice(false);
      setAnnouncement(`Đã bỏ chọn ${item.ten} (${res.nextDanhSach.length}/${STEP1_MAX_SELECTIONS})`);
    },
    [detailTarget, draft, onDraftChange, pushUndoSnapshot]
  );

  const handleClearHiddenItems = useCallback(
    (hiddenItems: Step1SelectionItem[]) => {
      if (hiddenItems.length === 0) return;
      pushUndoSnapshot(draft);
      let nextList = [...draft.danhSach];
      let nextEQ = draft.emotionQueue;
      let nextPQ = draft.practiceQueue;
      for (const item of hiddenItems) {
        const res = removeSelectionFromTray(nextList, nextEQ, nextPQ, item);
        nextList = res.nextDanhSach;
        nextEQ = res.nextEmotionQueue;
        nextPQ = res.nextPracticeQueue;
      }
      onDraftChange((prev) => ({
        ...prev,
        danhSach: nextList,
        emotionQueue: nextEQ,
        practiceQueue: nextPQ,
      }));
      setAnnouncement(`Đã bỏ ${hiddenItems.length} mục ở chế độ Hành giả`);
    },
    [draft, onDraftChange, pushUndoSnapshot]
  );

  const handleTapDeckCard = useCallback(
    (kind: 'camxuc' | 'trangthai', cardId: string) => {
      setLastFocusedDeck(kind);
      if (mode === 'simple') {
        // Simple mode handles full gloss toggle locally inside SwipeCardDeck
        return;
      }
      const existing = draft.danhSach.find((d) => d.loai === kind && d.id === cardId);
      setPendingCapDo(existing ? existing.capDo : 3);
      setDetailTarget((prev) =>
        prev?.loai === kind && prev.id === cardId ? null : { loai: kind, id: cardId }
      );
    },
    [draft.danhSach, mode]
  );

  const handleInspectTrayItem = useCallback(
    (item: Step1SelectionItem) => {
      if (mode === 'simple') return;
      if (item.loai === 'trangthai' && mode !== 'practitioner') return;
      setPendingCapDo(item.capDo);
      setDetailTarget({ loai: item.loai, id: item.id });
    },
    [mode]
  );

  const handleSelectEmotionNuance = useCallback(
    (familyId: string, sacThaiId: string | null) => {
      const existing = draft.danhSach.find((d) => d.loai === 'camxuc' && d.id === familyId);
      if (!existing && !draft.chuaGoiTen && draft.danhSach.length >= STEP1_MAX_SELECTIONS) {
        triggerCardLimitAlert();
        return;
      }

      const capDoToUse = existing ? existing.capDo : pendingCapDo;
      const item = createSelectionItemFromDeck('camxuc', familyId, mode, sacThaiId, capDoToUse);
      if (!item) return;

      const baseList = draft.chuaGoiTen ? [] : draft.danhSach;
      const res = upsertSelectionItem(baseList, draft.emotionQueue, draft.practiceQueue, item);
      if (!res.ok) {
        triggerCardLimitAlert();
        return;
      }

      pushUndoSnapshot(draft);
      onDraftChange((prev) => ({
        ...prev,
        chuaGoiTen: false,
        danhSach: res.nextDanhSach,
        bodySensationIds: [],
        emotionQueue: res.nextEmotionQueue,
        practiceQueue: res.nextPracticeQueue,
      }));
      vibrateSelect();
      setAnnouncement(formatSelectionAnnouncement(item, res.nextDanhSach.length));
    },
    [
      draft,
      mode,
      onDraftChange,
      pendingCapDo,
      pushUndoSnapshot,
      triggerCardLimitAlert,
      vibrateSelect,
    ]
  );

  const handleSelectDetailLevel = useCallback(
    (target: DetailTarget, capDo: Step1IntensityLevel | null) => {
      setPendingCapDo(capDo);
      const existing = draft.danhSach.find(
        (d) => d.loai === target.loai && d.id === target.id
      );
      if (!existing) return;

      const updatedItem: Step1SelectionItem = { ...existing, capDo };
      const res = upsertSelectionItem(
        draft.danhSach,
        draft.emotionQueue,
        draft.practiceQueue,
        updatedItem
      );
      pushUndoSnapshot(draft);
      onDraftChange((prev) => ({
        ...prev,
        danhSach: res.nextDanhSach,
      }));
      setAnnouncement(formatSelectionAnnouncement(updatedItem, res.nextDanhSach.length));
    },
    [draft, onDraftChange, pushUndoSnapshot]
  );

  const handleCommitDetailAsSelection = useCallback(
    (target: DetailTarget) => {
      const existing = draft.danhSach.find(
        (d) => d.loai === target.loai && d.id === target.id
      );
      if (existing) {
        setDetailTarget(null);
        return;
      }
      if (!draft.chuaGoiTen && draft.danhSach.length >= STEP1_MAX_SELECTIONS) {
        triggerCardLimitAlert();
        return;
      }
      const item = createSelectionItemFromDeck(
        target.loai,
        target.id,
        mode,
        null,
        pendingCapDo
      );
      if (!item) return;

      const baseList = draft.chuaGoiTen ? [] : draft.danhSach;
      const res = upsertSelectionItem(baseList, draft.emotionQueue, draft.practiceQueue, item);
      if (!res.ok) {
        triggerCardLimitAlert();
        return;
      }
      pushUndoSnapshot(draft);
      onDraftChange((prev) => ({
        ...prev,
        chuaGoiTen: false,
        danhSach: res.nextDanhSach,
        bodySensationIds: [],
        emotionQueue: res.nextEmotionQueue,
        practiceQueue: res.nextPracticeQueue,
      }));
      vibrateSelect();
      setAnnouncement(formatSelectionAnnouncement(item, res.nextDanhSach.length));
      setDetailTarget(null);
    },
    [
      draft,
      mode,
      onDraftChange,
      pendingCapDo,
      pushUndoSnapshot,
      triggerCardLimitAlert,
      vibrateSelect,
    ]
  );

  const enableBodyMode = useCallback(() => {
    pushUndoSnapshot(draft);
    onDraftChange((prev) => {
      // Return any cleared selections back to their decks cleanly
      let nextEQ = prev.emotionQueue;
      let nextPQ = prev.practiceQueue;
      for (const item of prev.danhSach) {
        const res = removeSelectionFromTray([], nextEQ, nextPQ, item);
        nextEQ = res.nextEmotionQueue;
        nextPQ = res.nextPracticeQueue;
      }
      return {
        ...prev,
        chuaGoiTen: true,
        danhSach: [],
        bodySensationIds: prev.cachedBodySensationIds,
        emotionQueue: nextEQ,
        practiceQueue: nextPQ,
      };
    });
    setDetailTarget(null);
    setBodyAccordionOpen(true);
    setConfirmBodyOpen(false);
    setAnnouncement('Đã bật chế độ Chưa gọi tên được');

    if (isMobile) {
      window.setTimeout(() => {
        bodyAccordionRef.current?.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }, 120);
    }
  }, [draft, isMobile, onDraftChange, prefersReduced, pushUndoSnapshot]);

  const handleToggleUnnamed = useCallback(() => {
    if (draft.chuaGoiTen) {
      pushUndoSnapshot(draft);
      onDraftChange((prev) => ({
        ...prev,
        chuaGoiTen: false,
        cachedBodySensationIds: prev.bodySensationIds,
        bodySensationIds: [],
      }));
      setBodyLimitNotice(false);
      setAnnouncement('Đã tắt Chưa gọi tên được, quay lại chọn thẻ');
      return;
    }

    if (draft.danhSach.length > 0) {
      setConfirmBodyOpen(true);
      return;
    }

    enableBodyMode();
  }, [draft, enableBodyMode, onDraftChange, pushUndoSnapshot]);

  const handleToggleBodySensation = useCallback(
    (id: string) => {
      const res = toggleBodySensationExclusive(draft.bodySensationIds, id);
      if (!res.ok) {
        triggerBodyLimitAlert();
        return;
      }
      pushUndoSnapshot(draft);
      onDraftChange((prev) => ({
        ...prev,
        bodySensationIds: res.nextIds,
        cachedBodySensationIds: res.nextIds,
      }));
      setBodyLimitNotice(false);
      const label = getBodySensationLabel(id);
      if (res.nextIds.includes(id)) {
        vibrateSelect();
        setAnnouncement(
          `Chọn ${label} (${res.nextIds.length}/${STEP1_MAX_BODY_SENSATIONS} cảm giác cơ thể)`
        );
      } else {
        setAnnouncement(`Bỏ chọn ${label}`);
      }
    },
    [draft.bodySensationIds, onDraftChange, pushUndoSnapshot, triggerBodyLimitAlert, vibrateSelect]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      onDraftChange((curr) => ({
        ...curr,
        chuaGoiTen: last.chuaGoiTen,
        danhSach: last.danhSach,
        bodySensationIds: last.bodySensationIds,
        cachedBodySensationIds:
          last.bodySensationIds.length > 0 ? last.bodySensationIds : curr.cachedBodySensationIds,
        emotionQueue: last.emotionQueue,
        practiceQueue: last.practiceQueue,
      }));
      setCardLimitNotice(false);
      setBodyLimitNotice(false);
      setAnnouncement('Đã hoàn tác thao tác gần nhất');
      return prev.slice(0, -1);
    });
  }, [onDraftChange]);

  // Global keyboard shortcuts for Desktop & accessibility
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (confirmBodyOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      if (e.key === 'Backspace') {
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      if (e.key === 'Escape' && detailTarget) {
        e.preventDefault();
        setDetailTarget(null);
        return;
      }

      if (draft.chuaGoiTen) return;

      const activeDeckKind: 'camxuc' | 'trangthai' =
        mode === 'practitioner'
          ? isMobile || (isTablet && !isLandscape)
            ? draft.practitionerTab
            : lastFocusedDeck
          : 'camxuc';

      const currentCardId =
        activeDeckKind === 'camxuc'
          ? draft.emotionQueue.remainingIds[0]
          : draft.practiceQueue.remainingIds[0];

      if (!currentCardId) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setExternalDeckAction({
          id: Date.now() + Math.random(),
          deck: activeDeckKind,
          type: 'left',
          cardId: currentCardId,
        });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setExternalDeckAction({
          id: Date.now() + Math.random(),
          deck: activeDeckKind,
          type: 'right',
          cardId: currentCardId,
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    confirmBodyOpen,
    detailTarget,
    draft.chuaGoiTen,
    draft.emotionQueue.remainingIds,
    draft.practiceQueue.remainingIds,
    draft.practitionerTab,
    handleUndo,
    isLandscape,
    isMobile,
    isTablet,
    lastFocusedDeck,
    mode,
    undoStack.length,
  ]);

  const hiddenPracticeItems = useMemo(
    () => getHiddenSelectionsForMode(draft.danhSach, mode),
    [draft.danhSach, mode]
  );

  const visibleTrayItems = useMemo(
    () =>
      mode === 'practitioner'
        ? draft.danhSach
        : draft.danhSach.filter((item) => item.loai === 'camxuc'),
    [draft.danhSach, mode]
  );

  const isDualSideBySide =
    mode === 'practitioner' && (isDesktop || (isTablet && isLandscape));
  const isPractitionerTabbed =
    mode === 'practitioner' && (isMobile || (isTablet && !isLandscape));

  const renderTrayContent = (compact = false) => (
    <div
      key={trayShakeTick}
      className={`rounded-2xl border border-hairline bg-paper p-3.5 sm:p-4 ${
        trayShakeTick > 0 ? 'animate-tray-shake' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="zen-label">
          Đã chọn ({draft.chuaGoiTen ? 0 : draft.danhSach.length}/{STEP1_MAX_SELECTIONS})
        </span>
        {visibleTrayItems.length > 0 && (
          <span className="text-[11px] text-ink-faint">
            {mode === 'simple' ? 'Quẹt trái để bỏ' : 'Chạm sửa · quẹt trái bỏ'}
          </span>
        )}
      </div>

      {visibleTrayItems.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {visibleTrayItems.map((item) => {
            const isPositive =
              item.loai === 'camxuc'
                ? getEmotionFamilyById(item.id)?.tone === 'gentle'
                : !HINDRANCE_PRACTICE_IDS.has(item.id);
            return (
              <SwipeableTrayChip
                key={`${item.loai}-${item.id}`}
                label={formatStep1ChipText(item)}
                positive={isPositive}
                canInspect={mode !== 'simple'}
                onInspect={() => handleInspectTrayItem(item)}
                onRemove={() => handleRemoveFromTray(item)}
                prefersReduced={prefersReduced}
                compact={compact}
              />
            );
          })}
        </div>
      ) : (
        <p className="mt-2 text-xs leading-relaxed text-ink-faint">
          {draft.chuaGoiTen
            ? 'Đang chuyển sang mô tả qua cảm giác cơ thể.'
            : hiddenPracticeItems.length > 0
              ? 'Các mục đã chọn đang ở chế độ Hành giả.'
              : 'Quẹt phải thẻ hoặc bấm “Chọn” để thêm tối đa 3 mục.'}
        </p>
      )}

      {hiddenPracticeItems.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <div className="zen-btn-glass inline-flex min-h-[36px] items-center gap-1.5 rounded-full pl-3 pr-1.5 text-[11px] font-medium text-sage-deep">
            <button
              type="button"
              onClick={() => onModeChange('practitioner')}
              className="cursor-pointer py-1 text-left hover:underline"
            >
              Có {hiddenPracticeItems.length} mục ở chế độ Hành giả
            </button>
            <button
              type="button"
              onClick={() => handleClearHiddenItems(hiddenPracticeItems)}
              aria-label={`Bỏ ${hiddenPracticeItems.length} mục ở chế độ Hành giả`}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-ink-faint hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
            >
              <X className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {cardLimitNotice && (
        <p role="status" className="mt-2.5 text-xs font-medium text-seal-text">
          Đã đủ 3 mục. Bỏ một mục để chọn thêm.
        </p>
      )}
    </div>
  );

  const renderDetailEditor = () => {
    if (mode === 'simple' || !detailTarget) return null;

    const isEmotion = detailTarget.loai === 'camxuc';
    const family = isEmotion ? getEmotionFamilyById(detailTarget.id) : undefined;
    const practice = !isEmotion ? getPracticeStateInfo(detailTarget.id) : undefined;
    if (isEmotion && !family) return null;
    if (!isEmotion && !practice) return null;

    const existing = draft.danhSach.find(
      (d) => d.loai === detailTarget.loai && d.id === detailTarget.id
    );
    const activeCapDo = existing ? existing.capDo : pendingCapDo;
    const isPositive = isEmotion
      ? family!.tone === 'gentle'
      : !HINDRANCE_PRACTICE_IDS.has(practice!.id);
    const accentTextClass = isPositive
      ? 'text-[#356B45] dark:text-[#8EC49B]'
      : 'text-[#C25A42] dark:text-[#F09A84]';

    const titleText = isEmotion ? family!.label : practice!.label;
    const glossText = isEmotion ? family!.gloss : practice!.gloss;
    const iconName: EmotionOption['iconName'] = isEmotion
      ? family!.iconName
      : PRACTICE_ICON_MAP[practice!.id] ?? 'CircleDashed';

    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${
                isPositive ? 'bg-[#5A8F69]' : 'bg-[#E5846B]'
              }`}
            >
              <EmotionIcon name={iconName} className="h-4 w-4" />
            </span>
            <div>
              <h4 className={`text-sm font-medium ${accentTextClass}`}>
                {isEmotion ? `Chi tiết của “${titleText}”` : `${titleText} · ${practice!.sub}`}
              </h4>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{glossText}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDetailTarget(null)}
            aria-label="Đóng vùng chi tiết"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-surface text-ink-soft hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>

        {/* Sắc thái (only for emotions) */}
        {isEmotion && family && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink">Sắc thái</span>
              <button
                type="button"
                aria-pressed={Boolean(existing && existing.sacThai === null)}
                onClick={() => handleSelectEmotionNuance(family.id, null)}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs font-medium ${
                  existing && existing.sacThai === null
                    ? 'zen-btn-glass-active'
                    : 'zen-btn-glass text-ink-soft hover:text-ink'
                }`}
              >
                {existing && existing.sacThai === null && (
                  <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                )}
                <span>Chọn chung: {family.label}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {family.nuances.map((nuance) => {
                const active = Boolean(existing && existing.sacThaiId === nuance.id);
                return (
                  <button
                    key={nuance.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectEmotionNuance(family.id, nuance.id)}
                    className={`flex min-h-[54px] cursor-pointer flex-col justify-center rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-sage/55 bg-mist text-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--sage)_22%,transparent)]'
                        : 'border-hairline bg-surface text-ink hover:border-sage/35'
                    }`}
                  >
                    <span className={`flex items-center justify-between gap-2 text-xs font-medium ${accentTextClass}`}>
                      <span>{nuance.label}</span>
                      {active && (
                        <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      )}
                    </span>
                    <span className="mt-0.5 text-[11px] leading-snug text-ink-soft">
                      {nuance.gloss}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Cấp độ 5 mức (tùy chọn) */}
        <div className="space-y-2 border-t border-hairline/75 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink">
              Cấp độ {activeCapDo ? `· ${getStep1IntensityLabel(activeCapDo)}` : '· Đã bỏ qua'}
            </span>
            <button
              type="button"
              aria-pressed={activeCapDo === null}
              onClick={() => handleSelectDetailLevel(detailTarget, null)}
              className={`min-h-[36px] rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                activeCapDo === null
                  ? 'zen-btn-glass-active'
                  : 'text-ink-faint underline underline-offset-4 hover:text-ink'
              }`}
            >
              Bỏ qua cấp độ
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {STEP1_INTENSITY_LEVELS.map((lvl) => {
              const selected = activeCapDo === lvl.value;
              return (
                <button
                  key={lvl.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectDetailLevel(detailTarget, lvl.value)}
                  className={`min-h-[42px] cursor-pointer rounded-xl px-1.5 py-1.5 text-center text-[11px] font-medium transition-all sm:text-xs ${
                    selected
                      ? 'zen-btn-glass-active'
                      : 'zen-btn-glass text-ink-soft hover:text-ink'
                  }`}
                >
                  {lvl.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Action footer for detail view */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {!existing ? (
            <button
              type="button"
              onClick={() => handleCommitDetailAsSelection(detailTarget)}
              className="zen-btn-primary min-h-[44px] px-4 text-xs font-medium"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Chọn: {titleText}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDetailTarget(null)}
              className="zen-btn-secondary min-h-[44px] px-4 text-xs font-medium"
            >
              Xong
            </button>
          )}
        </div>
      </div>
    );
  };

  const HeadingTag = headingAs;
  const displayedCount = draft.chuaGoiTen ? 0 : draft.danhSach.length;

  return (
    <div className="space-y-5">
      {/* Live announcer for screen readers */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Header Row: Title + Subtitle (left), 3-mode Switcher (right) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <HeadingTag className="font-serif-zen text-[clamp(1.45rem,3vw,1.95rem)] font-medium leading-tight text-ink">
            {title}
          </HeadingTag>
          <p className="text-sm text-ink-soft">
            {subtitle} ({displayedCount}/{STEP1_MAX_SELECTIONS})
          </p>
        </div>

        <div
          role="group"
          aria-label="Chế độ chọn cảm xúc"
          className="zen-btn-glass grid w-full grid-cols-3 p-1 sm:inline-flex sm:w-auto sm:shrink-0 sm:self-start"
        >
          {CHECKIN_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                title={m.description}
                onClick={() => onModeChange(m.id)}
                className={`min-h-[44px] whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium transition-all sm:px-4 ${
                  active
                    ? 'zen-btn-glass-active'
                    : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tablet Portrait Sticky Tray in Hành giả mode */}
      {isTablet && !isLandscape && mode === 'practitioner' && (
        <div className="sticky top-2 z-20 rounded-2xl bg-surface/92 backdrop-blur-md">
          {renderTrayContent(true)}
        </div>
      )}

      {/* Practitioner Sub-Tabs on Mobile or Tablet Portrait */}
      {isPractitionerTabbed && (
        <div
          role="tablist"
          aria-label="Chọn bộ thẻ Cảm xúc hoặc Trạng thái tu tập"
          className="zen-btn-glass grid w-full grid-cols-2 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={draft.practitionerTab === 'camxuc'}
            onClick={() =>
              onDraftChange((prev) => ({ ...prev, practitionerTab: 'camxuc' }))
            }
            className={`min-h-[44px] rounded-full px-3 text-xs font-medium transition-all ${
              draft.practitionerTab === 'camxuc'
                ? 'zen-btn-glass-active'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            Cảm xúc ({emotionCards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={draft.practitionerTab === 'trangthai'}
            onClick={() =>
              onDraftChange((prev) => ({ ...prev, practitionerTab: 'trangthai' }))
            }
            className={`min-h-[44px] rounded-full px-3 text-xs font-medium transition-all ${
              draft.practitionerTab === 'trangthai'
                ? 'zen-btn-glass-active'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            Trạng thái tu tập ({practiceCards.length})
          </button>
        </div>
      )}

      {/* Main Deck Area (dims softly & disables interaction when "Chưa gọi tên được" is active) */}
      <div
        aria-disabled={draft.chuaGoiTen}
        className={`space-y-4 transition-opacity duration-200 ${
          draft.chuaGoiTen ? 'pointer-events-none select-none opacity-40' : 'opacity-100'
        }`}
      >
        {isDualSideBySide ? (
          /* Desktop & Tablet Landscape Hành giả: Two decks side-by-side + shared Tray */
          <div className="space-y-5">
            {renderTrayContent()}

            <div className="grid grid-cols-2 items-start gap-4 lg:gap-5">
              <div className="space-y-2 rounded-2xl border border-hairline/75 bg-paper/45 p-3.5 lg:p-4">
                <div className="text-xs font-medium text-ink-soft">Cảm xúc</div>
                <SwipeCardDeck
                  cards={emotionCards}
                  remainingCount={emotionCards.length}
                  passedCount={draft.emotionQueue.passedIds.length}
                  isSimpleMode={false}
                  canSelectMore={draft.danhSach.length < STEP1_MAX_SELECTIONS}
                  canUndo={undoStack.length > 0}
                  disabled={draft.chuaGoiTen}
                  compact
                  deckAriaLabel="Chồng thẻ 17 cảm xúc"
                  onSwipeRight={(id) => handleSwipeRight('camxuc', id)}
                  onSwipeLeft={(id) => handleSwipeLeft('camxuc', id)}
                  onLimitBlocked={triggerCardLimitAlert}
                  onTapCard={(id) => handleTapDeckCard('camxuc', id)}
                  onLoopDeck={() => handleLoopDeck('camxuc')}
                  onUndo={handleUndo}
                  prefersReduced={prefersReduced}
                  externalAction={
                    externalDeckAction?.deck === 'camxuc'
                      ? {
                          id: externalDeckAction.id,
                          type: externalDeckAction.type,
                          cardId: externalDeckAction.cardId,
                        }
                      : null
                  }
                />
              </div>

              <div className="space-y-2 rounded-2xl border border-hairline/75 bg-paper/45 p-3.5 lg:p-4">
                <div className="text-xs font-medium text-ink-soft">Trạng thái trong tu tập</div>
                <SwipeCardDeck
                  cards={practiceCards}
                  remainingCount={practiceCards.length}
                  passedCount={draft.practiceQueue.passedIds.length}
                  isSimpleMode={false}
                  canSelectMore={draft.danhSach.length < STEP1_MAX_SELECTIONS}
                  canUndo={undoStack.length > 0}
                  disabled={draft.chuaGoiTen}
                  compact
                  deckAriaLabel="Chồng thẻ 11 trạng thái trong tu tập"
                  onSwipeRight={(id) => handleSwipeRight('trangthai', id)}
                  onSwipeLeft={(id) => handleSwipeLeft('trangthai', id)}
                  onLimitBlocked={triggerCardLimitAlert}
                  onTapCard={(id) => handleTapDeckCard('trangthai', id)}
                  onLoopDeck={() => handleLoopDeck('trangthai')}
                  onUndo={handleUndo}
                  prefersReduced={prefersReduced}
                  externalAction={
                    externalDeckAction?.deck === 'trangthai'
                      ? {
                          id: externalDeckAction.id,
                          type: externalDeckAction.type,
                          cardId: externalDeckAction.cardId,
                        }
                      : null
                  }
                />
              </div>
            </div>
          </div>
        ) : (
          /* Giản dị, Tinh tế, or Tabbed Hành giả */
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_256px]">
            <div className="min-w-0">
              {(!isPractitionerTabbed || draft.practitionerTab === 'camxuc') && (
                <SwipeCardDeck
                  cards={emotionCards}
                  remainingCount={emotionCards.length}
                  passedCount={draft.emotionQueue.passedIds.length}
                  isSimpleMode={mode === 'simple'}
                  canSelectMore={draft.danhSach.length < STEP1_MAX_SELECTIONS}
                  canUndo={undoStack.length > 0}
                  disabled={draft.chuaGoiTen}
                  deckAriaLabel="Chồng thẻ 17 cảm xúc"
                  onSwipeRight={(id) => handleSwipeRight('camxuc', id)}
                  onSwipeLeft={(id) => handleSwipeLeft('camxuc', id)}
                  onLimitBlocked={triggerCardLimitAlert}
                  onTapCard={(id) => handleTapDeckCard('camxuc', id)}
                  onLoopDeck={() => handleLoopDeck('camxuc')}
                  onUndo={handleUndo}
                  prefersReduced={prefersReduced}
                  externalAction={
                    externalDeckAction?.deck === 'camxuc'
                      ? {
                          id: externalDeckAction.id,
                          type: externalDeckAction.type,
                          cardId: externalDeckAction.cardId,
                        }
                      : null
                  }
                />
              )}

              {isPractitionerTabbed && draft.practitionerTab === 'trangthai' && (
                <SwipeCardDeck
                  cards={practiceCards}
                  remainingCount={practiceCards.length}
                  passedCount={draft.practiceQueue.passedIds.length}
                  isSimpleMode={false}
                  canSelectMore={draft.danhSach.length < STEP1_MAX_SELECTIONS}
                  canUndo={undoStack.length > 0}
                  disabled={draft.chuaGoiTen}
                  deckAriaLabel="Chồng thẻ 11 trạng thái trong tu tập"
                  onSwipeRight={(id) => handleSwipeRight('trangthai', id)}
                  onSwipeLeft={(id) => handleSwipeLeft('trangthai', id)}
                  onLimitBlocked={triggerCardLimitAlert}
                  onTapCard={(id) => handleTapDeckCard('trangthai', id)}
                  onLoopDeck={() => handleLoopDeck('trangthai')}
                  onUndo={handleUndo}
                  prefersReduced={prefersReduced}
                  externalAction={
                    externalDeckAction?.deck === 'trangthai'
                      ? {
                          id: externalDeckAction.id,
                          type: externalDeckAction.type,
                          cardId: externalDeckAction.cardId,
                        }
                      : null
                  }
                />
              )}
            </div>

            {/* Desktop & Tablet Tray (Mobile tray lives in sticky bottom bar) */}
            {!isMobile && !(isTablet && !isLandscape && mode === 'practitioner') && (
              <div className="min-w-0">{renderTrayContent()}</div>
            )}
          </div>
        )}

        {/* Inline Detail Drawer for Desktop & Tablet (stable container, no page jump) */}
        {!isMobile && mode !== 'simple' && detailTarget && (
          <div
            aria-live="polite"
            className="rounded-2xl border border-sage/35 bg-paper p-4 sm:p-5"
          >
            {renderDetailEditor()}
          </div>
        )}

        {isDesktop && (
          <p className="text-center text-[11px] text-ink-faint">
            Phím tắt: ← Để lại · → Chọn · Backspace hoặc Ctrl/Cmd+Z Hoàn tác
          </p>
        )}
      </div>

      {/* Bottom-left: "Chưa gọi tên được" + Body Sensations Flow */}
      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          aria-pressed={draft.chuaGoiTen}
          onClick={handleToggleUnnamed}
          className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-all ${
            draft.chuaGoiTen
              ? 'zen-btn-glass-active'
              : 'zen-btn-glass text-tea-deep hover:text-ink'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              draft.chuaGoiTen ? 'bg-current opacity-85' : 'bg-ink-faint/65'
            }`}
            aria-hidden="true"
          />
          <span>{UNNAMED_EMOTION.label}</span>
        </button>

        {draft.chuaGoiTen && (
          <div ref={bodyAccordionRef} className="space-y-2.5 scroll-mb-40">
            <p
              aria-live="polite"
              className="rounded-2xl border border-hairline bg-paper px-4 py-3 text-xs text-ink-soft"
            >
              {UNNAMED_EMOTION.hint}
            </p>

            <div className="rounded-2xl border border-hairline bg-paper">
              <button
                type="button"
                aria-expanded={bodyAccordionOpen}
                aria-controls="body-sensations-accordion"
                onClick={() => setBodyAccordionOpen((open) => !open)}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-ink"
              >
                <span>
                  Cơ thể đang cảm thấy gì? (không bắt buộc)
                  {draft.bodySensationIds.length > 0 &&
                    ` · ${draft.bodySensationIds.length}/${STEP1_MAX_BODY_SENSATIONS}`}
                </span>
                {bodyAccordionOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.6} aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.6} aria-hidden="true" />
                )}
              </button>

              {bodyAccordionOpen && (
                <div
                  id="body-sensations-accordion"
                  className="space-y-3 border-t border-hairline px-4 py-3.5"
                >
                  <p className="text-[11px] text-ink-soft">
                    Chọn tối đa 3 cảm giác bạn nhận ra trên cơ thể ({draft.bodySensationIds.length}/
                    {STEP1_MAX_BODY_SENSATIONS}).
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {BODY_SENSATIONS.map((s) => {
                      const active = draft.bodySensationIds.includes(s.id);
                      const hasThreeNormal =
                        draft.bodySensationIds.filter((x) => x !== EXCLUSIVE_BODY_SENSATION_ID)
                          .length >= STEP1_MAX_BODY_SENSATIONS;
                      const isMuted =
                        !active && s.id !== EXCLUSIVE_BODY_SENSATION_ID && hasThreeNormal;

                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="checkbox"
                          aria-checked={active}
                          onClick={() => handleToggleBodySensation(s.id)}
                          className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-all ${
                            active
                              ? 'zen-btn-glass-active'
                              : isMuted
                                ? 'zen-btn-glass opacity-45'
                                : 'zen-btn-glass text-ink-soft hover:text-ink'
                          }`}
                        >
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                          )}
                          <span>{s.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {bodyLimitNotice && (
                    <p role="status" className="text-xs font-medium text-seal-text">
                      Đã đủ 3 cảm giác. Bỏ một cảm giác để chọn thêm.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Sticky Tray + Skip/Continue Footer (keeps Tiếp tục always accessible above BottomNav) */}
      {isMobile && (
        <div
          ref={mobileStickyRef}
          className="sticky bottom-[calc(4rem+max(0.5rem,env(safe-area-inset-bottom)))] z-20 -mx-2 rounded-2xl border border-hairline bg-surface/95 px-3 py-2.5 shadow-[0_-8px_24px_-12px_rgba(43,42,38,0.16)] backdrop-blur-xl dark:shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.45)]"
        >
          {/* Compact tray header + chips */}
          <div className={`${trayShakeTick > 0 ? 'animate-tray-shake' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[11px] font-medium text-ink-soft">
                Đã chọn {displayedCount}/{STEP1_MAX_SELECTIONS}
              </span>
              {hiddenPracticeItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onModeChange('practitioner')}
                  className="text-[11px] font-medium text-sage-deep underline underline-offset-2"
                >
                  Có {hiddenPracticeItems.length} mục ở chế độ Hành giả
                </button>
              )}
            </div>

            {visibleTrayItems.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {visibleTrayItems.map((item) => {
                  const isPositive =
                    item.loai === 'camxuc'
                      ? getEmotionFamilyById(item.id)?.tone === 'gentle'
                      : !HINDRANCE_PRACTICE_IDS.has(item.id);
                  return (
                    <SwipeableTrayChip
                      key={`mob-${item.loai}-${item.id}`}
                      label={formatStep1ChipText(item)}
                      positive={isPositive}
                      canInspect={mode !== 'simple'}
                      onInspect={() => handleInspectTrayItem(item)}
                      onRemove={() => handleRemoveFromTray(item)}
                      prefersReduced={prefersReduced}
                      compact
                    />
                  );
                })}
              </div>
            )}

            {cardLimitNotice && (
              <p role="status" className="mt-1 text-[11px] font-medium text-seal-text">
                Đã đủ 3 mục. Bỏ một mục để chọn thêm.
              </p>
            )}
          </div>

          {(onSkipStep || onContinueStep) && (
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-hairline/75 pt-2">
              {onSkipStep ? (
                <button
                  type="button"
                  onClick={onSkipStep}
                  className="zen-btn-link min-h-[44px] px-2 text-xs text-ink-soft hover:text-ink"
                >
                  Bỏ qua
                </button>
              ) : (
                <span />
              )}

              {onContinueStep && (
                <button
                  type="button"
                  disabled={!canContinue}
                  onClick={onContinueStep}
                  className="zen-btn-primary min-h-[44px] px-5 text-xs font-medium disabled:opacity-45"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Bottom Sheet for Nuance + 5-Level Detail (sits directly above sticky footer, NEVER covers Tiếp tục) */}
      {isMobile &&
        mode !== 'simple' &&
        detailTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-40">
            {/* Backdrop above bottom bar */}
            <div
              onClick={() => setDetailTarget(null)}
              style={{
                bottom: `${sheetBottomOffset}px`,
              }}
              className="pointer-events-auto fixed inset-x-0 top-0 bg-black/25 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <div
              ref={sheetRef}
              role="dialog"
              aria-modal="false"
              aria-label="Chi tiết sắc thái và cấp độ"
              onPointerDown={(e) => {
                if (!(e.target as HTMLElement).closest('[data-sheet-handle="true"]')) return;
                sheetDragRef.current = {
                  pointerId: e.pointerId,
                  startY: e.clientY,
                  dy: 0,
                };
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }}
              onPointerMove={(e) => {
                const st = sheetDragRef.current;
                if (st.pointerId !== e.pointerId) return;
                const dy = Math.max(0, e.clientY - st.startY);
                st.dy = dy;
                if (sheetRef.current) {
                  sheetRef.current.style.transition = 'none';
                  sheetRef.current.style.transform = `translate3d(0px, ${dy}px, 0px)`;
                }
              }}
              onPointerUp={(e) => {
                const st = sheetDragRef.current;
                if (st.pointerId !== e.pointerId) return;
                const dy = st.dy;
                sheetDragRef.current.pointerId = null;
                if (dy > 64) {
                  setDetailTarget(null);
                } else if (sheetRef.current) {
                  sheetRef.current.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)';
                  sheetRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
                }
              }}
              style={{
                bottom: `${sheetBottomOffset}px`,
                willChange: 'transform',
              }}
              className="pointer-events-auto fixed inset-x-2 max-h-[54dvh] overflow-y-auto rounded-t-3xl rounded-b-2xl border border-hairline bg-surface p-4 shadow-2xl zen-scrollbar"
            >
              <div
                data-sheet-handle="true"
                className="mx-auto mb-3 flex w-full cursor-grab justify-center py-1"
              >
                <span className="h-1.5 w-10 rounded-full bg-ink-faint/35" aria-hidden="true" />
              </div>
              {renderDetailEditor()}
            </div>
          </div>,
          document.body
        )}

      {/* Confirmation dialog when switching to "Chưa gọi tên được" while cards are selected */}
      <ConfirmDialog
        open={confirmBodyOpen}
        title="Chuyển sang mô tả bằng cơ thể?"
        description="Bỏ các mục đã chọn để chuyển sang mô tả bằng cơ thể?"
        confirmLabel="Chuyển sang mô tả cơ thể"
        cancelLabel="Giữ lại các thẻ"
        onConfirm={enableBodyMode}
        onCancel={() => setConfirmBodyOpen(false)}
      />
    </div>
  );
};
