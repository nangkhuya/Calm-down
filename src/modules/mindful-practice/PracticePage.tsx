import React, { useEffect, useState } from 'react';
import { BookOpenText, ArrowLeft, Pause, Play, Square } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Enso, Seal } from '../../components/artwork/index.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { recordPracticeSession } from '../../services/storage/db.ts';
import {
  DAILY_MINDFULNESS_EXERCISES,
  DAILY_MINDFULNESS_SECTION,
  type DailyMindfulnessExercise,
} from '../../data/dailyMindfulness.ts';
import { DailyMindfulnessGuide } from './DailyMindfulnessGuide.tsx';
import { MindfulnessJournalCard } from './MindfulnessJournalCard.tsx';
import { PostSessionJournalPrompt } from './PostSessionJournalPrompt.tsx';
import { PracticeExerciseCard, type PracticeCardTone } from './PracticeExerciseCard.tsx';
import { getBreathingCycleTimings, getBreathingPhaseState } from './breathingCadence.ts';
import {
  formatPracticeTime,
  getActiveCue,
  PRACTICE_EXERCISES,
  type PracticeExercise,
} from './practiceEngine.ts';

type SessionStatus = 'intro' | 'running' | 'paused' | 'completed';

const GROUP_TONES: readonly PracticeCardTone[] = ['breath', 'body', 'emotion', 'thought'];

