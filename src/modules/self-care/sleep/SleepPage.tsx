import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  ListChecks,
  MoonStar,
  Pause,
  Play,
  Plus,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CompanionIcon, MeditationIcon } from '../../../components/artwork/index.ts';
import { NarrationControls } from '../../../components/audio/NarrationControls.tsx';
import { SafetyNotice, TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import { useMindfulnessBellDeferral } from '../../../hooks/useMindfulnessBell.tsx';
import { useNarrationSettings } from '../../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../../hooks/usePreferences.tsx';
import {
  consumeContinuitySection,
  useSaveContinuitySnapshot,
  useSystemRefreshPause,
  writeContinuitySection,
} from '../../../services/app/activityContinuityService.ts';
import { narrationService } from '../../../services/audio/narrationService.ts';
import {
  DEFAULT_SLEEP_ROUTINE,
  deleteSleepLog,
  getSleepRoutineConfig,
  listEmotionCheckIns,
  listSleepLogs,
  saveSleepLog,
  saveSleepRoutineConfig,
} from '../../../services/storage/therapyStorage.ts';
import type {
  EmotionCheckInEntry,
  SleepLogEntry,
  SleepRoutineConfig,
} from '../../../types/selfCare.ts';
import { SLEEP_QUALITY_LABELS } from '../careToolsData.ts';
import { SleepAudioEngine, type SleepSoundType } from './sleepAudioEngine.ts';
import {
  SLEEP_FACTOR_OPTIONS,
  SLEEP_MEDITATION_AUDIO_SRC,
  SLEEP_MEDITATION_SCRIPT,
  WIND_DOWN_STEP_OPTIONS,
} from './sleepData.ts';
import {
  buildMergedSleepSeries,
  calculateSleepDurationHours,
  summarizeMergedSleepSeries,
  toLocalDateKey,
} from './sleepUtils.ts';

type ActiveTab = 'diary' | 'routine' | 'meditation';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SleepPage: React.FC = () => {
  const { preferences } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab: ActiveTab =
    tabParam === 'routine' ? 'routine' : tabParam === 'meditation' ? 'meditation' : 'diary';

  const restoredSleepRef = useRef(consumeContinuitySection('sleep'));
  const restoredSleep = restoredSleepRef.current;

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    () => restoredSleep?.activeTab ?? initialTab
  );
  const [loading, setLoading] = useState(true);
  const [sleepLogs, setSleepLogs] = useState<SleepLogEntry[]>([]);
  const [checkIns, setCheckIns] = useState<EmotionCheckInEntry[]>([]);
  const [routineConfig, setRoutineConfig] = useState<SleepRoutineConfig>({
    ...DEFAULT_SLEEP_ROUTINE,
    stepDurationsSeconds: { ...DEFAULT_SLEEP_ROUTINE.stepDurationsSeconds },
  });

  // Diary form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dateKey, setDateKey] = useState(() => toLocalDateKey(Date.now()));
  const [bedtime, setBedtime] = useState('23:00');
  const [wakeTime, setWakeTime] = useState('06:30');
  const [durationHours, setDurationHours] = useState<number>(() =>
    calculateSleepDurationHours('23:00', '06:30')
  );
  const [durationManualOverride, setDurationManualOverride] = useState(false);
  const [quality, setQuality] = useState<number>(3);
  const [factors, setFactors] = useState<string[]>([]);
  const [customFactor, setCustomFactor] = useState('');
  const [note, setNote] = useState('');
  const [savingLog, setSavingLog] = useState(false);
  const [diaryMessage, setDiaryMessage] = useState<string | null>(null);
  const [rangeDays, setRangeDays] = useState<14 | 30>(14);

  // Wind-down routine runner state
  const [routineRunning, setRoutineRunning] = useState(
    () => restoredSleep?.routineRunning ?? false
  );
  const [routineStepIndex, setRoutineStepIndex] = useState(
    () => restoredSleep?.routineStepIndex ?? 0
  );
  const [routineCompletedIds, setRoutineCompletedIds] = useState<string[]>(
    () => restoredSleep?.routineCompletedIds ?? []
  );
  const [routineSecondsLeft, setRoutineSecondsLeft] = useState(
    () => restoredSleep?.routineSecondsLeft ?? 0
  );
  const [routinePaused, setRoutinePaused] = useState(false);
  const [routineMessage, setRoutineMessage] = useState<string | null>(null);
  const routineSecondsRef = useRef(restoredSleep?.routineSecondsLeft ?? 0);

  // Sleep meditation state (text scroll + conditional Vietnamese speech + Web Audio)
  const [soundType, setSoundType] = useState<SleepSoundType>(
    () => restoredSleep?.soundType ?? 'brown'
  );
  const [soundPlaying, setSoundPlaying] = useState(false);
  const [soundPausedBySystem, setSoundPausedBySystem] = useState(false);
  const [soundVolume, setSoundVolume] = useState(0.24);
  const [fadeMinutes, setFadeMinutes] = useState<10 | 20 | 30 | 45>(20);
  const [audioSecondsLeft, setAudioSecondsLeft] = useState(
    () => restoredSleep?.audioSecondsLeft ?? 0
  );
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioEngineRef = useRef<SleepAudioEngine | null>(null);
  const audioSecondsRef = useRef(restoredSleep?.audioSecondsLeft ?? 0);

  const [textScrolling, setTextScrolling] = useState(false);
  const [activeScriptIndex, setActiveScriptIndex] = useState(
    () => restoredSleep?.activeScriptIndex ?? 0
  );
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const {
    settings: narrationSettings,
  } = useNarrationSettings();
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const [speechPlaying, setSpeechPlaying] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const pausedSleepBySystemRef = useRef<{
    routine: boolean;
    sound: boolean;
    scroll: boolean;
    speech: boolean;
  }>({ routine: false, sound: false, scroll: false, speech: false });

  useMindfulnessBellDeferral(
    'sleep-session',
    routineRunning || soundPlaying || speechPlaying || textScrolling || activeTab === 'meditation'
  );

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [logs, cis, routine] = await Promise.all([
        listSleepLogs(),
        listEmotionCheckIns(),
        getSleepRoutineConfig(),
      ]);
      setSleepLogs(logs);
      setCheckIns(cis);
      setRoutineConfig(routine);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'routine' || t === 'meditation' || t === 'diary') {
      setActiveTab(t);
    }
  }, [searchParams]);

  // Cleanup audio and speech on unmount
  useEffect(() => {
    return () => {
      audioEngineRef.current?.stopImmediate();
      narrationService.stop();
    };
  }, []);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'diary' ? {} : { tab });
  };

  // Auto-calculate sleep duration when bedtime/wakeTime change unless manually edited
  useEffect(() => {
    if (!durationManualOverride) {
      setDurationHours(calculateSleepDurationHours(bedtime, wakeTime));
    }
  }, [bedtime, wakeTime, durationManualOverride]);

  const handleSaveSleepLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingLog) return;
    setSavingLog(true);
    setDiaryMessage(null);
    try {
      const saved = await saveSleepLog({
        id: editingId ?? undefined,
        dateKey,
        bedtime,
        wakeTime,
        durationHours,
        quality,
        factors,
        note,
      });
      setSleepLogs((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id);
        return [saved, ...filtered].sort(
          (a, b) => b.dateKey.localeCompare(a.dateKey) || b.timestamp - a.timestamp
        );
      });
      setEditingId(null);
      setNote('');
      setFactors([]);
      setDurationManualOverride(false);
      setDiaryMessage('Đã lưu nhật ký giấc ngủ trên thiết bị.');
    } finally {
      setSavingLog(false);
    }
  };

  const handleEditSleepLog = (entry: SleepLogEntry) => {
    setEditingId(entry.id);
    setDateKey(entry.dateKey);
    setBedtime(entry.bedtime);
    setWakeTime(entry.wakeTime);
    setDurationManualOverride(true);
    setDurationHours(entry.durationHours);
    setQuality(entry.quality);
    setFactors(entry.factors);
    setNote(entry.note ?? '');
    setDiaryMessage(null);
  };

  const handleDeleteSleepLog = async (id: string) => {
    await deleteSleepLog(id);
    setSleepLogs((prev) => prev.filter((x) => x.id !== id));
    if (editingId === id) {
      setEditingId(null);
    }
  };

  const mergedSeries = useMemo(
    () => buildMergedSleepSeries(sleepLogs, checkIns, rangeDays),
    [sleepLogs, checkIns, rangeDays]
  );

  const sleepSummary = useMemo(() => summarizeMergedSleepSeries(mergedSeries), [mergedSeries]);

  // --- Routine Runner Logic ---
  const selectedSteps = useMemo(
    () =>
      routineConfig.selectedStepIds
        .map((id) => WIND_DOWN_STEP_OPTIONS.find((s) => s.id === id))
        .filter((s): s is (typeof WIND_DOWN_STEP_OPTIONS)[number] => Boolean(s)),
    [routineConfig.selectedStepIds]
  );

  const toggleRoutineStepSelection = (stepId: string) => {
    setRoutineConfig((prev) => {
      const exists = prev.selectedStepIds.includes(stepId);
      if (exists) {
        if (prev.selectedStepIds.length <= 3) {
          setRoutineMessage('Nên giữ tối thiểu 3 bước để quy trình trước ngủ đủ nhịp chậm rãi.');
          return prev;
        }
        setRoutineMessage(null);
        return {
          ...prev,
          selectedStepIds: prev.selectedStepIds.filter((x) => x !== stepId),
        };
      }
      if (prev.selectedStepIds.length >= 5) {
        setRoutineMessage('Bạn có thể chọn tối đa 5 bước cho mỗi buổi tối để giữ mọi thứ nhẹ nhàng.');
        return prev;
      }
      setRoutineMessage(null);
      return {
        ...prev,
        selectedStepIds: [...prev.selectedStepIds, stepId],
      };
    });
  };

  const handleSaveRoutineConfig = async () => {
    const saved = await saveSleepRoutineConfig({
      selectedStepIds: routineConfig.selectedStepIds,
      stepDurationsSeconds: routineConfig.stepDurationsSeconds,
    });
    setRoutineConfig(saved);
    setRoutineMessage('Đã lưu quy trình thư giãn trước ngủ của bạn.');
  };

  const startRoutine = () => {
    if (selectedSteps.length === 0) return;
    const first = selectedSteps[0];
    const secs = routineConfig.stepDurationsSeconds[first.id] ?? first.defaultSeconds;
    routineSecondsRef.current = secs;
    setRoutineStepIndex(0);
    setRoutineCompletedIds([]);
    setRoutineSecondsLeft(secs);
    setRoutinePaused(false);
    setRoutineRunning(true);
    setRoutineMessage(null);
  };

  const advanceRoutineStep = useCallback(
    (markCompleted: boolean) => {
      const current = selectedSteps[routineStepIndex];
      if (markCompleted && current) {
        setRoutineCompletedIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
      }
      const nextIdx = routineStepIndex + 1;
      if (nextIdx >= selectedSteps.length) {
        setRoutineRunning(false);
        setRoutinePaused(false);
        setRoutineMessage('Bạn đã hoàn thành quy trình thư giãn trước ngủ. Chúc bạn một đêm yên.');
        return;
      }
      const nextStep = selectedSteps[nextIdx];
      const nextSecs = routineConfig.stepDurationsSeconds[nextStep.id] ?? nextStep.defaultSeconds;
      routineSecondsRef.current = nextSecs;
      setRoutineStepIndex(nextIdx);
      setRoutineSecondsLeft(nextSecs);
    },
    [routineConfig.stepDurationsSeconds, routineStepIndex, selectedSteps]
  );

  useEffect(() => {
    if (!routineRunning || routinePaused) return;
    const id = window.setInterval(() => {
      if (routineSecondsRef.current <= 1) {
        routineSecondsRef.current = 0;
        setRoutineSecondsLeft(0);
        return;
      }
      routineSecondsRef.current -= 1;
      setRoutineSecondsLeft(routineSecondsRef.current);
    }, 1000);
    return () => window.clearInterval(id);
  }, [routineRunning, routinePaused]);

  // --- Meditation Audio & Text Scroll & Speech Logic ---
  const stopAudio = useCallback(() => {
    audioEngineRef.current?.stopImmediate();
    setSoundPlaying(false);
    setAudioSecondsLeft(0);
    audioSecondsRef.current = 0;
  }, []);

  const startAudio = () => {
    setAudioError(null);
    try {
      if (!audioEngineRef.current) {
        audioEngineRef.current = new SleepAudioEngine();
      }
      const totalSeconds = fadeMinutes * 60;
      audioEngineRef.current.start(soundType, soundVolume);
      audioEngineRef.current.scheduleFadeOut(totalSeconds, () => {
        setSoundPlaying(false);
        setAudioSecondsLeft(0);
        audioSecondsRef.current = 0;
      });
      audioSecondsRef.current = totalSeconds;
      setAudioSecondsLeft(totalSeconds);
      setSoundPlaying(true);
    } catch (err: unknown) {
      setAudioError(err instanceof Error ? err.message : 'Chưa thể phát âm thanh trên trình duyệt này.');
    }
  };

  useEffect(() => {
    if (soundPlaying) {
      audioEngineRef.current?.setVolume(soundVolume);
    }
  }, [soundPlaying, soundVolume]);

  useEffect(() => {
    if (!soundPlaying || soundPausedBySystem) return;
    const id = window.setInterval(() => {
      if (audioSecondsRef.current <= 1) {
        audioSecondsRef.current = 0;
        setAudioSecondsLeft(0);
        return;
      }
      audioSecondsRef.current -= 1;
      setAudioSecondsLeft(audioSecondsRef.current);
    }, 1000);
    return () => window.clearInterval(id);
  }, [soundPlaying, soundPausedBySystem]);

  useSystemRefreshPause({
    isActive: () =>
      (routineRunning && !routinePaused) || soundPlaying || textScrolling || speechPlaying,
    onPause: () => {
      pausedSleepBySystemRef.current = {
        routine: routineRunning && !routinePaused,
        sound: soundPlaying,
        scroll: textScrolling,
        speech: speechPlaying && narrationService.pauseActive(),
      };
      if (pausedSleepBySystemRef.current.routine) {
        setRoutinePaused(true);
      }
      if (pausedSleepBySystemRef.current.sound) {
        setSoundPausedBySystem(true);
        audioEngineRef.current?.pause();
      }
      if (pausedSleepBySystemRef.current.scroll) {
        setTextScrolling(false);
      }
      if (pausedSleepBySystemRef.current.speech) {
        setSpeechPlaying(false);
      }
    },
    onResume: () => {
      const snapshot = pausedSleepBySystemRef.current;
      pausedSleepBySystemRef.current = {
        routine: false,
        sound: false,
        scroll: false,
        speech: false,
      };
      if (snapshot.routine) {
        setRoutinePaused(false);
      }
      if (snapshot.sound) {
        setSoundPausedBySystem(false);
        void audioEngineRef.current?.resume(audioSecondsRef.current, () => {
          setSoundPlaying(false);
          setAudioSecondsLeft(0);
          audioSecondsRef.current = 0;
        });
      }
      if (snapshot.scroll) {
        setTextScrolling(true);
      }
      if (snapshot.speech) {
        void narrationService.resumePaused().then((resumed) => {
          if (resumed) setSpeechPlaying(true);
        });
      }
    },
  });

  useSaveContinuitySnapshot(() => {
    writeContinuitySection('sleep', {
      activeTab,
      routineRunning,
      routineStepIndex,
      routineCompletedIds,
      routineSecondsLeft,
      soundType,
      soundWasPlaying: soundPlaying,
      audioSecondsLeft,
      textScrolling,
      activeScriptIndex,
    });
  });

  // Slow auto-scroll when textScrolling is active and reduced-motion is OFF
  useEffect(() => {
    if (!textScrolling || prefersReduced) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    const id = window.setInterval(() => {
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
        setTextScrolling(false);
        return;
      }
      el.scrollTop += 1;
    }, 75);
    return () => window.clearInterval(id);
  }, [textScrolling, prefersReduced]);

  const stopSpeech = useCallback(() => {
    narrationService.stop();
    setSpeechPlaying(false);
  }, []);

  useEffect(() => {
    if (narrationSettings.muted) {
      stopSpeech();
      setSpeechEnabled(false);
      stopAudio();
    }
  }, [narrationSettings.muted, stopSpeech, stopAudio]);

  useEffect(() => {
    if (speechPlaying) {
      narrationService.setActivePlaybackRate(narrationSettings.rate);
    }
  }, [speechPlaying, narrationSettings.rate]);

  const startMeditationAudio = () => {
    if (narrationSettings.muted) {
      return;
    }
    setSpeechError(null);
    setSpeechPlaying(true);
    void narrationService.playAudioClip(SLEEP_MEDITATION_AUDIO_SRC, {
      rate: narrationSettings.rate,
      onStart: () => setSpeechPlaying(true),
      onEnd: () => {
        setSpeechPlaying(false);
        setSpeechEnabled(false);
      },
      onError: (msg) => {
        setSpeechPlaying(false);
        setSpeechEnabled(false);
        setSpeechError(msg);
      },
    });
  };

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/companion"
          className="zen-btn-link px-2 py-1 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <CompanionIcon className="h-3.5 w-3.5 shrink-0 text-sage-deep" />
          <span>Đồng hành</span>
        </Link>

        <div
          role="tablist"
          aria-label="Chọn chức năng Giấc ngủ"
          className="zen-btn-glass inline-flex flex-wrap gap-1 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'diary'}
            onClick={() => switchTab('diary')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-all ${
              activeTab === 'diary'
                ? 'zen-btn-glass-active'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MoonStar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nhật ký giấc ngủ</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'routine'}
            onClick={() => switchTab('routine')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-all ${
              activeTab === 'routine'
                ? 'zen-btn-glass-active'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quy trình trước ngủ</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'meditation'}
            onClick={() => switchTab('meditation')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-all ${
              activeTab === 'meditation'
                ? 'zen-btn-glass-active'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MeditationIcon className="h-4 w-4 shrink-0" />
            <span>Thiền ngủ</span>
          </button>
        </div>
      </div>

      <header>
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          Giấc ngủ & Thư giãn trước ngủ
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          Quan sát nhịp ngủ nhẹ nhàng cùng dữ liệu từ Check-in 30 giây, chuẩn bị một quy trình trước ngủ êm ái và lắng nghe âm nền tạo cục bộ.
        </p>
      </header>

      {loading ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
          Đang đọc dữ liệu giấc ngủ trên thiết bị...
        </div>
      ) : activeTab === 'diary' ? (
        <div className="space-y-6">
          {/* Diary Form */}
          <form
            onSubmit={(e) => void handleSaveSleepLog(e)}
            className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                {editingId ? 'Chỉnh sửa nhật ký giấc ngủ' : 'Ghi nhận giấc ngủ đêm qua'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setNote('');
                    setFactors([]);
                    setDurationManualOverride(false);
                  }}
                  className="zen-btn-glass min-h-[40px] px-3.5 text-xs text-[var(--text-secondary)]"
                >
                  Hủy chỉnh sửa
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="sleep-date-key"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Ngày thức dậy
                </label>
                <input
                  id="sleep-date-key"
                  type="date"
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="sleep-bedtime"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Giờ lên giường
                </label>
                <input
                  id="sleep-bedtime"
                  type="time"
                  value={bedtime}
                  onChange={(e) => {
                    setDurationManualOverride(false);
                    setBedtime(e.target.value);
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono-tabular text-sm text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="sleep-waketime"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Giờ thức dậy
                </label>
                <input
                  id="sleep-waketime"
                  type="time"
                  value={wakeTime}
                  onChange={(e) => {
                    setDurationManualOverride(false);
                    setWakeTime(e.target.value);
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono-tabular text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="sleep-duration-slider"
                    className="text-xs font-medium text-[var(--text-primary)]"
                  >
                    Thời gian ngủ ước tính
                  </label>
                  <span className="font-mono-tabular text-lg font-semibold text-[var(--accent-primary)]">
                    {durationHours} giờ
                  </span>
                </div>
                <input
                  id="sleep-duration-slider"
                  type="range"
                  min={0}
                  max={14}
                  step={0.5}
                  value={durationHours}
                  onChange={(e) => {
                    setDurationManualOverride(true);
                    setDurationHours(Number(e.target.value));
                  }}
                  className="mt-3 h-10 w-full cursor-pointer accent-[var(--accent-primary)]"
                />
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Chất lượng giấc ngủ (1–5)
                  </span>
                  <span className="text-xs font-medium text-[var(--accent-primary)]">
                    {quality}/5 · {SLEEP_QUALITY_LABELS[quality]}
                  </span>
                </div>
                <div className="mt-3 flex gap-2">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <button
                      key={score}
                      type="button"
                      aria-pressed={quality === score}
                      onClick={() => setQuality(score)}
                      className={`min-h-[44px] flex-1 font-mono-tabular text-sm font-medium ${
                        quality === score
                          ? 'zen-btn-glass-active'
                          : 'zen-btn-glass text-[var(--text-secondary)]'
                      }`}
                    >
                      {score}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-medium text-[var(--text-primary)]">
                Yếu tố có thể liên quan (tùy chọn)
              </div>
              <div className="flex flex-wrap gap-2">
                {SLEEP_FACTOR_OPTIONS.map((opt) => {
                  const selected = factors.includes(opt.label);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setFactors((prev) =>
                          prev.includes(opt.label)
                            ? prev.filter((x) => x !== opt.label)
                            : [...prev, opt.label]
                        )
                      }
                      className={`min-h-[40px] px-3.5 py-1.5 text-xs ${
                        selected
                          ? 'zen-btn-glass-active font-medium'
                          : 'zen-btn-glass text-[var(--text-secondary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={customFactor}
                  onChange={(e) => setCustomFactor(e.target.value)}
                  placeholder="Thêm yếu tố riêng (vd: Đọc sách, Ngủ trưa muộn...)"
                  className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  disabled={!customFactor.trim()}
                  onClick={() => {
                    const clean = customFactor.trim();
                    if (!clean) return;
                    setFactors((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                    setCustomFactor('');
                  }}
                  className="zen-btn-secondary px-4 text-xs disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thêm</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="sleep-note"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Ghi chú ngắn (tùy chọn)
              </label>
              <textarea
                id="sleep-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Sáng nay cơ thể thấy thế nào..."
                className="mt-1.5 w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            <SafetyNotice text={note} />

            {diaryMessage && (
              <p role="status" className="text-xs text-[var(--accent-primary)]">
                {diaryMessage}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingLog}
                className="zen-btn-primary px-6 py-2.5 text-sm disabled:opacity-60"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{savingLog ? 'Đang lưu...' : editingId ? 'Cập nhật' : 'Lưu nhật ký'}</span>
              </button>
            </div>
          </form>

          {/* 14d / 30d Descriptive Chart & Linked Check-in Sleep Data */}
          <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                  Nhịp giấc ngủ {rangeDays} ngày qua
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Tự động kết hợp dữ liệu từ Nhật ký giấc ngủ và phần Giấc ngủ trong Check-in 30 giây.
                </p>
              </div>
              <div className="zen-btn-glass inline-flex gap-1 p-1">
                {([14, 30] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={rangeDays === days}
                    onClick={() => setRangeDays(days)}
                    className={`min-h-[38px] rounded-full px-3.5 text-xs font-medium transition-all ${
                      rangeDays === days
                        ? 'zen-btn-glass-active'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {days} ngày
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Số ngày có dữ liệu</div>
                <div className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
                  {sleepSummary.loggedDays} ngày
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  Nhật ký: {sleepSummary.fromDiaryCount} · Check-in: {sleepSummary.fromCheckInCount}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Thời lượng trung bình</div>
                <div className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--accent-primary)]">
                  {sleepSummary.avgDurationHours !== null
                    ? `${sleepSummary.avgDurationHours} giờ`
                    : '—'}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Chất lượng trung bình</div>
                <div className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--accent-primary)]">
                  {sleepSummary.avgQuality !== null ? `${sleepSummary.avgQuality} / 5` : '—'}
                </div>
              </div>
            </div>

            {sleepSummary.loggedDays === 0 ? (
              <p className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-secondary)]">
                Chưa có dữ liệu giấc ngủ trong {rangeDays} ngày qua. Bạn có thể ghi ở trên hoặc qua mục Check-in 30 giây.
              </p>
            ) : (
              <div className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <span>Cột hiển thị số giờ ngủ từng ngày</span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent-primary)]" />
                      Nhật ký giấc ngủ
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent-primary)]/45" />
                      Từ Check-in 30s
                    </span>
                  </div>
                </div>
                <div className="flex h-36 items-end gap-1 overflow-x-auto pt-4">
                  {mergedSeries.map((pt) => {
                    const heightPct =
                      pt.durationHours !== null
                        ? Math.max(8, Math.min(100, Math.round((pt.durationHours / 12) * 100)))
                        : 4;
                    return (
                      <div
                        key={pt.dateKey}
                        title={
                          pt.durationHours !== null
                            ? `${pt.label}: ${pt.durationHours}h · Chất lượng ${pt.quality}/5 (${
                                pt.source === 'sleep_diary' ? 'Nhật ký' : 'Check-in'
                              })`
                            : `${pt.label}: Chưa ghi`
                        }
                        className="flex min-w-[16px] flex-1 flex-col items-center justify-end gap-1"
                      >
                        <div className="flex h-24 w-full items-end">
                          <div
                            className={`w-full rounded-t-md ${
                              pt.source === 'sleep_diary'
                                ? 'bg-[var(--accent-primary)]'
                                : pt.source === 'checkin'
                                  ? 'bg-[var(--accent-primary)]/45'
                                  : 'bg-[var(--border-hairline)]/40'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[9px] text-[var(--text-muted)]">
                          {rangeDays === 14 ? pt.label.slice(0, 2) : pt.dateKey.endsWith('01') || pt.dateKey.endsWith('15') ? pt.label : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {sleepSummary.topFactors.length > 0 && (
              <div className="text-xs text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">
                  Các yếu tố được ghi nhận gần đây:{' '}
                </span>
                {sleepSummary.topFactors.map((f) => `${f.label} (${f.count} lần)`).join(' · ')}
              </div>
            )}
          </section>

          {/* Saved Sleep Diary Entries */}
          {sleepLogs.length > 0 && (
            <section className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Lịch sử Nhật ký giấc ngủ ({sleepLogs.length})
              </h2>
              <div className="space-y-2.5">
                {sleepLogs.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                          {item.dateKey}
                        </span>
                        <span className="font-mono-tabular text-[var(--accent-primary)]">
                          {item.bedtime} → {item.wakeTime} ({item.durationHours}h)
                        </span>
                        <span className="rounded-lg bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                          {item.quality}/5 · {SLEEP_QUALITY_LABELS[item.quality]}
                        </span>
                      </div>
                      {item.factors.length > 0 && (
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Yếu tố: {item.factors.join(', ')}
                        </div>
                      )}
                      {item.note && (
                        <p className="text-xs text-[var(--text-secondary)]">{item.note}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditSleepLog(item)}
                        className="zen-btn-glass min-h-[40px] px-3.5 text-xs font-medium"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSleepLog(item.id)}
                        aria-label={`Xóa nhật ký ngày ${item.dateKey}`}
                        className="zen-btn-glass h-10 w-10 min-h-[40px] min-w-[40px] text-[var(--text-muted)] hover:bg-[var(--seal-tint)] hover:text-seal-text"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : activeTab === 'routine' ? (
        <div className="space-y-6">
          {routineRunning && selectedSteps[routineStepIndex] ? (
            <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs text-[var(--accent-primary)]">
                  Bước {routineStepIndex + 1} / {selectedSteps.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRoutineRunning(false);
                    setRoutinePaused(false);
                  }}
                  className="zen-btn-glass min-h-[44px] px-4 text-xs font-medium text-[var(--text-secondary)]"
                >
                  Dừng quy trình
                </button>
              </div>

              <div className="space-y-3">
                <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
                  {selectedSteps[routineStepIndex].title}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {selectedSteps[routineStepIndex].description}
                </p>
                {selectedSteps[routineStepIndex].linkTo && (
                  <Link
                    to={selectedSteps[routineStepIndex].linkTo!}
                    className="zen-btn-glass min-h-[40px] px-3.5 text-xs font-medium text-[var(--accent-primary)]"
                  >
                    {selectedSteps[routineStepIndex].linkLabel}
                  </Link>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center">
                <div className="font-mono-tabular text-4xl font-semibold text-[var(--accent-primary)]">
                  {formatClock(routineSecondsLeft)}
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRoutinePaused((p) => !p)}
                    className="zen-btn-secondary px-4 text-xs"
                  >
                    {routinePaused ? (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tiếp tục đếm</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tạm dừng</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => advanceRoutineStep(false)}
                    className="zen-btn-glass min-h-[44px] px-4 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Bỏ qua bước này
                  </button>
                  <button
                    type="button"
                    onClick={() => advanceRoutineStep(true)}
                    className="zen-btn-primary px-5 text-xs"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {routineStepIndex + 1 >= selectedSteps.length
                        ? 'Hoàn tất quy trình'
                        : 'Xong · Sang bước tiếp'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {selectedSteps.map((step, idx) => {
                  const done = routineCompletedIds.includes(step.id);
                  const active = idx === routineStepIndex;
                  return (
                    <span
                      key={step.id}
                      className={`rounded-xl px-3 py-1.5 text-xs ${
                        done
                          ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                          : active
                            ? 'border border-[var(--accent-primary)] text-[var(--text-primary)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      {done ? '✓ ' : ''}
                      {step.title}
                    </span>
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                    Chọn 3–5 bước thư giãn trước khi ngủ
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Bạn có thể chọn những bước phù hợp nhất và đặt thời lượng cho từng bước.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startRoutine}
                  className="zen-btn-primary px-5 text-xs"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bắt đầu checklist ({selectedSteps.length} bước)</span>
                </button>
              </div>

              {routineMessage && (
                <div
                  role="status"
                  className="rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] px-4 py-3 text-xs text-[var(--text-primary)]"
                >
                  {routineMessage}
                </div>
              )}

              <div className="space-y-3">
                {WIND_DOWN_STEP_OPTIONS.map((step) => {
                  const selected = routineConfig.selectedStepIds.includes(step.id);
                  const durationMin = Math.max(
                    1,
                    Math.round(
                      (routineConfig.stepDurationsSeconds[step.id] ?? step.defaultSeconds) / 60
                    )
                  );
                  return (
                    <div
                      key={step.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition-colors ${
                        selected
                          ? 'border-[var(--accent-primary)]/60 bg-[var(--bg-canvas)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleRoutineStepSelection(step.id)}
                        aria-pressed={selected}
                        className="flex min-h-[44px] flex-1 items-start gap-3 text-left"
                      >
                        <span
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            selected
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        </span>
                        <div>
                          <div className="text-sm font-medium text-[var(--text-primary)]">
                            {step.title}
                          </div>
                          <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {step.description}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-2">
                        {step.linkTo && (
                          <Link
                            to={step.linkTo}
                            className="zen-btn-glass min-h-[38px] px-3 py-1.5 text-[11px] font-medium text-[var(--accent-primary)]"
                          >
                            {step.linkLabel}
                          </Link>
                        )}
                        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <select
                            value={durationMin}
                            onChange={(e) =>
                              setRoutineConfig((prev) => ({
                                ...prev,
                                stepDurationsSeconds: {
                                  ...prev.stepDurationsSeconds,
                                  [step.id]: Number(e.target.value) * 60,
                                },
                              }))
                            }
                            aria-label={`Thời lượng cho ${step.title}`}
                            className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                          >
                            {[1, 2, 3, 5].map((m) => (
                              <option key={m} value={m}>
                                {m} phút
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleSaveRoutineConfig()}
                  className="zen-btn-secondary px-4 text-xs"
                >
                  Lưu lựa chọn bước
                </button>
              </div>
            </section>
          )}
        </div>
      ) : (
        /* TAB 3: THIỀN NGỦ */
        <div className="space-y-6">
          {/* Web Audio Procedural Soundscape + Fade-out Timer */}
          <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                  Âm nền êm dịu (tạo cục bộ)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Tổng hợp trực tiếp bằng Web Audio API trên thiết bị, không tải tệp ngoài, tự tắt dần khi hết giờ.
                </p>
              </div>
              {soundPlaying && (
                <span className="rounded-xl bg-[var(--accent-primary)]/15 px-3 py-1.5 font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
                  Còn {formatClock(audioSecondsLeft)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                { id: 'brown' as const, label: 'Brown noise · Trầm ấm' },
                { id: 'pink' as const, label: 'Pink noise · Dịu nhẹ' },
                { id: 'rain' as const, label: 'Tiếng mưa dịu' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={soundType === opt.id}
                  onClick={() => {
                    setSoundType(opt.id);
                    if (soundPlaying) stopAudio();
                  }}
                  className={`min-h-[44px] px-4 text-xs font-medium ${
                    soundType === opt.id
                      ? 'zen-btn-glass-active'
                      : 'zen-btn-glass text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">Âm lượng dịu</span>
                  <span className="font-mono-tabular text-[var(--text-primary)]">
                    {Math.round(soundVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Âm lượng âm nền"
                  min={0.05}
                  max={0.55}
                  step={0.05}
                  value={soundVolume}
                  onChange={(e) => setSoundVolume(Number(e.target.value))}
                  className="mt-2 h-9 w-full cursor-pointer accent-[var(--accent-primary)]"
                />
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                <div className="text-xs text-[var(--text-secondary)]">Hẹn giờ tự tắt dần</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {([10, 20, 30, 45] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={fadeMinutes === m}
                      onClick={() => setFadeMinutes(m)}
                      className={`min-h-[38px] flex-1 font-mono-tabular text-xs font-medium ${
                        fadeMinutes === m
                          ? 'zen-btn-glass-active'
                          : 'zen-btn-glass text-[var(--text-secondary)]'
                      }`}
                    >
                      {m}p
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {audioError && <p className="text-xs text-seal-text">{audioError}</p>}

            <div className="flex flex-wrap gap-2.5">
              {soundPlaying ? (
                <button
                  type="button"
                  onClick={stopAudio}
                  className="zen-btn-secondary px-5 text-xs"
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dừng âm nền</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startAudio}
                  className="zen-btn-primary px-5 text-xs"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>Bật âm nền ({fadeMinutes} phút tự tắt dần)</span>
                </button>
              )}
            </div>
          </section>

          {/* Guided Sleep Meditation Text (slow scroll + conditional Vietnamese TTS) */}
          <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                  Bài dẫn thiền ngủ
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {prefersReduced
                    ? 'Đang bật chế độ Giảm chuyển động: văn bản giữ tĩnh để bạn đọc từng đoạn theo nhịp mình.'
                    : 'Bạn có thể bật văn bản cuộn chậm hoặc tự lướt nhẹ theo nhịp thở.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {!prefersReduced && (
                  <button
                    type="button"
                    onClick={() => setTextScrolling((s) => !s)}
                    className={`min-h-[44px] gap-1.5 px-4 text-xs font-medium ${
                      textScrolling ? 'zen-btn-glass-active' : 'zen-btn-glass'
                    }`}
                  >
                    {textScrolling ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Dừng cuộn chậm</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cuộn chữ chậm</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={narrationSettings.muted}
                  onClick={() => {
                    if (speechPlaying) {
                      stopSpeech();
                      setSpeechEnabled(false);
                    } else {
                      setSpeechEnabled(true);
                      startMeditationAudio();
                    }
                  }}
                  className={`min-h-[44px] gap-1.5 px-4 text-xs font-medium disabled:opacity-45 ${
                    speechEnabled && speechPlaying ? 'zen-btn-glass-active' : 'zen-btn-glass'
                  }`}
                >
                  {speechPlaying ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tắt giọng đọc</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Đọc giọng hướng dẫn</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <NarrationControls
              hasAudioClip
              onMuteActivated={() => {
                stopSpeech();
                setSpeechEnabled(false);
                stopAudio();
              }}
            />

            {speechError && (
              <p role="alert" className="text-xs text-seal-text">
                {speechError}
              </p>
            )}

            <div
              ref={scrollContainerRef}
              className="max-h-80 space-y-5 overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6"
            >
              {SLEEP_MEDITATION_SCRIPT.map((line, idx) => (
                <p
                  key={idx}
                  onClick={() => setActiveScriptIndex(idx)}
                  className={`cursor-pointer font-serif-zen text-xl leading-relaxed transition-colors ${
                    idx === activeScriptIndex
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {line}
                </p>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>
                Đoạn {activeScriptIndex + 1} / {SLEEP_MEDITATION_SCRIPT.length}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={activeScriptIndex === 0}
                  onClick={() => setActiveScriptIndex((i) => Math.max(0, i - 1))}
                  className="zen-btn-glass min-h-[40px] px-3.5 disabled:opacity-40"
                >
                  Đoạn trước
                </button>
                <button
                  type="button"
                  disabled={activeScriptIndex >= SLEEP_MEDITATION_SCRIPT.length - 1}
                  onClick={() =>
                    setActiveScriptIndex((i) =>
                      Math.min(SLEEP_MEDITATION_SCRIPT.length - 1, i + 1)
                    )
                  }
                  className="zen-btn-glass min-h-[40px] px-3.5 disabled:opacity-40"
                >
                  Đoạn sau
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      <TherapyDisclaimer />
    </div>
  );
};
