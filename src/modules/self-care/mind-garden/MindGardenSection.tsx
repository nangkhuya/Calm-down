import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Box,
  ChevronDown,
  Clock,
  Download,
  Droplets,
  Eye,
  Flower2,
  HelpCircle,
  Layers,
  LayoutGrid,
  Leaf,
  Maximize2,
  Minimize2,
  Mountain,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  SunMoon,
  Trees,
  Upload,
  Waves,
  X,
} from 'lucide-react';
import { GardenIcon } from '../../../components/artwork/index.ts';
import { usePreferences } from '../../../hooks/usePreferences.tsx';
import { useReminders } from '../../../hooks/useReminders.tsx';
import {
  consumeContinuitySection,
  useSaveContinuitySnapshot,
  writeContinuitySection,
} from '../../../services/app/activityContinuityService.ts';
import {
  GARDEN_REMINDER_ID,
  GARDEN_REMINDER_TITLE,
  isValidTimeSlot,
} from '../../reminders/reminderEngine.ts';
import {
  DHARMA_LANDSCAPE_CATEGORIES,
  GARDEN_PLOT_COUNT,
  LANDSCAPE_CATEGORY_LABELS,
  WEED_SUGGESTIONS,
  canWaterFlower,
  dissolvePlantIntoEmptiness,
  formatGardenDaysElapsed,
  formatRemainingCooldown,
  getCategoryStageLabel,
  getCategoryWiltLabel,
  getDisplayPlantLabel,
  getFlowerWiltState,
  getGentleGardenReminderNotice,
  getPlantLandscapeCategory,
  getStageReflectionQuestion,
  inferDharmaLandscapeCategory,
  recognizeWeedInGarden,
  sowSeedInGarden,
  syncGardenState,
  waterFlowerInGarden,
} from './gardenEngine.ts';
import {
  exportGardenBackupJson,
  loadMindGardenState,
  parseGardenBackupJson,
  saveMindGardenState,
} from './gardenStorage.ts';
import { playGardenChime, playGardenSnip } from './gardenAudio.ts';
import {
  applyTrimmedCells,
  completeOvergrowthClearing,
  computeOvergrowthProgress,
  createSimulatedOvergrowthState,
  formatAbsentDaysNotice,
  loadGardenOvergrowthState,
  recordGardenGatewayEntry,
  saveGardenOvergrowthState,
  trimNextBatchOfCells,
  type GardenOvergrowthState,
} from './gardenOvergrowth.ts';
import { GardenShearsIcon } from './GardenShearsIcon.tsx';
import { GardenCanvas3D, isWebGLSupported } from './GardenCanvas3D.tsx';
import { MindGardenTreeCover } from './MindGardenTreeCover.tsx';
import type {
  ChildFlowerSuggestion,
  DharmaLandscapeCategory,
  GardenPlant,
  GardenVisualFxEvent,
  MindGardenState,
  PlantType,
} from './types.ts';

function renderCategoryIcon(category: DharmaLandscapeCategory, className = 'h-3.5 w-3.5') {
  switch (category) {
    case 'mountain':
      return <Mountain className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'celestial':
      return <SunMoon className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'water':
      return <Waves className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'tree':
      return <Trees className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'flower':
    default:
      return <Flower2 className={className} strokeWidth={1.6} aria-hidden="true" />;
  }
}

function formatHistoryActionLabel(action: string): string {
  switch (action) {
    case 'sow':
      return 'Gieo hạt';
    case 'water':
      return 'Tưới cây';
    case 'bloom-joy':
      return 'Gửi niềm vui · Nở hoa';
    case 'recognize':
      return 'Nhận biết';
    case 'humus':
      return 'Hóa đất mùn';
    case 'dissolve':
      return 'Tan vào hư không';
    default:
      return 'Ghi nhận';
  }
}

