import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  ChevronDown,
  ChevronUp,
  Clock,
  Play,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Seal } from '../../components/artwork/index.ts';
import { NarrationControls } from '../../components/audio/NarrationControls.tsx';
import {
  formatCountdown,
  parseDurationSeconds,
  type DailyMindfulnessExercise,
} from '../../data/dailyMindfulness.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { narrationService } from '../../services/audio/narrationService.ts';
import { playGentleChime } from '../self-care/stabilize/sensoryCue.ts';

type GuideStage = 'intro' | 'steps' | 'completed';

interface DailyMindfulnessGuideProps {
  exercise: DailyMindfulnessExercise;
  onBack: () => void;
}

export const DailyMindfulnessGuide: React.FC<DailyMindfulnessGuideProps> = ({
  exercise,
  onBack,
}) => {
  useMindfulnessBellDeferral('daily-mindfulness-guide', true);
  const { preferences } = usePreferences();
  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const totalSeconds = parseDurationSeconds(exercise.duration);

  const [stage, setStage] = useState<GuideStage>('intro');
  const [stepIndex, setStepIndex] = useState(0);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);
  const [timerExpired, setTimerExpired] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [sensesExpanded, setSensesExpanded] = useState(false);

  // Unified narration settings (localStorage-backed) & playback state
  const {
    settings: narrationSettings,
    hasVietnameseVoice,
    isSpeechSupported,
  } = useNarrationSettings();
  const [isSpeaking, setIsSpeaking] = useState(false);

  const canReadAloud =
    Boolean(narrationService.getExternalAdapter()) ||
    (isSpeechSupported && (hasVietnameseVoice || Boolean(narrationSettings.voiceURI)));

  useEffect(() => {
    setStage('intro');
    setStepIndex(0);
    setRemainingSeconds(totalSeconds);
    setTimerExpired(false);
    setSensesExpanded(false);
  }, [exercise.id, totalSeconds]);

  const stopSpeech = useCallback(() => {
    narrationService.stop();
    setIsSpeaking(false);
  }, []);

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
    if (stage !== 'steps' || !timerEnabled || timerExpired) return;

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
  }, [stage, timerEnabled, timerExpired, chimeEnabled, narrationSettings.muted]);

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
      playGentleChime(chimeEnabled && !narrationSettings.muted);
      return;
    }
    setStepIndex((prev) => prev + 1);
  };

  const stepProgress =
    exercise.steps.length > 0
      ? Math.round(((stepIndex + 1) / exercise.steps.length) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <button
        type="button"
        onClick={() => {
          stopSpeech();
          onBack();
        }}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Chọn bài tập khác</span>
      </button>

      <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-10">
        {/* Top Exercise Header: title, duration, prominent "Biết" */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tabular text-xs text-sage-deep">
              {exercise.duration} · Chánh niệm trong sinh hoạt
            </span>
            {stage === 'steps' && timerEnabled && (
              <span
                className="font-mono-tabular rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 text-sm text-sage-deep"
                aria-label="Thời gian còn lại"
              >
                {formatCountdown(remainingSeconds)}
              </span>
            )}
          </div>

          <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
            {exercise.title}
          </h1>

          <div className="rounded-2xl border border-[var(--accent-primary)]/25 bg-[var(--bg-canvas)]/80 px-5 py-4">
            <div className="text-xs font-medium uppercase tracking-wider text-sage-deep">
              Biết
            </div>
            <p className="mt-1 font-serif-zen text-2xl font-medium leading-relaxed text-[var(--text-primary)]">
              {exercise.knowing}
            </p>
          </div>
        </header>

        {/* Audio, Timer & Read-Aloud Controls */}
        <div className="space-y-3 border-y border-[var(--border-hairline)] py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTimerEnabled((prev) => !prev)}
              aria-pressed={timerEnabled}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                timerEnabled
                  ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              <Clock className="h-3.5 w-3.5 text-sage-deep" aria-hidden="true" />
              <span>Đồng hồ ({exercise.duration}): {timerEnabled ? 'Bật' : 'Tắt'}</span>
            </button>

            <button
              type="button"
              onClick={() => setChimeEnabled((prev) => !prev)}
              aria-pressed={chimeEnabled}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                chimeEnabled
                  ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              {chimeEnabled ? (
                <Bell className="h-3.5 w-3.5 text-sage-deep" aria-hidden="true" />
              ) : (
                <BellOff className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              )}
              <span>Chuông nhẹ: {chimeEnabled ? 'Bật' : 'Tắt'}</span>
            </button>

            {canReadAloud && (
              <button
                type="button"
                onClick={handleToggleSpeech}
                disabled={narrationSettings.muted}
                aria-pressed={isSpeaking}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors disabled:opacity-45 ${
                  isSpeaking
                    ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {isSpeaking ? (
                  <VolumeX className="h-3.5 w-3.5 text-sage-deep" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-sage-deep" aria-hidden="true" />
                )}
                <span>{isSpeaking ? 'Dừng đọc' : 'Đọc to'}</span>
              </button>
            )}
          </div>

          <NarrationControls onMuteActivated={stopSpeech} />
        </div>

        {/* Stage 1: Intro */}
        {stage === 'intro' && (
          <div className="space-y-6">
            <p className="text-base leading-relaxed text-[var(--text-secondary)]">
              {exercise.summary}
            </p>

            {exercise.notes.length > 0 && (
              <div className="space-y-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-4">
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

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Bắt đầu</span>
              </button>
            </div>
          </div>
        )}

        {/* Stage 2: Step-by-step guide */}
        {stage === 'steps' && (
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-tabular font-medium text-sage-deep">
                  Bước {stepIndex + 1} / {exercise.steps.length}
                </span>
                {timerExpired && timerEnabled && (
                  <span className="text-xs text-[var(--text-secondary)]">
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
              className="min-h-[140px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 p-6 sm:p-8"
              aria-live="polite"
            >
              <p className="font-serif-zen text-2xl leading-relaxed text-[var(--text-primary)] sm:text-3xl">
                {exercise.steps[stepIndex]}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePrevStep}
                  disabled={stepIndex === 0}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Quay lại</span>
                </button>

                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <span>Tiếp</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleStop}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dừng</span>
              </button>
            </div>
          </div>
        )}

        {/* Stage 3: Gentle Closing (no rating, no streak, no data saved) */}
        {stage === 'completed' && (
          <div className="space-y-6 py-4 text-center">
            <div className="flex flex-col items-center gap-3">
              <Seal size="md" animate />
              <p className="font-serif-zen text-lg italic text-ink-soft">
                Một lần có mặt.
              </p>
            </div>
            <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
              Khép lại một nhịp có mặt
            </h2>
            <p className="mx-auto max-w-md text-base leading-relaxed text-[var(--text-secondary)]">
              Bạn vừa dừng lại một chút để biết mình đang làm gì ngay lúc này. Không cần chấm điểm hay ghi nhớ thêm điều gì — bạn có thể quay lại nhịp sống hoặc nghỉ ngơi bất cứ lúc nào.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleStart}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
              >
                Thực tập lại
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  onBack();
                }}
                className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Quay lại danh sách
              </button>
            </div>
          </div>
        )}

        {/* Collapsible 6 senses reference table for dien-thoai */}
        {exercise.senses && exercise.senses.length > 0 && (
          <div className="border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              onClick={() => setSensesExpanded((prev) => !prev)}
              aria-expanded={sensesExpanded}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-4 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
            >
              <span>Ứng dụng 6 nội ngoại xứ</span>
              {sensesExpanded ? (
                <ChevronUp className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              )}
            </button>

            {sensesExpanded && (
              <div className="mt-3 overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50">
                <table className="w-full text-left text-xs">
                  <tbody>
                    {exercise.senses.map((row) => (
                      <tr
                        key={row.pair}
                        className="border-b border-[var(--border-hairline)] last:border-b-0"
                      >
                        <th
                          scope="row"
                          className="whitespace-nowrap px-4 py-2.5 font-medium text-sage-deep"
                        >
                          {row.pair}
                        </th>
                        <td className="px-4 py-2.5 leading-relaxed text-[var(--text-secondary)]">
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
      </section>
    </div>
  );
};
