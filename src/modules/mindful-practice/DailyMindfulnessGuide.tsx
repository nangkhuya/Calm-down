import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  ChevronDown,
  ChevronUp,
  Clock,
  Play,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MealIcon, Seal } from '../../components/artwork/index.ts';
import { NarrationControls } from '../../components/audio/NarrationControls.tsx';
import {
  formatCountdown,
  parseDurationSeconds,
  type DailyMindfulnessExercise,
} from '../../data/dailyMindfulness.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  consumeContinuitySection,
  useSaveContinuitySnapshot,
  useSystemRefreshPause,
  writeContinuitySection,
  type PracticeContinuitySnapshot,
} from '../../services/app/activityContinuityService.ts';
import { narrationService } from '../../services/audio/narrationService.ts';
import { playGentleChime } from '../self-care/stabilize/sensoryCue.ts';
import { PostSessionJournalPrompt } from './PostSessionJournalPrompt.tsx';

type GuideStage = 'intro' | 'steps' | 'completed';

interface DailyMindfulnessGuideProps {
  exercise: DailyMindfulnessExercise;
  restoredSnapshot?: PracticeContinuitySnapshot | null;
  onBack: () => void;
}

export const DailyMindfulnessGuide: React.FC<DailyMindfulnessGuideProps> = ({
  exercise,
  restoredSnapshot = null,
  onBack,
}) => {
  useMindfulnessBellDeferral('daily-mindfulness-guide', true);
  const { preferences } = usePreferences();
  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const totalSeconds = parseDurationSeconds(exercise.duration);
  const restoredDailyRef = useRef(restoredSnapshot ?? consumeContinuitySection('practice'));
  const restoredForExercise =
    restoredDailyRef.current?.dailyId === exercise.id ? restoredDailyRef.current : null;

  const [stage, setStage] = useState<GuideStage>(
    () => restoredForExercise?.dailyStage ?? 'intro'
  );
  const [stepIndex, setStepIndex] = useState(
    () => restoredForExercise?.dailyStepIndex ?? 0
  );
  const [timerEnabled, setTimerEnabled] = useState(
    () => restoredForExercise?.dailyTimerEnabled ?? true
  );
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    typeof restoredForExercise?.dailyRemainingSeconds === 'number'
      ? restoredForExercise.dailyRemainingSeconds
      : totalSeconds
  );
  const [timerExpired, setTimerExpired] = useState(
    () => restoredForExercise?.dailyTimerExpired ?? false
  );
  const [systemPaused, setSystemPaused] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [sensesExpanded, setSensesExpanded] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsPanelId = useId();
  const skipFirstResetRef = useRef(Boolean(restoredForExercise));

  // Unified narration settings (localStorage-backed) & playback state
  const {
    settings: narrationSettings,
    hasVietnameseVoice,
    isSpeechSupported,
  } = useNarrationSettings();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const pausedSpeechBySystemRef = useRef(false);

  const canReadAloud =
    Boolean(narrationService.getExternalAdapter()) ||
    (isSpeechSupported && (hasVietnameseVoice || Boolean(narrationSettings.voiceURI)));

  useEffect(() => {
    if (skipFirstResetRef.current) {
      skipFirstResetRef.current = false;
      return;
    }
    setStage('intro');
    setStepIndex(0);
    setRemainingSeconds(totalSeconds);
    setTimerExpired(false);
    setSensesExpanded(false);
    setOptionsOpen(false);
  }, [exercise.id, totalSeconds]);

  const stopSpeech = useCallback(() => {
    narrationService.stop();
    setIsSpeaking(false);
  }, []);

  useSystemRefreshPause({
    isActive: () => stage === 'steps' || isSpeaking,
    onPause: () => {
      setSystemPaused(true);
      if (isSpeaking && narrationService.pauseActive()) {
        pausedSpeechBySystemRef.current = true;
        setIsSpeaking(false);
      }
    },
    onResume: () => {
      setSystemPaused(false);
      if (pausedSpeechBySystemRef.current) {
        pausedSpeechBySystemRef.current = false;
        void narrationService.resumePaused().then((resumed) => {
          if (resumed) setIsSpeaking(true);
        });
      }
    },
  });

  useSaveContinuitySnapshot(() => {
    writeContinuitySection('practice', {
      dailyId: exercise.id,
      dailyStage: stage,
      dailyStepIndex: stepIndex,
      dailyRemainingSeconds: remainingSeconds,
      dailyTimerEnabled: timerEnabled,
      dailyTimerExpired: timerExpired,
    });
  });

  useEffect(() => {
    if (narrationSettings.muted) {
      stopSpeech();
    }
  }, [narrationSettings.muted, stopSpeech]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, [stopSpeech]);

  // Countdown timer (does not auto-close screen when expired)
  useEffect(() => {
    if (stage !== 'steps' || !timerEnabled || timerExpired || systemPaused) return;

    const intervalId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setTimerExpired(true);
          playGentleChime(chimeEnabled && !narrationSettings.muted);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [stage, timerEnabled, timerExpired, systemPaused, chimeEnabled, narrationSettings.muted]);

  const speakText = (text: string) => {
    if (!canReadAloud || narrationSettings.muted) {
      return;
    }
    void narrationService.speak(text, {
      rate: narrationSettings.rate,
      voiceURI: narrationSettings.voiceURI,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const getCurrentSpeechText = (): string => {
    if (stage === 'intro') {
      const notesText = exercise.notes.length > 0 ? ` Lưu ý: ${exercise.notes.join(' ')}` : '';
      return `${exercise.title}. Biết: ${exercise.knowing}.${notesText}`;
    }
    if (stage === 'steps') {
      return exercise.steps[stepIndex] ?? '';
    }
    return 'Đã khép lại một nhịp có mặt. Không cần chấm điểm hay ghi nhớ thêm điều gì. Bạn có thể quay lại nhịp sống hoặc nghỉ ngơi bất cứ lúc nào.';
  };

  const handleToggleSpeech = () => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    speakText(getCurrentSpeechText());
  };

  const handleStart = () => {
    stopSpeech();
    setStepIndex(0);
    setRemainingSeconds(totalSeconds);
    setTimerExpired(false);
    setStage('steps');
    playGentleChime(chimeEnabled && !narrationSettings.muted);
  };

  const handleStop = () => {
    stopSpeech();
    setStage('intro');
    setStepIndex(0);
    setRemainingSeconds(totalSeconds);
    setTimerExpired(false);
  };

  const handlePrevStep = () => {
    stopSpeech();
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNextStep = () => {
    stopSpeech();
    if (stepIndex >= exercise.steps.length - 1) {
      setStage('completed');
      setOptionsOpen(false);
      playGentleChime(chimeEnabled && !narrationSettings.muted);
      return;
    }
    setStepIndex((prev) => prev + 1);
  };

  const stepProgress =
    exercise.steps.length > 0
      ? Math.round(((stepIndex + 1) / exercise.steps.length) * 100)
      : 0;

  const handleCloseGuide = useCallback(() => {
    stopSpeech();
    onBack();
  }, [onBack, stopSpeech]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (optionsOpen) {
          setOptionsOpen(false);
          return;
        }
        handleCloseGuide();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleCloseGuide, optionsOpen]);

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={exercise.title}
      onClick={(e) => {
        if (e.target === e.currentTarget && stage !== 'steps') {
          handleCloseGuide();
        }
      }}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
    >
      <section className="zen-card animate-view-enter flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden sm:max-h-[calc(100dvh-2.5rem)]">
        {/* Pinned Top Bar: back navigation, options menu toggle, live timer badge (during steps), and close button */}
        <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-hairline/80 px-3 py-2 sm:gap-2 sm:px-6 sm:py-3">
          <button
            type="button"
            onClick={handleCloseGuide}
            className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-1.5 text-xs font-medium text-ink-soft transition-colors hover:bg-mist/50 hover:text-ink sm:min-h-[40px] sm:gap-1.5 sm:px-2 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Bài khác</span>
            <span className="hidden sm:inline">Chọn bài tập khác</span>
          </button>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {stage === 'steps' && timerEnabled && (
              <span
                className="font-mono-tabular inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-xs font-medium text-sage-deep sm:gap-1.5 sm:px-2.5 sm:text-sm"
                aria-label="Thời gian còn lại"
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{formatCountdown(remainingSeconds)}</span>
              </span>
            )}

            {stage !== 'completed' && (
              <button
                type="button"
                onClick={() => setOptionsOpen((prev) => !prev)}
                aria-expanded={optionsOpen}
                aria-controls={optionsPanelId}
                aria-label="Mở menu tùy chọn đồng hồ, chuông và giọng đọc"
                className={`min-h-[38px] shrink-0 cursor-pointer whitespace-nowrap px-2.5 py-1.5 text-xs font-medium sm:px-3 ${
                  optionsOpen || isSpeaking ? 'zen-btn-glass-active' : 'zen-btn-glass text-ink-soft'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tùy chọn</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseGuide}
              aria-label="Đóng hướng dẫn thực hành"
              className="inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink sm:min-h-[40px] sm:min-w-[40px]"
            >
              <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Collapsible Options Menu Panel (timer, chime, read-aloud, mute, voice/speed) */}
        {stage !== 'completed' && optionsOpen && (
          <div
            id={optionsPanelId}
            role="region"
            aria-label="Tùy chọn thực hành"
            className="zen-scrollbar max-h-[46vh] shrink-0 overflow-y-auto border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-3 sm:px-6 sm:py-3.5"
          >
            <NarrationControls
              compact
              onMuteActivated={stopSpeech}
              prefixControls={
                <>
                  <button
                    type="button"
                    onClick={() => setTimerEnabled((prev) => !prev)}
                    aria-pressed={timerEnabled}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-medium ${
                      timerEnabled ? 'zen-btn-glass-active' : 'zen-btn-glass text-ink-soft'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Đồng hồ ({exercise.duration}): {timerEnabled ? 'Bật' : 'Tắt'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChimeEnabled((prev) => !prev)}
                    aria-pressed={chimeEnabled}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-medium ${
                      chimeEnabled ? 'zen-btn-glass-active' : 'zen-btn-glass text-ink-soft'
                    }`}
                  >
                    {chimeEnabled ? (
                      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    )}
                    <span>Chuông: {chimeEnabled ? 'Bật' : 'Tắt'}</span>
                  </button>

                  {canReadAloud && (
                    <button
                      type="button"
                      onClick={handleToggleSpeech}
                      disabled={narrationSettings.muted}
                      aria-pressed={isSpeaking}
                      className={`min-h-[38px] px-3 py-1.5 text-xs font-medium disabled:opacity-45 ${
                        isSpeaking ? 'zen-btn-glass-active' : 'zen-btn-glass text-ink-soft'
                      }`}
                    >
                      {isSpeaking ? (
                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isSpeaking ? 'Dừng đọc' : 'Đọc to'}</span>
                    </button>
                  )}
                </>
              }
            />
          </div>
        )}

        {/* Scrollable Middle Content */}
        <div className="zen-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5 sm:space-y-5 sm:px-7 sm:py-5">
          {/* Header & "Biết" anchor (full in intro, compact in steps, omitted in completed) */}
          {stage === 'intro' && (
            <header className="space-y-3 sm:space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs text-sage-deep">
                  {exercise.duration} · Chánh niệm trong sinh hoạt
                </span>
              </div>

              <h1 className="inline-flex items-center gap-2.5 font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-4xl">
                {(exercise.id === 'an' || exercise.id === 'uong') && (
                  <MealIcon className="h-6 w-6 shrink-0 text-sage-deep sm:h-8 sm:w-8" />
                )}
                <span>{exercise.title}</span>
              </h1>

              <div className="rounded-2xl border border-[var(--accent-primary)]/25 bg-[var(--bg-canvas)]/80 px-4 py-3 sm:px-5 sm:py-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-sage-deep">
                  Biết
                </div>
                <p className="mt-1 font-serif-zen text-lg font-medium leading-snug text-[var(--text-primary)] sm:text-2xl">
                  {exercise.knowing}
                </p>
              </div>
            </header>
          )}

          {stage === 'steps' && (
            <header className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="inline-flex items-center gap-2 font-serif-zen text-xl font-medium text-[var(--text-primary)] sm:text-2xl">
                  {(exercise.id === 'an' || exercise.id === 'uong') && (
                    <MealIcon className="h-5 w-5 shrink-0 text-sage-deep sm:h-6 sm:w-6" />
                  )}
                  <span>{exercise.title}</span>
                </h1>
                <span className="font-mono-tabular text-[11px] text-ink-faint sm:text-xs">
                  {exercise.duration}
                </span>
              </div>
              <p className="rounded-xl border border-[var(--accent-primary)]/20 bg-[var(--bg-canvas)]/70 px-3 py-1.5 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                <span className="font-semibold text-sage-deep">Biết: </span>
                {exercise.knowing}
              </p>
            </header>
          )}

          {/* Stage 1: Intro */}
          {stage === 'intro' && (
            <div className="space-y-3.5 sm:space-y-4">
              <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                {exercise.summary}
              </p>

              {exercise.notes.length > 0 && (
                <div className="space-y-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3 sm:p-3.5">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    Lưu ý
                  </div>
                  {exercise.notes.map((note, idx) => (
                    <p
                      key={idx}
                      className="text-xs leading-relaxed text-[var(--text-muted)]"
                    >
                      {note}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Stage 2: Step-by-step guide */}
          {stage === 'steps' && (
            <div className="space-y-3.5 sm:space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono-tabular font-medium text-sage-deep">
                    Bước {stepIndex + 1} / {exercise.steps.length}
                  </span>
                  {timerExpired && timerEnabled && (
                    <span className="text-[11px] text-[var(--text-secondary)] sm:text-xs">
                      Đã hết thời gian dự kiến — bạn vẫn có thể đi tiếp hoặc dừng lại
                    </span>
                  )}
                </div>
                <div
                  className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]"
                  role="progressbar"
                  aria-valuenow={stepProgress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={`h-full bg-[var(--accent-primary)] ${
                      prefersReduced ? '' : 'transition-all duration-500'
                    }`}
                    style={{ width: `${stepProgress}%` }}
                  />
                </div>
              </div>

              <div
                className="flex min-h-[110px] items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 p-4 sm:min-h-[144px] sm:p-6"
                aria-live="polite"
              >
                <p className="font-serif-zen text-lg leading-relaxed text-[var(--text-primary)] sm:text-2xl">
                  {exercise.steps[stepIndex]}
                </p>
              </div>
            </div>
          )}

          {/* Stage 3: Gentle Closing (no rating, no streak, no data saved) */}
          {stage === 'completed' && (
            <div className="space-y-4 py-1 text-center sm:space-y-5 sm:py-2">
              <div className="flex flex-col items-center gap-2">
                <Seal size="sm" animate />
                <p className="font-serif-zen text-base italic text-ink-soft sm:text-lg">
                  Một lần có mặt.
                </p>
              </div>
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
                Khép lại một nhịp có mặt
              </h2>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                Bạn vừa dừng lại một chút để biết mình đang làm gì ngay lúc này. Không cần chấm điểm hay ghi nhớ thêm điều gì — bạn có thể quay lại nhịp sống hoặc nghỉ ngơi bất cứ lúc nào.
              </p>

              <PostSessionJournalPrompt
                exerciseId={exercise.id}
                exerciseTitle={exercise.title}
                durationLabel={exercise.duration}
              />
            </div>
          )}

          {/* Collapsible 6 senses reference table for dien-thoai */}
          {exercise.senses && exercise.senses.length > 0 && stage !== 'completed' && (
            <div className="border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                onClick={() => setSensesExpanded((prev) => !prev)}
                aria-expanded={sensesExpanded}
                className="zen-btn-glass min-h-[40px] w-full !justify-between px-3.5 py-2 text-left text-xs font-medium sm:text-sm"
              >
                <span>Ứng dụng 6 nội ngoại xứ</span>
                {sensesExpanded ? (
                  <ChevronUp className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                )}
              </button>

              {sensesExpanded && (
                <div className="mt-2.5 overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50">
                  <table className="w-full text-left text-xs">
                    <tbody>
                      {exercise.senses.map((row) => (
                        <tr
                          key={row.pair}
                          className="border-b border-[var(--border-hairline)] last:border-b-0"
                        >
                          <th
                            scope="row"
                            className="whitespace-nowrap px-3 py-2 font-medium text-sage-deep sm:px-4 sm:py-2.5"
                          >
                            {row.pair}
                          </th>
                          <td className="px-3 py-2 leading-relaxed text-[var(--text-secondary)] sm:px-4 sm:py-2.5">
                            {row.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pinned Bottom Action Bar: primary navigation & session actions always visible without scrolling */}
        <div className="shrink-0 border-t border-hairline/80 bg-surface/95 px-4 py-2.5 sm:px-7 sm:py-3.5">
          {stage === 'intro' && (
            <div className="flex items-center justify-end sm:justify-start">
              <button
                type="button"
                onClick={handleStart}
                className="zen-btn-primary min-h-[44px] w-full px-6 text-sm sm:w-auto"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Bắt đầu</span>
              </button>
            </div>
          )}

          {stage === 'steps' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevStep}
                  disabled={stepIndex === 0}
                  className="zen-btn-secondary !min-h-[42px] px-3.5 text-xs disabled:cursor-not-allowed disabled:opacity-40 sm:px-4 sm:text-sm"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Quay lại</span>
                </button>

                <button
                  type="button"
                  onClick={handleNextStep}
                  className="zen-btn-primary !min-h-[42px] px-4 text-xs sm:px-5 sm:text-sm"
                >
                  <span>{stepIndex >= exercise.steps.length - 1 ? 'Hoàn tất' : 'Tiếp'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleStop}
                className="zen-btn-secondary !min-h-[42px] px-3.5 text-xs text-ink-soft sm:px-4 sm:text-sm"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dừng</span>
              </button>
            </div>
          )}

          {stage === 'completed' && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleStart}
                className="zen-btn-secondary !min-h-[42px] px-4 text-xs sm:text-sm"
              >
                Thực tập lại
              </button>
              <button
                type="button"
                onClick={handleCloseGuide}
                className="zen-btn-primary !min-h-[42px] px-4 text-xs sm:text-sm"
              >
                Quay lại danh sách
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