export const MindGardenSection: React.FC = () => {
  const { preferences, resolvedTheme } = usePreferences();
  const {
    state: reminderState,
    addCustomActivity,
    toggleActivityEnabled,
    updateActivity,
  } = useReminders();
  const isDark = resolvedTheme === 'dark';

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const restoredGardenRef = useRef(consumeContinuitySection('garden'));
  const restoredGarden = restoredGardenRef.current;

  const [gardenEntered, setGardenEntered] = useState(false);
  const [garden, setGarden] = useState<MindGardenState>(() => loadMindGardenState());
  const [selectedPlot, setSelectedPlot] = useState<number | null>(
    () => restoredGarden?.selectedPlot ?? null
  );
  const [webglAvailable, setWebglAvailable] = useState<boolean>(() => isWebGLSupported());
  const [prefer2DView, setPrefer2DView] = useState(() => restoredGarden?.prefer2DView ?? false);
  const [lastFx, setLastFx] = useState<GardenVisualFxEvent | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [childSuggestion, setChildSuggestion] = useState<ChildFlowerSuggestion | null>(null);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [mindDiagramOpen, setMindDiagramOpen] = useState(
    () => restoredGarden?.mindDiagramOpen ?? false
  );
  const [mindDiagramExpanded, setMindDiagramExpanded] = useState(false);
  const [gardenMenuOpen, setGardenMenuOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [overgrowth, setOvergrowth] = useState<GardenOvergrowthState>(() =>
    loadGardenOvergrowthState()
  );
  const [trimMode, setTrimMode] = useState(false);
  const [sweepTriggerId, setSweepTriggerId] = useState(0);

  // Sow form state
  const [sowType, setSowType] = useState<PlantType>(
    () => (restoredGarden?.sowType as PlantType | undefined) ?? 'flower'
  );
  const [sowCategory, setSowCategory] = useState<DharmaLandscapeCategory>(
    () => (restoredGarden?.sowCategory as DharmaLandscapeCategory | undefined) ?? 'mountain'
  );
  const [sowName, setSowName] = useState(() => restoredGarden?.sowName ?? '');
  const [sowNote, setSowNote] = useState(() => restoredGarden?.sowNote ?? '');

  // Care form state
  const [stillPresent, setStillPresent] = useState<'Còn' | 'Chưa rõ'>('Còn');
  const [bringsJoy, setBringsJoy] = useState<'Có' | 'Chưa'>('Có');
  const [weedPushing, setWeedPushing] = useState<'Vẫn còn' | 'Đã lắng dịu'>('Vẫn còn');
  const [careNote, setCareNote] = useState(() => restoredGarden?.careNote ?? '');

  const overgrowthRef = useRef(overgrowth);
  overgrowthRef.current = overgrowth;
  const overgrowthSaveTimerRef = useRef<number | null>(null);

  const flushOvergrowthSave = useCallback((stateToSave?: GardenOvergrowthState) => {
    if (overgrowthSaveTimerRef.current !== null) {
      window.clearTimeout(overgrowthSaveTimerRef.current);
      overgrowthSaveTimerRef.current = null;
    }
    saveGardenOvergrowthState(stateToSave ?? overgrowthRef.current);
  }, []);

  const scheduleOvergrowthSave = useCallback((nextState: GardenOvergrowthState) => {
    overgrowthRef.current = nextState;
    if (overgrowthSaveTimerRef.current !== null) {
      window.clearTimeout(overgrowthSaveTimerRef.current);
    }
    overgrowthSaveTimerRef.current = window.setTimeout(() => {
      overgrowthSaveTimerRef.current = null;
      saveGardenOvergrowthState(overgrowthRef.current);
    }, 360);
  }, []);

  useEffect(() => {
    return () => {
      if (overgrowthSaveTimerRef.current !== null) {
        window.clearTimeout(overgrowthSaveTimerRef.current);
        overgrowthSaveTimerRef.current = null;
        saveGardenOvergrowthState(overgrowthRef.current);
      }
    };
  }, []);

  useSaveContinuitySnapshot(() => {
    saveMindGardenState(garden);
    flushOvergrowthSave();
    writeContinuitySection('garden', {
      selectedPlot,
      prefer2DView,
      mindDiagramOpen,
      sowType,
      sowCategory,
      sowName,
      sowNote,
      careNote,
    });
  });

  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const gardenStageRef = useRef<HTMLDivElement | null>(null);
  const gardenMenuRef = useRef<HTMLDivElement | null>(null);
  const legendMenuRef = useRef<HTMLDivElement | null>(null);

  // Sync timestamp-driven progression on mount and periodically
  useEffect(() => {
    const tick = () => {
      setGarden((prev) => {
        const next = syncGardenState(prev, Date.now());
        if (next !== prev) {
          saveMindGardenState(next);
        }
        return next;
      });
    };
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Persist garden state on change
  useEffect(() => {
    saveMindGardenState(garden);
  }, [garden]);

  // Escape key closes Mind Diagram popup first (capture phase) or open side popup
  useEffect(() => {
    if (!mindDiagramOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setMindDiagramOpen(false);
        setMindDiagramExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [mindDiagramOpen]);

  useEffect(() => {
    if (!trimMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setTrimMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [trimMode]);

  useEffect(() => {
    if (selectedPlot === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedPlot(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPlot]);

  useEffect(() => {
    if (!gardenMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (gardenMenuRef.current && !gardenMenuRef.current.contains(event.target as Node)) {
        setGardenMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setGardenMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [gardenMenuOpen]);

  useEffect(() => {
    if (!legendOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (legendMenuRef.current && !legendMenuRef.current.contains(event.target as Node)) {
        setLegendOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setLegendOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [legendOpen]);

  const emitFx = useCallback(
    (plotIndex: number, kind: GardenVisualFxEvent['kind'], plantType: PlantType) => {
      setLastFx({
        id: Date.now() + Math.floor(Math.random() * 1000),
        plotIndex,
        kind,
        plantType,
        timestamp: Date.now(),
      });
    },
    []
  );

  const handleEnterGarden = useCallback(() => {
    const { state: nextOvergrowth, newlyTriggered } = recordGardenGatewayEntry(Date.now());
    overgrowthRef.current = nextOvergrowth;
    setOvergrowth(nextOvergrowth);
    setTrimMode(false);
    if (newlyTriggered || nextOvergrowth.active) {
      setSelectedPlot(null);
    }
    setGardenEntered(true);
  }, []);

  const handleToggleTrimMode = useCallback((next: boolean) => {
    setTrimMode(next);
    if (next) {
      setSelectedPlot(null);
      setGardenMenuOpen(false);
      setLegendOpen(false);
    }
  }, []);

  const finalizeOvergrowthClean = useCallback(
    (cleanedState: GardenOvergrowthState) => {
      overgrowthRef.current = cleanedState;
      flushOvergrowthSave(cleanedState);
      setTrimMode(false);
      playGardenChime('clean');
      setStatusMessage('Mảnh đất tâm đã quang đãng, nhẹ nhàng trở lại.');
    },
    [flushOvergrowthSave]
  );

  const handleTrimCells = useCallback(
    (clearedIndices: number[]) => {
      if (clearedIndices.length === 0) return;
      const result = applyTrimmedCells(overgrowthRef.current, clearedIndices, Date.now());
      if (!result.changed) return;
      setOvergrowth(result.state);
      if (result.completed) {
        finalizeOvergrowthClean(result.state);
      } else {
        scheduleOvergrowthSave(result.state);
      }
    },
    [finalizeOvergrowthClean, scheduleOvergrowthSave]
  );

  const handleCompleteOvergrowth = useCallback(() => {
    if (!overgrowthRef.current.active) return;
    const cleaned = completeOvergrowthClearing(overgrowthRef.current, Date.now());
    setOvergrowth(cleaned);
    finalizeOvergrowthClean(cleaned);
  }, [finalizeOvergrowthClean]);

  const handleRequestQuickSweep = useCallback(() => {
    if (!overgrowthRef.current.active) return;
    setSweepTriggerId((id) => id + 1);
  }, []);

  const handleTrim2DBatch = useCallback(() => {
    const result = trimNextBatchOfCells(overgrowthRef.current, 16, Date.now());
    if (!result.changed) return;
    playGardenSnip(0.9);
    setOvergrowth(result.state);
    if (result.completed) {
      finalizeOvergrowthClean(result.state);
    } else {
      flushOvergrowthSave(result.state);
    }
  }, [finalizeOvergrowthClean, flushOvergrowthSave]);

  const handleSimulateOvergrowth = useCallback(() => {
    const simulated = createSimulatedOvergrowthState(overgrowthRef.current, Date.now(), 7);
    overgrowthRef.current = simulated;
    flushOvergrowthSave(simulated);
    setOvergrowth(simulated);
    setTrimMode(false);
    setSelectedPlot(null);
    setStatusMessage(null);
    setErrorMessage(null);
  }, [flushOvergrowthSave]);

  const overgrowthProgress = useMemo(
    () => (overgrowth.active ? computeOvergrowthProgress(overgrowth.cellMask) : null),
    [overgrowth]
  );

  const openPlot = useCallback(
    (plotIndex: number, scrollGardenIntoView = false) => {
      setTrimMode(false);
      setErrorMessage(null);
      setCareNote('');
      setSowNote('');
      setSowName('');
      setSowType('flower');
      setSowCategory('mountain');
      setStillPresent('Còn');
      setBringsJoy('Có');
      setWeedPushing('Vẫn còn');
      setHistoryExpanded(false);
      setSelectedPlot(plotIndex);

      if (scrollGardenIntoView && gardenStageRef.current) {
        const rect = gardenStageRef.current.getBoundingClientRect();
        if (rect.top < 64 || rect.bottom > window.innerHeight) {
          gardenStageRef.current.scrollIntoView({
            behavior: prefersReduced ? 'auto' : 'smooth',
            block: 'nearest',
          });
        }
      }
    },
    [prefersReduced]
  );

  const selectedPlant: GardenPlant | null =
    selectedPlot !== null ? (garden.plots[selectedPlot] ?? null) : null;

  const gentleNotice = useMemo(
    () => getGentleGardenReminderNotice(garden),
    [garden]
  );

  const gardenReminder = useMemo(
    () =>
      reminderState.activities.find(
        (a) => a.id === GARDEN_REMINDER_ID || a.title === GARDEN_REMINDER_TITLE
      ),
    [reminderState.activities]
  );

  const gardenReminderTime = gardenReminder?.times[0] ?? '20:00';

  const handleToggleGardenReminder = () => {
    setErrorMessage(null);
    if (!gardenReminder) {
      addCustomActivity({
        title: GARDEN_REMINDER_TITLE,
        description: 'Ghé thăm mảnh đất tâm nhẹ nhàng một phút mỗi ngày',
        times: [gardenReminderTime],
        customMessage: 'Vườn có một cây đang cần được nhìn lại.',
      });
      setStatusMessage(`Đã thêm lời nhắc nhẹ lúc ${gardenReminderTime} trong mục Nhắc lịch.`);
      return;
    }
    toggleActivityEnabled(gardenReminder.id);
    setStatusMessage(
      gardenReminder.enabled
        ? 'Đã tạm tắt lời nhắc Vườn Tâm.'
        : `Đã bật lại lời nhắc nhẹ Vườn Tâm lúc ${gardenReminderTime}.`
    );
  };

  const handleChangeGardenReminderTime = (nextTime: string) => {
    setErrorMessage(null);
    if (!isValidTimeSlot(nextTime)) return;
    if (!gardenReminder) {
      addCustomActivity({
        title: GARDEN_REMINDER_TITLE,
        description: 'Ghé thăm mảnh đất tâm nhẹ nhàng một phút mỗi ngày',
        times: [nextTime],
        customMessage: 'Vườn có một cây đang cần được nhìn lại.',
      });
    } else {
      updateActivity(gardenReminder.id, {
        times: [nextTime],
        enabled: true,
      });
    }
    setStatusMessage(`Đã đặt giờ nhắc nhẹ Vườn Tâm lúc ${nextTime}.`);
  };

  const handleSowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPlot === null) return;
    const cleanName = sowName.trim();
    if (!cleanName) {
      setErrorMessage('Hãy chọn một tên gợi ý hoặc viết tên điều đang nhen nhóm.');
      return;
    }

    const nowMs = Date.now();
    const next = sowSeedInGarden(garden, {
      plotIndex: selectedPlot,
      type: sowType,
      landscapeCategory: sowType === 'flower' ? sowCategory : undefined,
      name: cleanName,
      note: sowNote,
      nowMs,
    });
    setGarden(next);
    emitFx(selectedPlot, 'seed-drop', sowType);
    void playGardenChime('sow');
    setStatusMessage(
      sowType === 'flower'
        ? `Đã gieo "${cleanName}" (${LANDSCAPE_CATEGORY_LABELS[sowCategory]}) vào ô đất ${selectedPlot + 1}.`
        : `Đã ghi nhận "${cleanName}" trên ô đất ${selectedPlot + 1}.`
    );
    setSelectedPlot(null);
  };

  const handleWaterFlower = () => {
    if (selectedPlot === null || !selectedPlant || selectedPlant.type !== 'flower') return;
    const nowMs = Date.now();
    const result = waterFlowerInGarden(garden, {
      plotIndex: selectedPlot,
      stillPresent,
      bringsJoyToOthers: selectedPlant.stage === 'mature' ? bringsJoy : undefined,
      note: careNote,
      nowMs,
    });

    if (!result.watered) return;
    setGarden(result.state);
    const updatedPlant = result.state.plots[selectedPlot];
    const bloomed = updatedPlant?.stage === 'blooming' && selectedPlant.stage !== 'blooming';
    emitFx(selectedPlot, bloomed ? 'bloom' : 'water', 'flower');
    void playGardenChime(bloomed ? 'bloom' : 'water');
    setStatusMessage(
      bloomed
        ? `${getDisplayPlantLabel(selectedPlant)} đang tỏa rạng dịu dàng trong vườn.`
        : `Đã nuôi dưỡng nhẹ nhàng cho ${getDisplayPlantLabel(selectedPlant)}.`
    );
    setCareNote('');
  };

  const handleRecognizeWeed = () => {
    if (selectedPlot === null || !selectedPlant || selectedPlant.type !== 'weed') return;
    const nowMs = Date.now();
    const result = recognizeWeedInGarden(garden, {
      plotIndex: selectedPlot,
      stillPushing: weedPushing,
      note: careNote,
      nowMs,
    });

    if (!result.recognized) return;
    setGarden(result.state);
    emitFx(selectedPlot, result.dissolved ? 'dissolve' : 'recognize', 'weed');
    void playGardenChime(result.dissolved ? 'dissolve' : 'water');

    if (result.dissolved) {
      setStatusMessage(
        `${getDisplayPlantLabel(selectedPlant)} đã được nhận biết trọn vẹn, khô dần và tan vào hư không.`
      );
      window.setTimeout(() => {
        setGarden((curr) => {
          const target = curr.plots[selectedPlot];
          if (target && target.type === 'weed' && target.vitality <= 0) {
            const { state: cleared } = dissolvePlantIntoEmptiness(curr, selectedPlot, Date.now());
            return cleared;
          }
          return curr;
        });
      }, 950);
      setSelectedPlot(null);
    } else {
      setStatusMessage(`Đã nhận biết ${getDisplayPlantLabel(selectedPlant)}.`);
      setCareNote('');
    }
  };

  const handleDissolveFlower = () => {
    if (selectedPlot === null || !selectedPlant) return;
    const { state: next, childSuggestion: suggestion } = dissolvePlantIntoEmptiness(
      garden,
      selectedPlot,
      Date.now()
    );
    emitFx(selectedPlot, 'dissolve', selectedPlant.type);
    void playGardenChime('dissolve');
    setGarden(next);
    setSelectedPlot(null);
    if (suggestion) {
      setChildSuggestion(suggestion);
      setStatusMessage(
        `${getDisplayPlantLabel(selectedPlant)} đã tan vào hư không, để lại hạt mầm mới trên đất.`
      );
    } else {
      setStatusMessage('Ô đất đã trở lại trống trải, sẵn sàng cho mùa mới.');
    }
  };

  const handleSowChildSuggestion = () => {
    if (!childSuggestion) return;
    const nowMs = Date.now();
    const next = sowSeedInGarden(garden, {
      plotIndex: childSuggestion.plotIndex,
      type: 'flower',
      name: childSuggestion.suggestedName,
      note: `Tiếp nối từ ${childSuggestion.parentName}`,
      nowMs,
    });
    setGarden(next);
    emitFx(childSuggestion.plotIndex, 'seed-drop', 'flower');
    void playGardenChime('sow');
    setStatusMessage(`Đã gieo "${childSuggestion.suggestedName}" vào ô đất ${childSuggestion.plotIndex + 1}.`);
    setChildSuggestion(null);
  };

  const handleExportGarden = () => {
    setErrorMessage(null);
    try {
      const json = exportGardenBackupJson(garden);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const dateTag = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `antam-vuon-tam-${dateTag}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage('Đã sao lưu Vườn Tâm ra tệp JSON trên thiết bị.');
    } catch {
      setErrorMessage('Chưa thể xuất tệp sao lưu vườn lúc này.');
    }
  };

  const handleImportGarden = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    try {
      const text = await file.text();
      const restored = parseGardenBackupJson(text, Date.now());
      setGarden(restored);
      saveMindGardenState(restored);
      setStatusMessage('Đã khôi phục Vườn Tâm từ tệp sao lưu.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể đọc tệp khôi phục vườn.');
    } finally {
      e.target.value = '';
    }
  };

  const show3D = webglAvailable && !prefer2DView;
  const isGardenEmpty = garden.plots.every((p) => p === null);
  const activeCategoryMeta =
    DHARMA_LANDSCAPE_CATEGORIES.find((c) => c.id === sowCategory) ??
    DHARMA_LANDSCAPE_CATEGORIES[0];
  const suggestions = sowType === 'flower' ? activeCategoryMeta.suggestions : WEED_SUGGESTIONS;

  const gardenOptionsMenu = (inCanvasOverlay: boolean) => (
    <div
      ref={gardenMenuRef}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className={inCanvasOverlay ? 'absolute top-2.5 right-3 z-20' : 'relative shrink-0'}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={gardenMenuOpen}
        aria-label="Mở menu xuất nhập và tùy chọn Vườn Tâm"
        onClick={() => setGardenMenuOpen((prev) => !prev)}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-hairline text-xs font-medium text-ink transition-colors hover:border-sage/45 ${
          inCanvasOverlay
            ? 'bg-surface/95 px-2.5 py-1.5 shadow-sm'
            : 'min-h-[38px] bg-paper px-2.5 py-1.5 shadow-sm hover:bg-mist/35'
        }`}
      >
        <SlidersHorizontal
          className="h-3.5 w-3.5 text-sage-deep"
          strokeWidth={1.6}
          aria-hidden="true"
        />
        <span>Xuất / Nhập</span>
        {gardenReminder?.enabled && (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-sage-deep"
            title="Đang nhắc nhẹ"
          />
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-faint transition-transform duration-150 ${
            gardenMenuOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={1.7}
          aria-hidden="true"
        />
      </button>

      {gardenMenuOpen && (
        <div
          role="menu"
          aria-label="Tùy chọn hiển thị, nhắc lịch và sao lưu Vườn Tâm"
          className="animate-view-enter absolute right-0 z-30 mt-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-hairline bg-surface p-1.5 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.22)] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.6)]"
        >
          {webglAvailable && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPrefer2DView((v) => !v);
                setGardenMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-mist/55"
            >
              {prefer2DView ? (
                <Box
                  className="h-4 w-4 shrink-0 text-sage-deep"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              ) : (
                <LayoutGrid
                  className="h-4 w-4 shrink-0 text-sage-deep"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              )}
              <span>{prefer2DView ? 'Mở vườn 3D' : 'Xem dạng thẻ'}</span>
            </button>
          )}

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={Boolean(gardenReminder?.enabled)}
            onClick={() => {
              handleToggleGardenReminder();
            }}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-mist/55"
          >
            <span className="flex items-center gap-2.5">
              <Bell
                className={`h-4 w-4 shrink-0 ${
                  gardenReminder?.enabled ? 'text-sage-deep' : 'text-ink-faint'
                }`}
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span>{gardenReminder?.enabled ? 'Đang nhắc nhẹ' : 'Nhắc nhẹ'}</span>
            </span>
            <span className="flex items-center gap-2">
              {gardenReminder?.enabled && (
                <span className="font-mono-tabular text-[11px] text-sage-deep">
                  {gardenReminderTime}
                </span>
              )}
              <span
                aria-hidden="true"
                data-checked={gardenReminder?.enabled ? 'true' : 'false'}
                className="zen-switch zen-switch-sm pointer-events-none"
              >
                <span className="zen-switch-thumb" />
              </span>
            </span>
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-1 mt-1 flex items-center justify-between gap-2 rounded-xl border border-hairline/80 bg-paper/65 px-2.5 py-1.5"
          >
            <label
              htmlFor="garden-reminder-time-input"
              className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft"
            >
              <Clock
                className="h-3.5 w-3.5 shrink-0 text-sage-deep"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span>Giờ nhắc</span>
            </label>
            <input
              id="garden-reminder-time-input"
              type="time"
              value={gardenReminderTime}
              onChange={(e) => handleChangeGardenReminderTime(e.target.value)}
              aria-label="Chọn giờ nhắc nhẹ Vườn Tâm"
              className="min-h-[30px] rounded-lg border border-hairline bg-surface px-2 py-0.5 font-mono-tabular text-xs font-medium text-ink focus:border-sage focus:outline-none"
            />
          </div>

          <div className="my-1.5 border-t border-hairline/70" />

          {!overgrowth.active && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setGardenMenuOpen(false);
                handleSimulateOvergrowth();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-mist/55"
            >
              <Scissors
                className="h-4 w-4 shrink-0 text-sage-deep"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span>Thử vườn sau 7 ngày</span>
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setGardenMenuOpen(false);
              handleExportGarden();
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-mist/55"
          >
            <Download
              className="h-4 w-4 shrink-0 text-sage-deep"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <span>Sao lưu vườn</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setGardenMenuOpen(false);
              backupInputRef.current?.click();
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-mist/55"
          >
            <Upload
              className="h-4 w-4 shrink-0 text-sage-deep"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <span>Khôi phục vườn</span>
          </button>
        </div>
      )}
    </div>
  );

  const gardenLegendTrigger = (inCanvasOverlay: boolean) => (
    <div
      ref={legendMenuRef}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className={inCanvasOverlay ? 'absolute right-3 bottom-2.5 z-30' : 'relative shrink-0'}
    >
      {legendOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="garden-legend-title"
          className="animate-view-enter absolute right-0 bottom-full z-30 mb-2 max-h-[255px] w-[min(340px,calc(100vw-2.5rem))] overflow-y-auto rounded-2xl border border-hairline bg-surface p-3.5 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.26)] zen-scrollbar sm:max-h-[325px] sm:w-[375px] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.62)]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-hairline/80 pb-2">
            <h2
              id="garden-legend-title"
              className="font-serif-zen text-base font-medium text-ink"
            >
              Hướng dẫn Vườn Tâm
            </h2>
            <button
              type="button"
              onClick={() => setLegendOpen(false)}
              aria-label="Đóng hướng dẫn"
              className="-mr-1 rounded-full p-1 text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2.5 text-[11.5px] leading-relaxed text-ink-soft">
            <p className="rounded-xl border border-hairline/80 bg-paper/70 px-2.5 py-1.5 text-ink">
              {show3D
                ? 'Kéo xoay nhẹ · Chạm vào thảm cỏ để gieo trồng'
                : 'Chạm vào từng ô đất để gieo trồng và chăm sóc'}
            </p>

            <div className="space-y-1.5">
              {DHARMA_LANDSCAPE_CATEGORIES.map((cat) => (
                <div key={cat.id} className="flex items-start gap-2">
                  <span className="mt-0.5 shrink-0 text-sage-deep">
                    {renderCategoryIcon(cat.id, 'h-3.5 w-3.5')}
                  </span>
                  <p className="min-w-0">
                    <strong className="font-medium text-ink">{cat.label}:</strong>{' '}
                    <span>{cat.subtitle}</span>
                  </p>
                </div>
              ))}
              <div className="flex items-start gap-2">
                <Leaf
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tea-deep"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <p className="min-w-0">
                  <strong className="font-medium text-ink">Cỏ dại:</strong>{' '}
                  <span>Bất thiện nhen nhóm; chỉ cần gọi tên và nhận biết nhẹ nhàng.</span>
                </p>
              </div>
              <div className="flex items-start gap-2">
                <Scissors
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage-deep"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <p className="min-w-0">
                  <strong className="font-medium text-ink">Sau 7 ngày vắng mặt:</strong>{' '}
                  <span>Cỏ dại và côn trùng sẽ mọc phủ mảnh đất; chạm kéo bên cạnh rồi lướt nhẹ để dọn vườn.</span>
                </p>
              </div>
            </div>

            <p className="border-t border-hairline/75 pt-2 text-[11px] text-ink-faint">
              Vườn chỉ lưu trên thiết bị này, không gửi đi đâu. (1 giờ thực = 1 ngày vườn)
            </p>
          </div>
        </div>
      )}

      <button
        type="button"
        aria-expanded={legendOpen}
        aria-haspopup="dialog"
        aria-label={legendOpen ? 'Ẩn hướng dẫn Vườn Tâm' : 'Xem hướng dẫn Vườn Tâm'}
        onClick={() => setLegendOpen((open) => !open)}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border text-xs font-medium shadow-sm transition-colors ${
          legendOpen
            ? 'border-sage bg-mist/90 text-ink'
            : 'border-hairline bg-surface/95 text-ink hover:border-sage/45'
        } px-2.5 py-1.5`}
      >
        <HelpCircle
          className="h-3.5 w-3.5 text-sage-deep"
          strokeWidth={1.6}
          aria-hidden="true"
        />
        <span>Hướng dẫn</span>
      </button>
    </div>
  );

  return (
    <section aria-labelledby="mind-garden-title" className="space-y-4 sm:space-y-5">
      <input
        ref={backupInputRef}
        type="file"
        accept="application/json,.json"
        onChange={(e) => void handleImportGarden(e)}
        className="sr-only"
        aria-label="Chọn tệp JSON để khôi phục Vườn Tâm"
      />

      {/* Header ngay đầu trang Vườn Tâm */}
      <div className="min-w-0">
        <h1
          id="mind-garden-title"
          className="font-serif-zen inline-flex items-center gap-2.5 text-[2rem] font-medium text-ink sm:text-[2.65rem]"
        >
          <GardenIcon className="h-7 w-7 shrink-0 text-sage-deep sm:h-8 sm:w-8" />
          <span>Vườn Tâm</span>
        </h1>
        <p className="mt-1 font-serif-zen text-[clamp(0.96rem,4.05vw,1.35rem)] leading-snug italic text-ink-soft sm:mt-1.5">
          “Trong tâm lúc này, có điều gì đang nhen nhóm?”
        </p>
      </div>

      {/* Chế độ mặc định: chỉ hiển thị cây + (vào thăm vườn tâm); bấm vào để mở mảnh vườn tâm */}
      {!gardenEntered ? (
        <MindGardenTreeCover
          onEnterGarden={handleEnterGarden}
          theme={resolvedTheme}
          isDark={isDark}
          reducedMotion={prefersReduced}
        />
      ) : (
        <>
          {/* Lời nhắc nhẹ không áp lực */}
          {gentleNotice && (
            <div className="rounded-2xl border border-sage/25 bg-mist/60 px-4 py-2.5 text-xs leading-relaxed text-ink-soft">
              {gentleNotice}
            </div>
          )}

          {/* Gợi ý Hoa con sau khi hoa cũ tan vào hư không */}
          {childSuggestion && (
            <div
              role="region"
              aria-label="Gợi ý gieo hoa con"
              className="flex flex-col gap-3 rounded-2xl border border-sage/35 bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-ink">
                  Hạt mới từ “{childSuggestion.parentName}” đang nằm yên trong đất
                </p>
                <p className="text-xs text-ink-soft">
                  Bạn có muốn gieo tiếp <span className="font-medium text-ink">{childSuggestion.suggestedName}</span> không?
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleSowChildSuggestion}
                  className="zen-btn-primary min-h-[38px] px-4 py-1.5 text-xs"
                >
                  Gieo Hoa con
                </button>
                <button
                  type="button"
                  onClick={() => setChildSuggestion(null)}
                  className="zen-btn-secondary min-h-[38px] px-3 py-1.5 text-xs"
                >
                  Để đất nghỉ
                </button>
              </div>
            </div>
          )}

          {/* Khung vườn 3D + Popup tinh tế bên cạnh (khi chọn 1 ô đất) */}
      <div
        ref={gardenStageRef}
        className={
          selectedPlot !== null
            ? 'sm:grid sm:grid-cols-[minmax(0,1fr)_304px] md:grid-cols-[minmax(0,1fr)_328px] sm:items-start sm:gap-4'
            : undefined
        }
      >
        <div className="relative min-w-0">
          {show3D ? (
            <>
              <GardenCanvas3D
                plots={garden.plots}
                selectedPlotIndex={selectedPlot}
                isDark={isDark}
                reducedMotion={prefersReduced}
                lastFx={lastFx}
                overgrowth={overgrowth}
                trimMode={trimMode}
                sweepTriggerId={sweepTriggerId}
                onToggleTrimMode={handleToggleTrimMode}
                onTrimCells={handleTrimCells}
                onRequestQuickSweep={handleRequestQuickSweep}
                onCompleteOvergrowth={handleCompleteOvergrowth}
                onSelectPlot={(idx) => openPlot(idx, false)}
                onOpenMindDiagram={() => {
                  setMindDiagramExpanded(false);
                  setMindDiagramOpen((open) => !open);
                }}
                onWebGLUnavailable={() => setWebglAvailable(false)}
              />
              {gardenOptionsMenu(true)}
              {legendOpen && (
                <div
                  aria-hidden="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onClick={() => setLegendOpen(false)}
                  className="absolute inset-0 z-20 rounded-[22px]"
                />
              )}
              {gardenLegendTrigger(true)}
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[22px] border border-hairline bg-surface px-4 py-3 text-xs text-ink-soft">
              <button
                type="button"
                onClick={() => {
                  setMindDiagramExpanded(false);
                  setMindDiagramOpen(true);
                }}
                aria-label="Mở sơ đồ Tâm thức"
                className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper px-2.5 py-1.5 text-xs font-medium text-ink shadow-sm transition-colors hover:border-sage/45"
              >
                <Layers className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                <span>Tâm thức</span>
              </button>
              <span className="min-w-0 flex-1">
                {!webglAvailable
                  ? 'Trình duyệt hiện chưa bật WebGL, đang hiển thị Vườn Tâm ở chế độ 2D nhẹ nhàng với đầy đủ tính năng.'
                  : 'Đang hiển thị danh sách 8 ô đất dạng thẻ 2D dễ đọc.'}
              </span>
              {gardenOptionsMenu(false)}
            </div>
          )}

          {/* Thẻ dọn cỏ dại cho chế độ 2D dự phòng khi vắng >= 7 ngày */}
          {!show3D && overgrowth.active && overgrowthProgress && (
            <div
              role="region"
              aria-label="Cắt cỏ dọn vườn tâm"
              className="mt-3 flex flex-col gap-3 rounded-2xl border border-sage/40 bg-surface px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sage/40 bg-mist/70 text-sage-deep ${
                    !prefersReduced ? 'garden-shears-nudge-btn' : ''
                  }`}
                >
                  <GardenShearsIcon className="h-5 w-5" nudging={!prefersReduced} />
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium text-ink">
                    {formatAbsentDaysNotice(overgrowth.absentDays)} · Cỏ dại & côn trùng đã phủ kín vườn
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-36 overflow-hidden rounded-full bg-hairline sm:w-44">
                      <div
                        style={{ width: `${overgrowthProgress.clearedPercent}%` }}
                        className="h-full rounded-full bg-sage transition-[width] duration-200"
                      />
                    </div>
                    <span className="font-mono-tabular text-[11px] text-sage-deep">
                      {overgrowthProgress.clearedPercent}%
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleTrim2DBatch}
                  className="zen-btn-primary min-h-[36px] px-3.5 py-1.5 text-xs"
                >
                  Cắt một khoảng
                </button>
                <button
                  type="button"
                  onClick={handleCompleteOvergrowth}
                  className="zen-btn-secondary min-h-[36px] px-3 py-1.5 text-xs"
                >
                  Dọn sạch vườn
                </button>
              </div>
            </div>
          )}

          {/* Popup sơ đồ Tâm thức tại trung tâm khu đất 3D (tránh nhảy xuống dưới) */}
          {show3D && mindDiagramOpen && !mindDiagramExpanded && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="mind-diagram-title"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={() => {
                setMindDiagramOpen(false);
                setMindDiagramExpanded(false);
              }}
              className="absolute inset-0 z-30 flex items-center justify-center rounded-[22px] bg-black/45 p-2 sm:p-3"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-full w-full max-w-[340px] flex-col overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_18px_44px_-10px_rgba(24,24,20,0.48)] sm:max-w-[390px] md:max-w-[430px]"
              >
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline px-3 py-2 sm:px-4">
                  <div className="min-w-0">
                    <h2
                      id="mind-diagram-title"
                      className="truncate font-serif-zen text-base font-medium text-ink sm:text-lg"
                    >
                      Sơ đồ Tâm thức
                    </h2>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setMindDiagramExpanded(true)}
                      aria-label="Phóng to sơ đồ Tâm thức"
                      title="Phóng to"
                      className="rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
                    >
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMindDiagramOpen(false);
                        setMindDiagramExpanded(false);
                      }}
                      aria-label="Đóng sơ đồ Tâm thức"
                      className="rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 items-center justify-center bg-paper/45 p-2 sm:p-2.5">
                  <img
                    src="/assets/aistudio/image_79617c88.webp"
                    alt="Sơ đồ Tâm thức: ngũ căn (sắc, âm thanh, mùi, vị, xúc chạm), Ý thức (1–5%), Tiềm thức / Mạt-na thức (~50–60%), Vô thức / Bhavaṅga / A-lại-da thức (~35–40%) và Chánh Niệm"
                    className="max-h-[242px] w-auto max-w-full rounded-xl object-contain sm:max-h-[302px] md:max-h-[338px]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Side popup gọn, tinh tế nằm ngay bên cạnh mảnh đất (>= 640px) hoặc nổi gọn phía trên trên màn hình rất nhỏ (< 640px) */}
        {selectedPlot !== null && !selectedPlant && (
          <aside
            role="dialog"
            aria-modal="false"
            aria-labelledby="sow-dialog-title"
            className="fixed inset-x-3 top-[4.5rem] z-50 max-h-[calc(100dvh-13rem)] overflow-y-auto rounded-[20px] border border-hairline bg-surface p-3.5 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.22)] zen-scrollbar sm:sticky sm:top-20 sm:inset-x-auto sm:z-20 sm:max-h-[calc(100dvh-6.5rem)] sm:p-4 dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.55)]"
          >
            <form onSubmit={handleSowSubmit} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                    Ô đất {selectedPlot + 1} · Đất trống
                  </p>
                  <h2 id="sow-dialog-title" className="mt-0.5 font-serif-zen text-xl font-medium text-ink">
                    Gieo hạt mầm mới
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlot(null)}
                  aria-label="Đóng bảng gieo hạt"
                  className="-mr-1 -mt-1 rounded-full p-1.5 text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSowType('flower');
                    setSowName('');
                    setErrorMessage(null);
                  }}
                  className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                    sowType === 'flower'
                      ? 'border-sage bg-mist/75 text-ink'
                      : 'border-hairline bg-paper/60 text-ink-soft hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-1 text-[11px] font-medium">
                    <Flower2 className="h-3.5 w-3.5 shrink-0 text-sage-deep" aria-hidden="true" />
                    Thiện pháp
                  </span>
                  <span className="mt-0.5 block text-[10.5px] text-ink-faint">5 cảnh giới vườn</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSowType('weed');
                    setSowName('');
                    setErrorMessage(null);
                  }}
                  className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                    sowType === 'weed'
                      ? 'border-tea bg-tint-body text-ink'
                      : 'border-hairline bg-paper/60 text-ink-soft hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-1 text-[11px] font-medium">
                    <Leaf className="h-3.5 w-3.5 shrink-0 text-tea-deep" aria-hidden="true" />
                    Bất thiện
                  </span>
                  <span className="mt-0.5 block text-[10.5px] text-ink-faint">Cỏ dại · Nhận biết</span>
                </button>
              </div>

              {sowType === 'flower' && (
                <div className="space-y-1.5">
                  <div
                    role="tablist"
                    aria-label="Chọn cảnh giới vườn cho thiện pháp"
                    className="grid grid-cols-3 gap-1 sm:grid-cols-2"
                  >
                    {DHARMA_LANDSCAPE_CATEGORIES.map((cat) => {
                      const active = sowCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setSowCategory(cat.id);
                            setSowName('');
                            setErrorMessage(null);
                          }}
                          className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-[11px] transition-colors ${
                            active
                              ? 'border-sage bg-mist/80 font-medium text-ink'
                              : 'border-hairline bg-paper/55 text-ink-soft hover:border-sage/45 hover:text-ink'
                          }`}
                        >
                          <span className={active ? 'text-sage-deep' : 'text-ink-faint'}>
                            {renderCategoryIcon(cat.id, 'h-3.5 w-3.5 shrink-0')}
                          </span>
                          <span className="truncate">{cat.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] leading-snug text-ink-soft">
                    {activeCategoryMeta.subtitle}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1">
                  {suggestions.map((item) => {
                    const active = sowName.trim().toLowerCase() === item.toLowerCase();
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          setSowName(item);
                          setErrorMessage(null);
                        }}
                        className={`rounded-lg border px-2 py-1 text-[11px] transition-colors ${
                          active
                            ? 'border-sage bg-mist font-medium text-ink'
                            : 'border-hairline bg-paper/70 text-ink-soft hover:border-sage/45 hover:text-ink'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={sowName}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSowName(nextVal);
                    if (sowType === 'flower' && nextVal.trim()) {
                      setSowCategory(inferDharmaLandscapeCategory(nextVal));
                    }
                    setErrorMessage(null);
                  }}
                  maxLength={50}
                  placeholder={
                    sowType === 'flower'
                      ? `Tên thiện pháp (${activeCategoryMeta.label.toLowerCase()})...`
                      : 'Tên điều hiện diện (vd: nóng vội...)'
                  }
                  className="zen-input min-h-[38px] w-full px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label htmlFor="sow-note-input" className="mb-1 block text-[11px] text-ink-soft">
                  Điều gì khiến nó nhen nhóm? (tùy chọn)
                </label>
                <input
                  id="sow-note-input"
                  type="text"
                  value={sowNote}
                  onChange={(e) => setSowNote(e.target.value)}
                  maxLength={180}
                  placeholder="Vài chữ ngắn cho riêng bạn..."
                  className="zen-input min-h-[38px] w-full px-3 py-1.5 text-xs"
                />
              </div>

              {errorMessage && (
                <p role="alert" className="text-[11px] text-seal-text">
                  {errorMessage}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedPlot(null)}
                  className="zen-btn-secondary min-h-[36px] px-3 py-1 text-xs"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="zen-btn-primary min-h-[36px] px-4 py-1 text-xs"
                >
                  Gieo hạt
                </button>
              </div>
            </form>
          </aside>
        )}

        {selectedPlot !== null && selectedPlant && (
          <aside
            role="dialog"
            aria-modal="false"
            aria-labelledby="care-dialog-title"
            className="fixed inset-x-3 top-[4.5rem] z-50 max-h-[calc(100dvh-13rem)] space-y-3 overflow-y-auto rounded-[20px] border border-hairline bg-surface p-3.5 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.22)] zen-scrollbar sm:sticky sm:top-20 sm:inset-x-auto sm:z-20 sm:max-h-[calc(100dvh-6.5rem)] sm:p-4 dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.55)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                  Ô {selectedPlot + 1} ·{' '}
                  {selectedPlant.type === 'flower'
                    ? LANDSCAPE_CATEGORY_LABELS[getPlantLandscapeCategory(selectedPlant)]
                    : 'Bất thiện'}
                </p>
                <h2 id="care-dialog-title" className="mt-0.5 truncate font-serif-zen text-xl font-medium text-ink">
                  {getDisplayPlantLabel(selectedPlant)}
                </h2>
                <p className="text-[11px] text-ink-soft">
                  {getCategoryStageLabel(selectedPlant)}
                  {selectedPlant.type === 'flower' &&
                  getFlowerWiltState(selectedPlant) !== 'fresh' &&
                  selectedPlant.stage !== 'humus'
                    ? ` · ${getCategoryWiltLabel(selectedPlant)}`
                    : ''}{' '}
                  · {formatGardenDaysElapsed(selectedPlant.plantedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlot(null)}
                aria-label="Đóng bảng chăm sóc"
                className="-mr-1 -mt-1 rounded-full p-1.5 text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Thanh sinh lực mảnh */}
            <div className="space-y-1 rounded-xl border border-hairline bg-paper/60 px-3 py-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-ink-soft">
                  {selectedPlant.type === 'flower' ? 'Sinh lực' : 'Độ bám giữ'}
                </span>
                <span className="font-mono-tabular text-ink">
                  {Math.round(selectedPlant.vitality)}%
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-hairline">
                <div
                  style={{ width: `${Math.max(2, Math.min(100, selectedPlant.vitality))}%` }}
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    selectedPlant.type === 'flower' ? 'bg-sage' : 'bg-tea'
                  }`}
                />
              </div>
              {selectedPlant.note && (
                <p className="pt-0.5 text-[11px] italic text-ink-soft">
                  “{selectedPlant.note}”
                </p>
              )}
            </div>

            {/* Câu tự vấn gọn */}
            <div className="rounded-xl border border-sage/20 bg-mist/45 px-3 py-2">
              <p className="text-[11px] font-medium text-sage-deep">Tự vấn</p>
              <p className="mt-0.5 font-serif-zen text-base leading-snug text-ink">
                {getStageReflectionQuestion(selectedPlant)}
              </p>
            </div>

            {/* Hành động THIỆN PHÁP (Núi, Trăng · Trời, Suối · Thác, Cây to, Hoa) */}
            {selectedPlant.type === 'flower' && selectedPlant.stage === 'seeds-fallen' && (
              <div className="space-y-2">
                <p className="text-[11px] leading-relaxed text-ink-soft">
                  Chu kỳ đã viên mãn và gửi lại hạt mầm mới trên đất.
                </p>
                <button
                  type="button"
                  onClick={handleDissolveFlower}
                  className="zen-btn-primary min-h-[38px] w-full text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Để tan vào hư không</span>
                </button>
              </div>
            )}

            {selectedPlant.type === 'flower' && selectedPlant.stage === 'humus' && (
              <div className="space-y-2">
                <p className="text-[11px] leading-relaxed text-ink-soft">
                  Yếu tố này đã lặng lẽ trở về làm đất mùn nuôi mùa sau.
                </p>
                <button
                  type="button"
                  onClick={handleDissolveFlower}
                  className="zen-btn-secondary min-h-[38px] w-full text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Trả về đất trống</span>
                </button>
              </div>
            )}

            {selectedPlant.type === 'flower' &&
              selectedPlant.stage !== 'seeds-fallen' &&
              selectedPlant.stage !== 'humus' && (
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <p className="text-[11px] text-ink-soft">
                      Hôm nay thiện pháp này còn hiện diện không?
                    </p>
                    <div className="flex gap-1.5">
                      {(['Còn', 'Chưa rõ'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setStillPresent(opt)}
                          className={`flex-1 rounded-lg border py-1.5 text-[11px] transition-colors ${
                            stillPresent === opt
                              ? 'border-sage bg-mist text-ink font-medium'
                              : 'border-hairline bg-paper/60 text-ink-soft'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedPlant.stage === 'mature' && !selectedPlant.joyConfirmed && (
                    <div className="space-y-1 rounded-xl border border-sage/30 bg-paper/70 p-2.5">
                      <p className="text-[11px] font-medium text-ink">
                        Nó có mang lại niềm vui cho người khác không?
                      </p>
                      <div className="flex gap-1.5">
                        {(['Có', 'Chưa'] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setBringsJoy(opt)}
                            className={`flex-1 rounded-lg border py-1 text-[11px] transition-colors ${
                              bringsJoy === opt
                                ? 'border-sage bg-mist text-ink font-medium'
                                : 'border-hairline bg-surface text-ink-soft'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <input
                    type="text"
                    value={careNote}
                    onChange={(e) => setCareNote(e.target.value)}
                    maxLength={180}
                    placeholder="Ghi chú ngắn (tùy chọn)..."
                    className="zen-input min-h-[36px] w-full px-3 py-1.5 text-xs"
                  />

                  {(() => {
                    const waterCheck = canWaterFlower(selectedPlant);
                    return (
                      <div className="space-y-1">
                        <button
                          type="button"
                          disabled={!waterCheck.allowed}
                          onClick={handleWaterFlower}
                          className="zen-btn-primary min-h-[38px] w-full text-xs disabled:cursor-not-allowed disabled:opacity-55"
                        >
                          <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {getPlantLandscapeCategory(selectedPlant) === 'flower'
                              ? 'Tưới cây (+35)'
                              : 'Nuôi dưỡng (+35)'}
                          </span>
                        </button>
                        {!waterCheck.allowed && (
                          <p className="text-center text-[10.5px] text-ink-faint">
                            Nuôi dưỡng lại sau {formatRemainingCooldown(waterCheck.remainingMs)}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

            {/* Hành động CỎ DẠI */}
            {selectedPlant.type === 'weed' && (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <p className="text-[11px] text-ink-soft">
                    Hôm nay nó còn thúc đẩy bạn không?
                  </p>
                  <div className="flex gap-1.5">
                    {(['Vẫn còn', 'Đã lắng dịu'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setWeedPushing(opt)}
                        className={`flex-1 rounded-lg border py-1.5 text-[11px] transition-colors ${
                          weedPushing === opt
                            ? 'border-tea bg-tint-body text-ink font-medium'
                            : 'border-hairline bg-paper/60 text-ink-soft'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={careNote}
                  onChange={(e) => setCareNote(e.target.value)}
                  maxLength={180}
                  placeholder="Gọi tên nhẹ nhàng (tùy chọn)..."
                  className="zen-input min-h-[36px] w-full px-3 py-1.5 text-xs"
                />

                <button
                  type="button"
                  onClick={handleRecognizeWeed}
                  className="zen-btn-primary min-h-[38px] w-full text-xs"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nhận biết (-30)</span>
                </button>
              </div>
            )}

            {/* Nhật ký thu gọn */}
            {selectedPlant.history.length > 0 && (
              <div className="border-t border-hairline pt-2">
                <button
                  type="button"
                  onClick={() => setHistoryExpanded((v) => !v)}
                  className="flex w-full items-center justify-between py-0.5 text-[11px] text-ink-soft hover:text-ink"
                >
                  <span>Nhật ký ({selectedPlant.history.length})</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      historyExpanded ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {historyExpanded && (
                  <ul className="mt-1.5 max-h-28 space-y-1.5 overflow-y-auto pr-1 text-[11px] zen-scrollbar">
                    {[...selectedPlant.history]
                      .reverse()
                      .slice(0, 6)
                      .map((entry) => (
                        <li
                          key={entry.id}
                          className="rounded-lg border border-hairline bg-paper/55 px-2.5 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10.5px] text-ink-faint">
                            <span className="font-medium text-ink-soft">
                              {formatHistoryActionLabel(entry.action)}
                            </span>
                            <span>{formatGardenDaysElapsed(entry.timestamp)}</span>
                          </div>
                          {entry.reflectionAnswer && (
                            <p className="mt-0.5 text-[10.5px] text-ink-soft">
                              {entry.reflectionAnswer}
                            </p>
                          )}
                          {entry.note && (
                            <p className="mt-0.5 text-[11px] text-ink">{entry.note}</p>
                          )}
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Danh sách 8 ô đất dự phòng 2D (chỉ hiển thị khi không dùng khung 3D, vì 3D đã có menu Ô đất 1–8) */}
      {!show3D && (
        <div aria-label="Tám ô đất trong Vườn Tâm" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {Array.from({ length: GARDEN_PLOT_COUNT }, (_, idx) => {
            const plant = garden.plots[idx];
            const isSelected = selectedPlot === idx;
            const wilt = plant ? getFlowerWiltState(plant) : null;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => openPlot(idx, true)}
                aria-label={
                  plant
                    ? `Ô đất ${idx + 1}: ${getDisplayPlantLabel(plant)}, giai đoạn ${getCategoryStageLabel(plant)}, sinh lực ${Math.round(plant.vitality)}%`
                    : `Ô đất ${idx + 1}: trống, nhấn để gieo hạt`
                }
                className={`group flex flex-col justify-between rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 ${
                  isSelected
                    ? 'border-sage bg-mist/70'
                    : 'border-hairline bg-surface hover:border-sage/45'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] text-ink-faint">
                    Ô {idx + 1}
                  </span>
                  {plant ? (
                    plant.type === 'flower' ? (
                      renderCategoryIcon(
                        getPlantLandscapeCategory(plant),
                        'h-3.5 w-3.5 shrink-0 text-sage-deep'
                      )
                    ) : (
                      <Leaf className="h-3.5 w-3.5 shrink-0 text-tea-deep" strokeWidth={1.6} aria-hidden="true" />
                    )
                  ) : (
                    <Sprout className="h-3.5 w-3.5 shrink-0 text-ink-faint/60 transition-colors group-hover:text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                  )}
                </div>

                {plant ? (
                  <div className="mt-2 space-y-1.5">
                    <p className="truncate text-xs font-medium text-ink">
                      {getDisplayPlantLabel(plant)}
                    </p>
                    <p className="text-[11px] text-ink-soft">
                      {getCategoryStageLabel(plant)}
                      {plant.type === 'flower' && wilt && wilt !== 'fresh' && plant.stage !== 'humus'
                        ? ` · ${getCategoryWiltLabel(plant)}`
                        : ''}
                    </p>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-hairline">
                      <div
                        style={{ width: `${Math.max(4, Math.min(100, plant.vitality))}%` }}
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          plant.type === 'flower' ? 'bg-sage' : 'bg-tea'
                        }`}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-3">
                    <p className="text-xs text-ink-soft group-hover:text-ink">Đất trống</p>
                    <p className="mt-0.5 text-[11px] text-ink-faint">Chạm để gieo hạt</p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Gợi ý nhẹ khi cỏ dại mọc phủ sau >= 7 ngày vắng mặt (ở chế độ 3D) */}
      {show3D && overgrowth.active && overgrowthProgress && (
        <p className="text-xs leading-relaxed text-ink-soft">
          {trimMode ? (
            <>
              <span className="font-medium text-ink">Đang cầm kéo</span> — chạm hoặc kéo lướt trên thảm cỏ để cắt gọn · Đã dọn{' '}
              <span className="font-mono-tabular font-medium text-sage-deep">
                {overgrowthProgress.clearedPercent}%
              </span>
              .
            </>
          ) : (
            <>
              <span className="font-medium text-ink">
                {formatAbsentDaysNotice(overgrowth.absentDays)}
              </span>{' '}
              — cỏ dại và côn trùng đã mọc phủ khắp mảnh đất; chạm vào <span className="font-medium text-ink">kéo cắt cỏ</span> bên cạnh để dọn vườn.
            </>
          )}
        </p>
      )}

      {/* Lời mời nhẹ khi khu vườn đang trống mở */}
      {isGardenEmpty && selectedPlot === null && !overgrowth.active && (
        <p className="text-xs leading-relaxed text-ink-soft">
          Mảnh đất đang mở rộng chờ bạn — hãy chạm vào bất kỳ ô đất nào trên thảm cỏ để tự tay gieo{' '}
          <span className="font-medium text-ink">Núi đồi, Trăng · Trời, Suối · Thác, Cây to, Hoa</span>{' '}
          hoặc nhận diện <span className="font-medium text-ink">Cỏ dại</span>.
        </p>
      )}

      {/* Phản hồi trạng thái & nút Hướng dẫn (khi ở chế độ thẻ 2D) */}
      {(statusMessage || (errorMessage && selectedPlot === null) || !show3D) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="min-w-0 flex-1">
            {statusMessage && (
              <p role="status" className="text-xs text-sage-deep">
                {statusMessage}
              </p>
            )}
            {errorMessage && selectedPlot === null && (
              <p role="alert" className="text-xs text-seal-text">
                {errorMessage}
              </p>
            )}
          </div>
          {!show3D && gardenLegendTrigger(false)}
        </div>
      )}
        </>
      )}

      {/* Popup sơ đồ Tâm thức (chế độ phóng to hoặc 2D dự phòng — render qua Portal để luôn căn giữa màn hình) */}
      {gardenEntered &&
        mindDiagramOpen &&
        (!show3D || mindDiagramExpanded) &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mind-diagram-title-full"
            onClick={() => {
              setMindDiagramOpen(false);
              setMindDiagramExpanded(false);
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_20px_50px_-12px_rgba(24,24,20,0.45)] sm:max-h-[calc(100dvh-2.5rem)]"
            >
              <div className="flex items-start justify-between gap-3 border-b border-hairline px-4 py-3 sm:px-5">
                <div>
                  <h2
                    id="mind-diagram-title-full"
                    className="font-serif-zen text-lg font-medium text-ink"
                  >
                    Sơ đồ Tâm thức
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Nhận diện dòng vận hành từ năm giác quan, Ý thức đến Tiềm thức và Vô thức cùng Chánh Niệm.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {show3D && (
                    <button
                      type="button"
                      onClick={() => setMindDiagramExpanded(false)}
                      aria-label="Thu gọn về giữa khu đất"
                      title="Thu gọn về giữa khu đất"
                      className="rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
                    >
                      <Minimize2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMindDiagramOpen(false);
                      setMindDiagramExpanded(false);
                    }}
                    aria-label="Đóng sơ đồ Tâm thức"
                    className="rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="max-h-[78dvh] overflow-y-auto bg-paper/45 p-3 sm:p-4 zen-scrollbar">
                <img
                  src="/assets/aistudio/image_79617c88.webp"
                  alt="Sơ đồ Tâm thức: ngũ căn (sắc, âm thanh, mùi, vị, xúc chạm), Ý thức (1–5%), Tiềm thức / Mạt-na thức (~50–60%), Vô thức / Bhavaṅga / A-lại-da thức (~35–40%) và Chánh Niệm"
                  className="mx-auto max-h-[68dvh] w-auto max-w-full rounded-xl object-contain"
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
};
