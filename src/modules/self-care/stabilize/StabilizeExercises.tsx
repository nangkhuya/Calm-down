import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  Pause,
  Play,
  SkipForward,
  Square,
  Vibrate,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { StabilizeExerciseId } from '../../../types/selfCare.ts';
import { playGentleChime, triggerGentleVibrate } from './sensoryCue.ts';
import {
  GROUNDING_54321_STEPS,
  PMR_MUSCLE_GROUPS,
  PMR_SAFETY_REMINDER,
  STOP_CARDS,
  TIPP_CARDS,
  TIPP_MEDICAL_WARNING,
} from './stabilizeData.ts';

interface ExerciseRunnerProps {
  exerciseId: StabilizeExerciseId;
  minimalText: boolean;
  prefersReduced: boolean;
  chimeEnabled: boolean;
  vibrateEnabled: boolean;
  onToggleChime: () => void;
  onToggleVibrate: () => void;
  onStop: () => void;
  onComplete: (durationSeconds: number) => void;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const SensoryControlsBar: React.FC<{
  chimeEnabled: boolean;
  vibrateEnabled: boolean;
  onToggleChime: () => void;
  onToggleVibrate: () => void;
  onStop: () => void;
}> = ({ chimeEnabled, vibrateEnabled, onToggleChime, onToggleVibrate, onStop }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={chimeEnabled}
        onClick={onToggleChime}
        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
          chimeEnabled
            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
        }`}
      >
        {chimeEnabled ? (
          <Bell className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
        ) : (
          <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{chimeEnabled ? 'Chuông: Bật' : 'Chuông: Tắt'}</span>
      </button>

      <button
        type="button"
        aria-pressed={vibrateEnabled}
        onClick={onToggleVibrate}
        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
          vibrateEnabled
            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
        }`}
      >
        <Vibrate className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{vibrateEnabled ? 'Rung nhẹ: Bật' : 'Rung nhẹ: Tắt'}</span>
      </button>
    </div>

    <button
      type="button"
      onClick={onStop}
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
    >
      <Square className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Dừng</span>
    </button>
  </div>
);

export const StabilizeExerciseRunner: React.FC<ExerciseRunnerProps> = (props) => {
  const startedAtRef = useRef<number>(Date.now());

  const getElapsedSeconds = () =>
    Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

  switch (props.exerciseId) {
    case 'grounding_54321':
      return <Grounding54321Runner {...props} getElapsedSeconds={getElapsedSeconds} />;
    case 'long_exhale_breathing':
      return <LongExhaleBreathingRunner {...props} />;
    case 'pmr':
      return <PMRRunner {...props} />;
    case 'dbt_tipp':
      return <TippRunner {...props} getElapsedSeconds={getElapsedSeconds} />;
    case 'dbt_stop':
      return <StopRunner {...props} getElapsedSeconds={getElapsedSeconds} />;
  }
};

// 1. Grounding 5-4-3-2-1
const Grounding54321Runner: React.FC<
  ExerciseRunnerProps & { getElapsedSeconds: () => number }
