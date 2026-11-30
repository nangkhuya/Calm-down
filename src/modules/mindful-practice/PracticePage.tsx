import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Pause, Play, Square } from 'lucide-react';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { recordPracticeSession } from '../../services/storage/db.ts';
import {
  DAILY_MINDFULNESS_EXERCISES,
  DAILY_MINDFULNESS_SECTION,
  type DailyMindfulnessExercise,
} from '../../data/dailyMindfulness.ts';
import { DailyMindfulnessGuide } from './DailyMindfulnessGuide.tsx';
import { PracticeExerciseCard } from './PracticeExerciseCard.tsx';
import {
  formatPracticeTime,
  getActiveCue,
  getBreathingPhaseLabel,
  PRACTICE_EXERCISES,
  type PracticeExercise,
} from './practiceEngine.ts';

type SessionStatus = 'intro' | 'running' | 'paused' | 'completed';

export const PracticePage: React.FC = () => {
  const { preferences } = usePreferences();
  const [selected, setSelected] = useState<PracticeExercise | null>(null);
  const [selectedDaily, setSelectedDaily] = useState<DailyMindfulnessExercise | null>(null);
  const [status, setStatus] = useState<SessionStatus>('intro');
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  useMindfulnessBellDeferral('practice-guide', selected !== null || selectedDaily !== null);

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (status !== 'running' || !selected) return;

    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setStatus('completed');
          void recordPracticeSession(selected.id, selected.durationSeconds);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [status, selected]);

  const handleSelectExercise = (ex: PracticeExercise) => {
    setSelectedDaily(null);
    setSelected(ex);
    setRemainingSeconds(ex.durationSeconds);
    setStatus('intro');
  };

  const handleSelectDailyExercise = (ex: DailyMindfulnessExercise) => {
    setSelected(null);
    setStatus('intro');
    setRemainingSeconds(0);
    setSelectedDaily(ex);
  };

  const handleStart = () => {
    if (!selected) return;
    setRemainingSeconds(selected.durationSeconds);
    setStatus('running');
  };

  const handleStop = () => {
    if (!selected) return;
    setStatus('intro');
    setRemainingSeconds(selected.durationSeconds);
  };

  const handleBackToList = () => {
    setSelected(null);
    setStatus('intro');
    setRemainingSeconds(0);
  };

  if (selectedDaily) {
    return (
      <DailyMindfulnessGuide
        exercise={selectedDaily}
        onBack={() => setSelectedDaily(null)}
      />
    );
  }

  if (!selected) {
    return (
      <div className="space-y-10">
        <header className="max-w-2xl">
          <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
            Thực tập chánh niệm
          </h1>
          <p className="mt-2 text-base text-[var(--text-secondary)]">
            Những bài tập ngắn từ 1 đến 3 phút để quay về với nhịp thở và sự có mặt nhẹ nhàng. Không chấm điểm, không áp lực hoàn thành.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PRACTICE_EXERCISES.map((ex) => (
            <PracticeExerciseCard
              key={ex.id}
              durationLabel={`${ex.durationMinutes} phút`}
              title={ex.title}
              summary={ex.summary}
              onSelect={() => handleSelectExercise(ex)}
            />
          ))}
        </div>

        <section aria-labelledby="daily-mindfulness-heading" className="space-y-6 pt-2">
          <div className="max-w-2xl">
            <h2
              id="daily-mindfulness-heading"
              className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]"
            >
              {DAILY_MINDFULNESS_SECTION.title}
            </h2>
            <p className="mt-2 text-base text-[var(--text-secondary)]">
              {DAILY_MINDFULNESS_SECTION.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DAILY_MINDFULNESS_EXERCISES.map((ex) => (
              <PracticeExerciseCard
                key={ex.id}
                durationLabel={ex.duration}
                title={ex.title}
                summary={ex.summary}
                headingAs="h3"
                onSelect={() => handleSelectDailyExercise(ex)}
              />
            ))}
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            {DAILY_MINDFULNESS_SECTION.disclaimer}
          </p>
        </section>
      </div>
    );
  }

  const elapsed = selected.durationSeconds - remainingSeconds;
  const activeCue = getActiveCue(selected, elapsed);
  const breathingLabel = getBreathingPhaseLabel(elapsed, selected.breathingCycleSeconds);
  const progressRatio = selected.durationSeconds > 0 ? elapsed / selected.durationSeconds : 0;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <button
        type="button"
        onClick={handleBackToList}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Chọn bài tập khác</span>
      </button>

      <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-10">
        {status === 'intro' && (
          <div className="space-y-6">
            <div>
              <p className="font-mono-tabular text-xs text-[var(--accent-primary)]">
                {selected.durationMinutes} phút · Thực hành ngoại tuyến
              </p>
              <h1 className="mt-2 font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
                {selected.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
                {selected.introduction}
              </p>
            </div>

            <div className="border-t border-[var(--border-hairline)] pt-5">
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Bắt đầu bài tập</span>
              </button>
            </div>
          </div>
        )}

        {(status === 'running' || status === 'paused') && (
          <div className="flex flex-col items-center space-y-8 py-4 text-center">
            <div>
              <h1 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
                {selected.title}
              </h1>
              <p className="mt-1 font-mono-tabular text-3xl font-normal tracking-wider text-[var(--accent-primary)]">
                {formatPracticeTime(remainingSeconds)}
              </p>
            </div>

            {/* Gentle Breathing Circle */}
            <div className="relative flex h-52 w-52 items-center justify-center">
              <motion.div
                animate={
                  status === 'running' && !prefersReduced
                    ? {
                        scale: [0.82, 1.12, 0.82],
                        opacity: [0.55, 0.85, 0.55],
                      }
                    : { scale: 0.95, opacity: 0.7 }
                }
                transition={
                  status === 'running' && !prefersReduced
                    ? {
                        duration: selected.breathingCycleSeconds,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                    : { duration: 0.3 }
                }
                className="h-40 w-40 rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15"
              />
              <div className="absolute flex flex-col items-center px-4">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {status === 'paused' ? 'Đang tạm dừng' : breathingLabel}
                </span>
              </div>
            </div>

            {/* Subtle Linear Progress */}
            <div className="h-1 w-full max-w-xs overflow-hidden rounded-full bg-[var(--bg-canvas)]">
              <div
                className="h-full bg-[var(--accent-primary)] transition-all duration-700"
                style={{ width: `${Math.min(100, Math.round(progressRatio * 100))}%` }}
              />
            </div>

            {/* Guided Cue */}
            <div className="max-w-md space-y-1.5" aria-live="polite">
              <h2 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                {activeCue.title}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {activeCue.guidance}
              </p>
            </div>

            {/* Playback Controls */}
            <div className="flex items-center gap-3">
              {status === 'running' ? (
                <button
                  type="button"
                  onClick={() => setStatus('paused')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Tạm dừng</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus('running')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Tiếp tục</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleStop}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dừng lại</span>
              </button>
            </div>
          </div>
        )}

        {status === 'completed' && (
          <div className="space-y-6 py-6 text-center">
            <h1 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
              Đã khép lại bài thực tập
            </h1>
            <p className="mx-auto max-w-md text-base leading-relaxed text-[var(--text-secondary)]">
              {selected.completionMessage}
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
                onClick={handleBackToList}
                className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Quay lại danh sách
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