export const PracticePage: React.FC = () => {
  const { preferences } = usePreferences();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const exerciseParam = searchParams.get('exercise');
  const dailyParam = searchParams.get('daily');

  const [selected, setSelected] = useState<PracticeExercise | null>(() => {
    if (!exerciseParam) return null;
    return PRACTICE_EXERCISES.find((ex) => ex.id === exerciseParam) ?? null;
  });
  const [selectedDaily, setSelectedDaily] = useState<DailyMindfulnessExercise | null>(() => {
    if (!dailyParam) return null;
    return DAILY_MINDFULNESS_EXERCISES.find((ex) => ex.id === dailyParam) ?? null;
  });
  const [status, setStatus] = useState<SessionStatus>('intro');
  const [remainingSeconds, setRemainingSeconds] = useState(() => {
    if (!exerciseParam) return 0;
    const matched = PRACTICE_EXERCISES.find((ex) => ex.id === exerciseParam);
    return matched ? matched.durationSeconds : 0;
  });

  useMindfulnessBellDeferral('practice-guide', selected !== null || selectedDaily !== null);

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Sync deep-link ?exercise=<id> and ?daily=<id> with selected state (single source of truth)
  useEffect(() => {
    if (dailyParam) {
      const matchedDaily = DAILY_MINDFULNESS_EXERCISES.find((ex) => ex.id === dailyParam) ?? null;
      setSelected(null);
      setStatus('intro');
      setRemainingSeconds(0);
      setSelectedDaily(matchedDaily);
      return;
    }

    setSelectedDaily(null);
    if (!exerciseParam) {
      setSelected(null);
      setStatus('intro');
      setRemainingSeconds(0);
      return;
    }
    const matched = PRACTICE_EXERCISES.find((ex) => ex.id === exerciseParam);
    if (matched) {
      setSelected(matched);
      setRemainingSeconds(matched.durationSeconds);
      setStatus('intro');
    }
  }, [exerciseParam, dailyParam]);

  useEffect(() => {
    if (location.hash !== '#mindfulness-journal' || selected || selectedDaily) return;
    const timer = window.setTimeout(() => {
      document.getElementById('mindfulness-journal')?.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [location.hash, selected, selectedDaily, prefersReduced]);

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
    setSearchParams({ exercise: ex.id });
  };

  const handleSelectDailyExercise = (ex: DailyMindfulnessExercise) => {
    setSelected(null);
    setStatus('intro');
    setRemainingSeconds(0);
    setSelectedDaily(ex);
    setSearchParams({ daily: ex.id });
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
    setSearchParams({});
  };

  if (selectedDaily) {
    return (
      <DailyMindfulnessGuide
        exercise={selectedDaily}
        onBack={() => {
          setSelectedDaily(null);
          setSearchParams({});
        }}
      />
    );
  }

  if (!selected) {
    return (
      <div className="relative space-y-9 overflow-x-clip sm:space-y-12">
        <header className="relative z-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div className="zen-prose">
            <p className="zen-label">Thực tập chánh niệm</p>
            <h1 className="mt-1.5 font-serif-zen text-[2rem] font-medium text-ink sm:mt-2 sm:text-[2.65rem]">
              Thực tập chánh niệm
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft sm:mt-2.5 sm:text-base">
              Những bài tập ngắn từ 1 đến 3 phút để quay về với nhịp thở và sự có mặt nhẹ nhàng. Không chấm điểm, không áp lực hoàn thành.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              document.getElementById('mindfulness-journal')?.scrollIntoView({
                behavior: prefersReduced ? 'auto' : 'smooth',
                block: 'start',
              });
            }}
            className="zen-btn-glass min-h-[42px] shrink-0 px-3.5 py-2 text-xs font-medium text-ink-soft hover:text-ink sm:min-h-[40px]"
          >
            <BookOpenText className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
            <span>Nhật ký chánh niệm</span>
          </button>
        </header>

        <div className="relative z-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PRACTICE_EXERCISES.map((ex, index) => (
            <PracticeExerciseCard
              key={ex.id}
              durationLabel={`${ex.durationMinutes} phút`}
              title={ex.title}
              summary={ex.summary}
              tone={GROUP_TONES[index % GROUP_TONES.length]}
              onSelect={() => handleSelectExercise(ex)}
            />
          ))}
        </div>

        <section aria-labelledby="daily-mindfulness-heading" className="relative z-10 space-y-6 pt-2">
          <div className="zen-prose">
            <h2
              id="daily-mindfulness-heading"
              className="font-serif-zen text-2xl font-medium text-ink sm:text-3xl"
            >
              {DAILY_MINDFULNESS_SECTION.title}
            </h2>
            <p className="mt-2 text-base text-ink-soft">
              {DAILY_MINDFULNESS_SECTION.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DAILY_MINDFULNESS_EXERCISES.map((ex, index) => (
              <PracticeExerciseCard
                key={ex.id}
                durationLabel={ex.duration}
                title={ex.title}
                summary={ex.summary}
                headingAs="h3"
                tone={GROUP_TONES[index % GROUP_TONES.length]}
                onSelect={() => handleSelectDailyExercise(ex)}
              />
            ))}
          </div>

          <p className="zen-prose text-xs leading-relaxed text-ink-faint">
            {DAILY_MINDFULNESS_SECTION.disclaimer}
          </p>
        </section>

        <div className="relative z-10 pt-2">
          <MindfulnessJournalCard />
        </div>
      </div>
    );
  }

  const elapsed = selected.durationSeconds - remainingSeconds;
  const activeCue = getActiveCue(selected, elapsed);
  const timings = getBreathingCycleTimings(selected.breathingCycleSeconds);
  const phaseState = getBreathingPhaseState(
    elapsed,
    timings.inhaleSeconds,
    timings.exhaleSeconds
  );
  const progressRatio = selected.durationSeconds > 0 ? elapsed / selected.durationSeconds : 0;

  return (
    <div className="mx-auto max-w-[680px] space-y-6">
      <button
        type="button"
        onClick={handleBackToList}
        className="zen-btn-link px-1 text-sm text-ink-soft"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        <span>Chọn bài tập khác</span>
      </button>

      <section className="zen-card p-6 sm:p-10">
        {status === 'intro' && (
          <div className="space-y-6">
            <div>
              <p className="font-mono-tabular text-xs text-sage-deep">
                {selected.durationMinutes} phút · Thực hành ngoại tuyến
              </p>
              <h1 className="mt-2 font-serif-zen text-4xl font-medium text-ink">
                {selected.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-ink-soft">
                {selected.introduction}
              </p>
            </div>

            <div className="border-t border-hairline pt-5">
              <button type="button" onClick={handleStart} className="zen-btn-primary text-sm">
                <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Bắt đầu bài tập</span>
              </button>
            </div>
          </div>
        )}

        {(status === 'running' || status === 'paused') && (
          <div className="flex flex-col items-center space-y-8 py-4 text-center">
            <div>
              <h1 className="font-serif-zen text-3xl font-medium text-ink">{selected.title}</h1>
              <p className="mt-1 font-mono-tabular text-3xl font-normal tracking-wider text-sage-deep">
                {formatPracticeTime(remainingSeconds)}
              </p>
            </div>

            {/* Enso Breathing Frame (GPU transform: scale & opacity only) */}
            <div className="relative flex h-56 w-56 items-center justify-center">
              <Enso
                tone="sage"
                draw={status === 'running'}
                breathing
                breathingPhase={status === 'paused' ? 'paused' : phaseState.phase}
                cycleDurationSeconds={timings.totalSeconds}
                reducedMotion={prefersReduced}
                className="h-52 w-52"
              />
              <div className="absolute flex flex-col items-center px-4">
                <span className="font-serif-zen text-xl font-medium text-ink">
                  {status === 'paused' ? 'Đang tạm dừng' : phaseState.label}
                </span>
                {status === 'running' && (
                  <span className="mt-1 font-mono-tabular text-xs text-sage-deep">
                    {phaseState.phaseRemainingSeconds}s
                  </span>
                )}
              </div>
            </div>

            {/* Calm Kit Progress Bar */}
            <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-sand/40">
              <div
                className="h-full rounded-full bg-[var(--btn-primary-bg)] transition-all duration-700"
                style={{ width: `${Math.min(100, Math.round(progressRatio * 100))}%` }}
              />
            </div>

            {/* Guided Cue */}
            <div className="max-w-md space-y-1.5" aria-live="polite">
              <h2 className="font-serif-zen text-xl font-medium text-ink">{activeCue.title}</h2>
              <p className="text-sm leading-relaxed text-ink-soft">{activeCue.guidance}</p>
            </div>

            {/* Playback Controls */}
            <div className="flex items-center gap-3">
              {status === 'running' ? (
                <button
                  type="button"
                  onClick={() => setStatus('paused')}
                  className="zen-btn-secondary text-sm"
                >
                  <Pause className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Tạm dừng</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus('running')}
                  className="zen-btn-primary text-sm"
                >
                  <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Tiếp tục</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleStop}
                className="zen-btn-secondary text-sm text-ink-soft"
              >
                <Square className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Dừng lại</span>
              </button>
            </div>
          </div>
        )}

        {status === 'completed' && (
          <div className="space-y-6 py-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <Seal size="md" animate />
              <p className="font-serif-zen text-lg italic text-ink-soft">
                Một lần có mặt.
              </p>
            </div>

            <h1 className="font-serif-zen text-3xl font-medium text-ink">
              Đã khép lại bài thực tập
            </h1>
            <p className="mx-auto max-w-md text-base leading-relaxed text-ink-soft">
              {selected.completionMessage}
            </p>

            <PostSessionJournalPrompt
              exerciseId={selected.id}
              exerciseTitle={selected.title}
              durationLabel={`${selected.durationMinutes} phút`}
            />

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleStart}
                className="zen-btn-secondary text-sm"
              >
                Thực tập lại
              </button>
              <button
                type="button"
                onClick={handleBackToList}
                className="zen-btn-primary text-sm"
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
