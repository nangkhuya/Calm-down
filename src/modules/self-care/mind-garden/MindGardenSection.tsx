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
  Layers,
  LayoutGrid,
  Leaf,
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Upload,
  X,
} from 'lucide-react';
import { usePreferences } from '../../../hooks/usePreferences.tsx';
import { useReminders } from '../../../hooks/useReminders.tsx';
import {
  GARDEN_REMINDER_ID,
  GARDEN_REMINDER_TITLE,
  isValidTimeSlot,
} from '../../reminders/reminderEngine.ts';
import {
  FLOWER_SUGGESTIONS,
  GARDEN_PLOT_COUNT,
  STAGE_LABELS,
  WEED_SUGGESTIONS,
  WILT_LABELS,
  canWaterFlower,
  dissolvePlantIntoEmptiness,
  formatGardenDaysElapsed,
  formatRemainingCooldown,
  getDisplayPlantLabel,
  getFlowerWiltState,
  getGentleGardenReminderNotice,
  getStageReflectionQuestion,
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
import { playGardenChime } from './gardenAudio.ts';
import { GardenCanvas3D, isWebGLSupported } from './GardenCanvas3D.tsx';
import type {
  ChildFlowerSuggestion,
  GardenPlant,
  GardenVisualFxEvent,
  MindGardenState,
  PlantType,
} from './types.ts';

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
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const [garden, setGarden] = useState<MindGardenState>(() => loadMindGardenState());
  const [selectedPlot, setSelectedPlot] = useState<number | null>(null);
  const [webglAvailable, setWebglAvailable] = useState<boolean>(() => isWebGLSupported());
  const [prefer2DView, setPrefer2DView] = useState(false);
  const [lastFx, setLastFx] = useState<GardenVisualFxEvent | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [childSuggestion, setChildSuggestion] = useState<ChildFlowerSuggestion | null>(null);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [mindDiagramOpen, setMindDiagramOpen] = useState(false);
  const [mindDiagramExpanded, setMindDiagramExpanded] = useState(false);
  const [gardenMenuOpen, setGardenMenuOpen] = useState(false);

  // Sow form state
  const [sowType, setSowType] = useState<PlantType>('flower');
  const [sowName, setSowName] = useState('');
  const [sowNote, setSowNote] = useState('');

  // Care form state
  const [stillPresent, setStillPresent] = useState<'Còn' | 'Chưa rõ'>('Còn');
  const [bringsJoy, setBringsJoy] = useState<'Có' | 'Chưa'>('Có');
  const [weedPushing, setWeedPushing] = useState<'Vẫn còn' | 'Đã lắng dịu'>('Vẫn còn');
  const [careNote, setCareNote] = useState('');

  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const gardenStageRef = useRef<HTMLDivElement | null>(null);
  const gardenMenuRef = useRef<HTMLDivElement | null>(null);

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

  const openPlot = useCallback(
    (plotIndex: number, scrollGardenIntoView = false) => {
      setErrorMessage(null);
      setCareNote('');
      setSowNote('');
      setSowName('');
      setSowType('flower');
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
      name: cleanName,
      note: sowNote,
      nowMs,
    });
    setGarden(next);
    emitFx(selectedPlot, 'seed-drop', sowType);
    void playGardenChime('sow');
    setStatusMessage(
      sowType === 'flower'
        ? `Đã gieo hạt "${cleanName}" vào ô đất ${selectedPlot + 1}.`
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
        ? `Đóa hoa "${selectedPlant.name}" đang nở dịu dàng.`
        : `Đã tưới nước nhẹ nhàng cho ${getDisplayPlantLabel(selectedPlant)}.`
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
  const suggestions = sowType === 'flower' ? FLOWER_SUGGESTIONS : WEED_SUGGESTIONS;

  return (
    <section aria-labelledby="mind-garden-title" className="space-y-5">
      {/* Header ngay đầu trang Vườn Tâm */}
      <div className="flex items-start justify-between gap-3 sm:items-end">
        <div className="min-w-0">
          <p className="zen-label flex items-center gap-1.5">
            <Sprout className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
            <span>Đất tâm · Quan sát vô thường</span>
          </p>
          <h1
            id="mind-garden-title"
            className="mt-1.5 font-serif-zen text-4xl font-medium text-ink sm:text-[2.65rem]"
          >
            Vườn Tâm
          </h1>
          <p className="mt-1.5 font-serif-zen text-xl italic text-ink-soft sm:text-[1.35rem]">
            “Trong tâm lúc này, có điều gì đang nhen nhóm?”
          </p>
        </div>

        {/* Nút menu Xuất / Nhập góc phải trên khu vườn */}
        <div ref={gardenMenuRef} className="relative shrink-0">
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportGarden(e)}
            className="sr-only"
            aria-label="Chọn tệp JSON để khôi phục Vườn Tâm"
          />

          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={gardenMenuOpen}
            aria-label="Mở menu xuất nhập và tùy chọn Vườn Tâm"
            onClick={() => setGardenMenuOpen((prev) => !prev)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink shadow-xs transition-colors hover:border-sage/45 hover:bg-mist/35"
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
              className="animate-view-enter absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-hairline bg-surface p-1.5 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.22)] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.6)]"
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
                <span
                  className={`rounded-full px-2 py-0.5 font-mono-tabular text-[10.5px] font-medium ${
                    gardenReminder?.enabled
                      ? 'bg-mist text-sage-deep'
                      : 'bg-paper text-ink-faint'
                  }`}
                >
                  {gardenReminder?.enabled ? `Bật · ${gardenReminderTime}` : 'Tắt'}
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
      </div>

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
            <GardenCanvas3D
              plots={garden.plots}
              selectedPlotIndex={selectedPlot}
              isDark={isDark}
              reducedMotion={prefersReduced}
              lastFx={lastFx}
              onSelectPlot={(idx) => openPlot(idx, false)}
              onOpenMindDiagram={() => {
                setMindDiagramExpanded(false);
                setMindDiagramOpen((open) => !open);
              }}
              onWebGLUnavailable={() => setWebglAvailable(false)}
            />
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
              <span className="flex-1">
                {!webglAvailable
                  ? 'Trình duyệt hiện chưa bật WebGL, đang hiển thị Vườn Tâm ở chế độ 2D nhẹ nhàng với đầy đủ tính năng.'
                  : 'Đang hiển thị danh sách 8 ô đất dạng thẻ 2D dễ đọc.'}
              </span>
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
                    src="/assets/aistudio/image_79617c88.png"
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
            className="fixed inset-x-3 top-20 z-50 max-h-[76dvh] overflow-y-auto rounded-[20px] border border-hairline bg-surface p-4 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.22)] zen-scrollbar sm:sticky sm:top-20 sm:inset-x-auto sm:z-20 sm:max-h-[calc(100dvh-6.5rem)] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.55)]"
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
                  <span className="mt-0.5 block text-[10.5px] text-ink-faint">Nở thành hoa</span>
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
                        className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                          active
                            ? 'border-sage bg-mist text-ink font-medium'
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
                    setSowName(e.target.value);
                    setErrorMessage(null);
                  }}
                  maxLength={50}
                  placeholder={
                    sowType === 'flower'
                      ? 'Tên thiện pháp (vd: lắng nghe...)'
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
            className="fixed inset-x-3 top-20 z-50 max-h-[76dvh] space-y-3 overflow-y-auto rounded-[20px] border border-hairline bg-surface p-4 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.22)] zen-scrollbar sm:sticky sm:top-20 sm:inset-x-auto sm:z-20 sm:max-h-[calc(100dvh-6.5rem)] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.55)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                  Ô {selectedPlot + 1} · {selectedPlant.type === 'flower' ? 'Thiện pháp' : 'Bất thiện'}
                </p>
                <h2 id="care-dialog-title" className="mt-0.5 truncate font-serif-zen text-xl font-medium text-ink">
                  {getDisplayPlantLabel(selectedPlant)}
                </h2>
                <p className="text-[11px] text-ink-soft">
                  {STAGE_LABELS[selectedPlant.stage]} · {formatGardenDaysElapsed(selectedPlant.plantedAt)}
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

            {/* Hành động HOA */}
            {selectedPlant.type === 'flower' && selectedPlant.stage === 'seeds-fallen' && (
              <div className="space-y-2">
                <p className="text-[11px] leading-relaxed text-ink-soft">
                  Hoa đã kết hạt và gửi lại hạt mới trên đất.
                </p>
                <button
                  type="button"
                  onClick={handleDissolveFlower}
                  className="zen-btn-primary min-h-[38px] w-full text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Để hoa tan vào hư không</span>
                </button>
              </div>
            )}

            {selectedPlant.type === 'flower' && selectedPlant.stage === 'humus' && (
              <div className="space-y-2">
                <p className="text-[11px] leading-relaxed text-ink-soft">
                  Cây đã lặng lẽ trở về làm đất mùn nuôi mùa sau.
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
                          <span>Tưới cây (+35)</span>
                        </button>
                        {!waterCheck.allowed && (
                          <p className="text-center text-[10.5px] text-ink-faint">
                            Tưới lại sau {formatRemainingCooldown(waterCheck.remainingMs)}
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
                    ? `Ô đất ${idx + 1}: ${getDisplayPlantLabel(plant)}, giai đoạn ${STAGE_LABELS[plant.stage]}, sinh lực ${Math.round(plant.vitality)}%`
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
                      <Flower2 className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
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
                      {STAGE_LABELS[plant.stage]}
                      {plant.type === 'flower' && wilt && wilt !== 'fresh' && plant.stage !== 'humus'
                        ? ` · ${WILT_LABELS[wilt]}`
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

      {/* Dòng ghi chú nhỏ & phản hồi trạng thái */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-faint">
          Vườn chỉ lưu trên thiết bị này, không gửi đi đâu. (1 giờ thực = 1 ngày vườn)
        </p>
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

      {/* Popup sơ đồ Tâm thức (chế độ phóng to hoặc 2D dự phòng — render qua Portal để luôn căn giữa màn hình) */}
      {mindDiagramOpen &&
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_20px_50px_-12px_rgba(24,24,20,0.45)]"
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
                  src="/assets/aistudio/image_79617c88.png"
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