> = ({
  minimalText,
  chimeEnabled,
  vibrateEnabled,
  onToggleChime,
  onToggleVibrate,
  onStop,
  onComplete,
  getElapsedSeconds,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [checkedItems, setCheckedItems] = useState<number[]>([]);

  const currentStep = GROUNDING_54321_STEPS[stepIdx];
  const allChecked = checkedItems.length >= currentStep.count;

  const notifyCue = () => {
    playGentleChime(chimeEnabled);
    triggerGentleVibrate(vibrateEnabled);
  };

  const handleMarkItem = (num: number) => {
    setCheckedItems((prev) => {
      if (prev.includes(num)) {
        return prev.filter((i) => i !== num);
      }
      notifyCue();
      return [...prev, num];
    });
  };

  const handleMarkNextUndone = () => {
    for (let i = 1; i <= currentStep.count; i++) {
      if (!checkedItems.includes(i)) {
        notifyCue();
        setCheckedItems((prev) => [...prev, i]);
        return;
      }
    }
  };

  const handleAdvance = () => {
    notifyCue();
    if (stepIdx < GROUNDING_54321_STEPS.length - 1) {
      setStepIdx((prev) => prev + 1);
      setCheckedItems([]);
    } else {
      onComplete(getElapsedSeconds());
    }
  };

  return (
    <div className="space-y-6">
      <SensoryControlsBar
        chimeEnabled={chimeEnabled}
        vibrateEnabled={vibrateEnabled}
        onToggleChime={onToggleChime}
        onToggleVibrate={onToggleVibrate}
        onStop={onStop}
      />

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span className="font-mono-tabular font-medium text-[var(--accent-primary)]">
          Bước {stepIdx + 1} / {GROUNDING_54321_STEPS.length}
        </span>
        <span>
          Đã chạm {checkedItems.length} / {currentStep.count}
        </span>
      </div>

      <div className="space-y-3">
        <div className="inline-flex items-baseline gap-2.5">
          <span className="font-mono-tabular text-4xl font-semibold text-[var(--accent-primary)] sm:text-5xl">
            {currentStep.count}
          </span>
          <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
            {currentStep.sense}
          </h2>
        </div>

        <p
          className={`leading-relaxed text-[var(--text-secondary)] ${
            minimalText ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
          }`}
        >
          {minimalText ? currentStep.shortPrompt : currentStep.prompt}
        </p>
      </div>

      {/* Tap-only buttons (no typing required) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: currentStep.count }, (_, idx) => idx + 1).map((num) => {
          const done = checkedItems.includes(num);
          return (
            <button
              key={num}
              type="button"
              aria-pressed={done}
              onClick={() => handleMarkItem(num)}
              className={`flex min-h-[56px] items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                done
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              <span className={minimalText ? 'text-base font-medium' : 'text-sm font-medium'}>
                {done ? `Đã xong #${num}` : `Mục ${num}`}
              </span>
              <Check className={`h-4 w-4 ${done ? 'opacity-100' : 'opacity-30'}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
        <button
          type="button"
          onClick={handleAdvance}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <SkipForward className="h-4 w-4" aria-hidden="true" />
          <span>Bỏ qua bước</span>
        </button>

        {!allChecked ? (
          <button
            type="button"
            onClick={handleMarkNextUndone}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Xong mục tiếp theo</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleAdvance}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <span>
              {stepIdx < GROUNDING_54321_STEPS.length - 1
                ? 'Sang bước tiếp theo'
                : 'Hoàn tất bài tập'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

// 2. Long-Exhale Breathing (4-6 or 4-8, 1/3/5 min)
const LongExhaleBreathingRunner: React.FC<ExerciseRunnerProps> = ({
  minimalText,
  prefersReduced,
  chimeEnabled,
  vibrateEnabled,
  onToggleChime,
  onToggleVibrate,
  onStop,
  onComplete,
}) => {
  const [ratio, setRatio] = useState<'4-6' | '4-8'>('4-6');
  const [durationMinutes, setDurationMinutes] = useState<1 | 3 | 5>(1);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);

  const inhaleSecs = 4;
  const exhaleSecs = ratio === '4-6' ? 6 : 8;
  const cycleSecs = inhaleSecs + exhaleSecs;
  const totalSeconds = durationMinutes * 60;
  const remainingSeconds = Math.max(0, totalSeconds - elapsed);

  const cyclePos = elapsed % cycleSecs;
  const isInhale = cyclePos < inhaleSecs;
  const phaseRemaining = isInhale
    ? inhaleSecs - cyclePos
    : cycleSecs - cyclePos;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const next = elapsedRef.current + 1;
      elapsedRef.current = next;
      setElapsed(next);

      const nextPos = next % cycleSecs;
      if (next < totalSeconds && (nextPos === 0 || nextPos === inhaleSecs)) {
        playGentleChime(chimeEnabled);
        triggerGentleVibrate(vibrateEnabled);
      }

      if (next >= totalSeconds) {
        window.clearInterval(timer);
        setRunning(false);
        playGentleChime(chimeEnabled);
        triggerGentleVibrate(vibrateEnabled);
        onComplete(totalSeconds);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [running, cycleSecs, inhaleSecs, totalSeconds, chimeEnabled, vibrateEnabled, onComplete]);

  const handleStartOrToggle = () => {
    if (!running && elapsedRef.current === 0) {
      playGentleChime(chimeEnabled);
    }
    setRunning((r) => !r);
  };

  return (
    <div className="space-y-6">
      <SensoryControlsBar
        chimeEnabled={chimeEnabled}
        vibrateEnabled={vibrateEnabled}
        onToggleChime={onToggleChime}
        onToggleVibrate={onToggleVibrate}
        onStop={onStop}
      />

      {/* Config selectors */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <div className="text-xs font-medium text-[var(--text-secondary)]">Nhịp thở</div>
          <div className="mt-2 flex gap-2">
            {(['4-6', '4-8'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={running}
                onClick={() => {
                  setRatio(opt);
                  elapsedRef.current = 0;
                  setElapsed(0);
                }}
                className={`min-h-[44px] flex-1 rounded-xl border px-3 py-2 font-mono-tabular text-sm font-medium transition-colors disabled:opacity-60 ${
                  ratio === opt
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                {opt === '4-6' ? '4-6 (dịu nhẹ)' : '4-8 (thở sâu)'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-[var(--text-secondary)]">Thời lượng</div>
          <div className="mt-2 flex gap-2">
            {([1, 3, 5] as const).map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={running}
                onClick={() => {
                  setDurationMinutes(mins);
                  elapsedRef.current = 0;
                  setElapsed(0);
                }}
                className={`min-h-[44px] flex-1 rounded-xl border px-3 py-2 font-mono-tabular text-sm font-medium transition-colors disabled:opacity-60 ${
                  durationMinutes === mins
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                {mins} phút
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Breathing Visual / Reduced-motion Text Counter */}
      <div className="flex flex-col items-center space-y-5 py-4 text-center">
        <div className="font-mono-tabular text-3xl font-medium text-[var(--accent-primary)]">
          {formatClock(remainingSeconds)}
        </div>

        {prefersReduced ? (
          <div className="w-full max-w-sm rounded-3xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] p-8">
            <div className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
              {running ? (isInhale ? 'Hít vào nhẹ nhàng' : 'Thở ra chậm rãi') : 'Sẵn sàng'}
            </div>
            <div className="mt-3 font-mono-tabular text-5xl font-semibold text-[var(--accent-primary)]">
              {running ? `${phaseRemaining}s` : `${inhaleSecs} - ${exhaleSecs}`}
            </div>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Chế độ giảm chuyển động đang bật — dùng chữ đếm nhịp.
            </p>
          </div>
        ) : (
          <div className="relative flex h-56 w-56 items-center justify-center">
            <motion.div
              animate={
                running
                  ? {
                      scale: isInhale ? 1.15 : 0.78,
                      opacity: isInhale ? 0.85 : 0.52,
                    }
                  : { scale: 0.9, opacity: 0.65 }
              }
              transition={{
                duration: isInhale ? inhaleSecs : exhaleSecs,
                ease: 'easeInOut',
              }}
              className="h-44 w-44 rounded-full border-2 border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/15"
            />
            <div className="absolute flex flex-col items-center px-4">
              <span
                className={`font-serif-zen font-medium text-[var(--text-primary)] ${
                  minimalText ? 'text-2xl' : 'text-xl'
                }`}
              >
                {running ? (isInhale ? 'Hít vào' : 'Thở ra dài') : 'Nhấn Bắt đầu'}
              </span>
              {running && (
                <span className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--accent-primary)]">
                  {phaseRemaining}s
                </span>
              )}
            </div>
          </div>
        )}

        {!minimalText && (
          <p className="max-w-md text-sm text-[var(--text-secondary)]">
            Hít vào {inhaleSecs} giây vừa đủ, rồi để hơi thở ra trôi chậm trong {exhaleSecs} giây. Nếu thấy hụt hơi, bạn có thể thở theo nhịp tự nhiên của mình.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
        <button
          type="button"
          onClick={() => onComplete(Math.max(1, elapsed))}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <SkipForward className="h-4 w-4" aria-hidden="true" />
          <span>Kết thúc sớm & lưu</span>
        </button>

        <button
          type="button"
          onClick={handleStartOrToggle}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          {running ? (
            <>
              <Pause className="h-4 w-4" aria-hidden="true" />
              <span>Tạm dừng</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{elapsed > 0 ? 'Tiếp tục' : 'Bắt đầu thở'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

// 3. Progressive Muscle Relaxation (PMR) - 3 min quick or 10 min full
const PMRRunner: React.FC<ExerciseRunnerProps> = ({
  minimalText,
  chimeEnabled,
  vibrateEnabled,
  onToggleChime,
  onToggleVibrate,
  onStop,
  onComplete,
}) => {
  const [variant, setVariant] = useState<'quick' | 'full'>('quick');
  const [running, setRunning] = useState(false);
  const [groupIdx, setGroupIdx] = useState(0);
  const [roundIdx, setRoundIdx] = useState(1); // full uses 3 rounds per muscle group (approx 10 mins)
  const [phase, setPhase] = useState<'tense' | 'release' | 'rest'>('tense');
  const [phaseSeconds, setPhaseSeconds] = useState(5);
  const [totalElapsed, setTotalElapsed] = useState(0);

  const pmrStateRef = useRef<{
    groupIdx: number;
    roundIdx: number;
    phase: 'tense' | 'release' | 'rest';
    phaseSeconds: number;
    totalElapsed: number;
  }>({
    groupIdx: 0,
    roundIdx: 1,
    phase: 'tense',
    phaseSeconds: 5,
    totalElapsed: 0,
  });

  const roundsPerGroup = variant === 'quick' ? 1 : 3;
  const releaseDuration = 10;
  const restDuration = variant === 'quick' ? 5 : 12; // quick: 9*(5+10+5)=180s=3m; full: ~600s=10m

  const currentGroup = PMR_MUSCLE_GROUPS[groupIdx];

  const resetTimerState = (nextVariant: 'quick' | 'full') => {
    setVariant(nextVariant);
    setRunning(false);
    setGroupIdx(0);
    setRoundIdx(1);
    setPhase('tense');
    setPhaseSeconds(5);
    setTotalElapsed(0);
    pmrStateRef.current = {
      groupIdx: 0,
      roundIdx: 1,
      phase: 'tense',
      phaseSeconds: 5,
      totalElapsed: 0,
    };
  };

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const cur = pmrStateRef.current;
      cur.totalElapsed += 1;
      setTotalElapsed(cur.totalElapsed);

      if (cur.phaseSeconds > 1) {
        cur.phaseSeconds -= 1;
        setPhaseSeconds(cur.phaseSeconds);
        return;
      }

      playGentleChime(chimeEnabled);
      triggerGentleVibrate(vibrateEnabled);

      if (cur.phase === 'tense') {
        cur.phase = 'release';
        cur.phaseSeconds = releaseDuration;
        setPhase('release');
        setPhaseSeconds(releaseDuration);
        return;
      }

      if (cur.phase === 'release') {
        cur.phase = 'rest';
        cur.phaseSeconds = restDuration;
        setPhase('rest');
        setPhaseSeconds(restDuration);
        return;
      }

      if (cur.roundIdx < roundsPerGroup) {
        cur.roundIdx += 1;
        cur.phase = 'tense';
        cur.phaseSeconds = 5;
        setRoundIdx(cur.roundIdx);
        setPhase('tense');
        setPhaseSeconds(5);
        return;
      }

      if (cur.groupIdx < PMR_MUSCLE_GROUPS.length - 1) {
        cur.groupIdx += 1;
        cur.roundIdx = 1;
        cur.phase = 'tense';
        cur.phaseSeconds = 5;
        setGroupIdx(cur.groupIdx);
        setRoundIdx(1);
        setPhase('tense');
        setPhaseSeconds(5);
        return;
      }

      window.clearInterval(timer);
      setRunning(false);
      onComplete(cur.totalElapsed);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    running,
    roundsPerGroup,
    restDuration,
    chimeEnabled,
    vibrateEnabled,
    onComplete,
  ]);

  const handleSkipGroup = () => {
    playGentleChime(chimeEnabled);
    if (groupIdx < PMR_MUSCLE_GROUPS.length - 1) {
      const nextGroup = groupIdx + 1;
      pmrStateRef.current = {
        ...pmrStateRef.current,
        groupIdx: nextGroup,
        roundIdx: 1,
        phase: 'tense',
        phaseSeconds: 5,
      };
      setGroupIdx(nextGroup);
      setRoundIdx(1);
      setPhase('tense');
      setPhaseSeconds(5);
    } else {
      setRunning(false);
      onComplete(Math.max(1, pmrStateRef.current.totalElapsed));
    }
  };

  const phaseLabel =
    phase === 'tense'
      ? 'Căng nhẹ (5 giây)'
      : phase === 'release'
        ? 'Thả lỏng hoàn toàn (10 giây)'
        : 'Cảm nhận sự êm dịu';

  return (
    <div className="space-y-6">
      <SensoryControlsBar
        chimeEnabled={chimeEnabled}
        vibrateEnabled={vibrateEnabled}
        onToggleChime={onToggleChime}
        onToggleVibrate={onToggleVibrate}
        onStop={onStop}
      />

      {/* Version Picker */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={running}
          onClick={() => resetTimerState('quick')}
          className={`min-h-[44px] flex-1 rounded-xl border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${
            variant === 'quick'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
          }`}
        >
          Nhanh · 3 phút
        </button>
        <button
          type="button"
          disabled={running}
          onClick={() => resetTimerState('full')}
          className={`min-h-[44px] flex-1 rounded-xl border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${
            variant === 'full'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
          }`}
        >
          Đầy đủ · 10 phút
        </button>
      </div>

      {/* Gentle non-pain reminder */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
        <span>{PMR_SAFETY_REMINDER}</span>
      </div>

      {/* Active muscle group card */}
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center">
        <div className="font-mono-tabular text-xs text-[var(--text-muted)]">
          Nhóm cơ {groupIdx + 1} / {PMR_MUSCLE_GROUPS.length}
          {roundsPerGroup > 1 ? ` · Lượt ${roundIdx}/${roundsPerGroup}` : ''}
        </div>

        <h2 className="mt-2 font-serif-zen text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
          {currentGroup.name}
        </h2>

        <p
          className={`mx-auto mt-3 max-w-md leading-relaxed text-[var(--text-secondary)] ${
            minimalText ? 'text-lg' : 'text-sm sm:text-base'
          }`}
        >
          {minimalText ? currentGroup.shortCue : currentGroup.cue}
        </p>

        <div className="mt-6 inline-flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-8 py-4">
          <span className="text-xs font-medium text-[var(--accent-primary)]">
            {phaseLabel}
          </span>
          <span className="mt-1 font-mono-tabular text-4xl font-semibold text-[var(--text-primary)]">
            {phaseSeconds}s
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
        <button
          type="button"
          onClick={handleSkipGroup}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <SkipForward className="h-4 w-4" aria-hidden="true" />
          <span>Bỏ qua nhóm cơ này</span>
        </button>

        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          {running ? (
            <>
              <Pause className="h-4 w-4" aria-hidden="true" />
              <span>Tạm dừng</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{totalElapsed > 0 ? 'Tiếp tục' : 'Bắt đầu'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

// 4. TIPP (DBT) Card Guide
const TippRunner: React.FC<
  ExerciseRunnerProps & { getElapsedSeconds: () => number }
> = ({
  minimalText,
  chimeEnabled,
  vibrateEnabled,
  onToggleChime,
  onToggleVibrate,
  onStop,
  onComplete,
  getElapsedSeconds,
}) => {
  const [cardIdx, setCardIdx] = useState(0);
  const [moveSecsLeft, setMoveSecsLeft] = useState(90);
  const [moveRunning, setMoveRunning] = useState(false);
  const moveSecsRef = useRef(90);

  const card = TIPP_CARDS[cardIdx];

  useEffect(() => {
    if (!moveRunning) return;
    const timer = window.setInterval(() => {
      const next = moveSecsRef.current - 1;
      moveSecsRef.current = Math.max(0, next);
      setMoveSecsLeft(moveSecsRef.current);

      if (next <= 0) {
        window.clearInterval(timer);
        setMoveRunning(false);
        playGentleChime(chimeEnabled);
        triggerGentleVibrate(vibrateEnabled);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [moveRunning, chimeEnabled, vibrateEnabled]);

  const handleNext = () => {
    setMoveRunning(false);
    playGentleChime(chimeEnabled);
    triggerGentleVibrate(vibrateEnabled);
    if (cardIdx < TIPP_CARDS.length - 1) {
      setCardIdx((i) => i + 1);
    } else {
      onComplete(getElapsedSeconds());
    }
  };

  return (
    <div className="space-y-6">
      <SensoryControlsBar
        chimeEnabled={chimeEnabled}
        vibrateEnabled={vibrateEnabled}
        onToggleChime={onToggleChime}
        onToggleVibrate={onToggleVibrate}
        onStop={onStop}
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-[#9C8060]/45 bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
        <span>{TIPP_MEDICAL_WARNING}</span>
      </div>

      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 space-y-4">
        <div className="flex items-center justify-between text-xs">
          <span className="rounded-lg bg-[var(--accent-primary)]/12 px-2.5 py-1 font-medium text-[var(--accent-primary)]">
            {card.badge}
          </span>
          <span className="font-mono-tabular text-[var(--text-muted)]">
            Thẻ {cardIdx + 1} / {TIPP_CARDS.length}
          </span>
        </div>

        <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
          {minimalText ? card.shortTitle : card.title}
        </h2>

        <p
          className={`leading-relaxed text-[var(--text-secondary)] ${
            minimalText ? 'text-lg sm:text-xl' : 'text-base'
          }`}
        >
          {minimalText ? card.shortGuidance : card.guidance}
        </p>

        {card.medicalCaution && (
          <p className="text-xs text-[var(--text-muted)]">{card.medicalCaution}</p>
        )}

        {card.hasMovementTimer && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <span className="font-mono-tabular text-2xl font-semibold text-[var(--accent-primary)]">
              {formatClock(moveSecsLeft)}
            </span>
            <button
              type="button"
              onClick={() => {
                if (moveSecsLeft === 0) {
                  moveSecsRef.current = 90;
                  setMoveSecsLeft(90);
                }
                setMoveRunning((r) => !r);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
            >
              {moveRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tạm dừng</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đếm giờ 90 giây</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
        <button
          type="button"
          onClick={handleNext}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <SkipForward className="h-4 w-4" aria-hidden="true" />
          <span>Bỏ qua thẻ này</span>
        </button>

        <button
          type="button"
          onClick={handleNext}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>
            {cardIdx < TIPP_CARDS.length - 1 ? 'Sang bước tiếp theo' : 'Hoàn tất TIPP'}
          </span>
        </button>
      </div>
    </div>
  );
};

// 5. STOP (DBT) 4 Short Cards
const StopRunner: React.FC<
  ExerciseRunnerProps & { getElapsedSeconds: () => number }
> = ({
  minimalText,
  chimeEnabled,
  vibrateEnabled,
  onToggleChime,
  onToggleVibrate,
  onStop,
  onComplete,
  getElapsedSeconds,
}) => {
  const [cardIdx, setCardIdx] = useState(0);
  const card = STOP_CARDS[cardIdx];

  const handleNext = () => {
    playGentleChime(chimeEnabled);
    triggerGentleVibrate(vibrateEnabled);
    if (cardIdx < STOP_CARDS.length - 1) {
      setCardIdx((i) => i + 1);
    } else {
      onComplete(getElapsedSeconds());
    }
  };

  return (
    <div className="space-y-6">
      <SensoryControlsBar
        chimeEnabled={chimeEnabled}
        vibrateEnabled={vibrateEnabled}
        onToggleChime={onToggleChime}
        onToggleVibrate={onToggleVibrate}
        onStop={onStop}
      />

      {/* Step letter indicators */}
      <div className="grid grid-cols-4 gap-2">
        {STOP_CARDS.map((c, idx) => (
          <button
            key={c.letter}
            type="button"
            onClick={() => setCardIdx(idx)}
            className={`min-h-[44px] rounded-xl border font-serif-zen text-lg font-semibold transition-colors ${
              idx === cardIdx
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            {c.letter}
          </button>
        ))}
      </div>

      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 space-y-4">
        <div className="font-mono-tabular text-xs text-[var(--accent-primary)]">
          Bước {cardIdx + 1} / {STOP_CARDS.length}
        </div>
        <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
          {minimalText ? card.shortTitle : card.title}
        </h2>
        <p
          className={`leading-relaxed text-[var(--text-secondary)] ${
            minimalText ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
          }`}
        >
          {minimalText ? card.shortGuidance : card.guidance}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
        <button
          type="button"
          onClick={handleNext}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <SkipForward className="h-4 w-4" aria-hidden="true" />
          <span>Bỏ qua</span>
        </button>

        <button
          type="button"
          onClick={handleNext}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>
            {cardIdx < STOP_CARDS.length - 1 ? 'Tiếp theo' : 'Hoàn tất STOP'}
          </span>
        </button>
      </div>
    </div>
  );
};
