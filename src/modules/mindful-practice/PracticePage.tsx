import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpenText, ArrowLeft, Pause, Play, Square, X } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Enso, MealIcon, MeditationIcon, Seal } from '../../components/artwork/index.ts';
import { HorizontalCardCarousel } from '../../components/layout/HorizontalCardCarousel.tsx';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useDeepReadingSurface } from '../../hooks/useReadingFocus.tsx';
import {
  consumeContinuitySection,
  useSaveContinuitySnapshot,
  useSystemRefreshPause,
  writeContinuitySection,
} from '../../services/app/activityContinuityService.ts';
import { recordPracticeSession } from '../../services/storage/db.ts';
import {
  DAILY_MINDFULNESS_EXERCISES,
  DAILY_MINDFULNESS_SECTION,
  type DailyMindfulnessExercise,
} from '../../data/dailyMindfulness.ts';
import { DailyMindfulnessGuide } from './DailyMindfulnessGuide.tsx';
import { MindfulnessJournalCard } from './MindfulnessJournalCard.tsx';
import { BodyContemplationSection } from './body-contemplation/BodyContemplationSection.tsx';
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

  const initialSnapshotRef = useRef(consumeContinuitySection('practice'));
  const restoredPractice = initialSnapshotRef.current;

  const [selected, setSelected] = useState<PracticeExercise | null>(() => {
    const id = restoredPractice?.exerciseId ?? exerciseParam;
    if (!id) return null;
    return PRACTICE_EXERCISES.find((ex) => ex.id === id) ?? null;
  });
  const [selectedDaily, setSelectedDaily] = useState<DailyMindfulnessExercise | null>(() => {
    const id = restoredPractice?.dailyId ?? dailyParam;
    if (!id) return null;
    return DAILY_MINDFULNESS_EXERCISES.find((ex) => ex.id === id) ?? null;
  });
  const [status, setStatus] = useState<SessionStatus>(() => {
    if (restoredPractice?.exerciseId && restoredPractice.status) {
      return restoredPractice.status;
    }
    return 'intro';
  });
  const [remainingSeconds, setRemainingSeconds] = useState(() => {
    if (restoredPractice?.exerciseId && typeof restoredPractice.remainingSeconds === 'number') {
      return restoredPractice.remainingSeconds;
    }
    if (!exerciseParam) return 0;
    const matched = PRACTICE_EXERCISES.find((ex) => ex.id === exerciseParam);
    return matched ? matched.durationSeconds : 0;
  });
  const skipFirstParamResetRef = useRef(
    Boolean(restoredPractice?.exerciseId || restoredPractice?.dailyId)
  );

  useMindfulnessBellDeferral('practice-guide', selected !== null || selectedDaily !== null);
  useDeepReadingSurface(
    'practice-session',
    selected !== null || selectedDaily !== null,
    selected?.title ?? selectedDaily?.title ?? 'Thực tập chánh niệm'
  );

  useSystemRefreshPause({
    isActive: () => selected !== null && status === 'running',
    onPause: () => setStatus('paused'),
    onResume: () => setStatus('running'),
  });

  useSaveContinuitySnapshot(() => {
    if (selectedDaily || !selected) return;
    writeContinuitySection('practice', {
      exerciseId: selected.id,
      status,
      remainingSeconds,
      dailyId: null,
    });
  });

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Sync deep-link ?exercise=<id> and ?daily=<id> with selected state (single source of truth)
  useEffect(() => {
    if (skipFirstParamResetRef.current) {
      skipFirstParamResetRef.current = false;
      return;
    }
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
  }, [exerciseParam, dailyParam, restoredPractice]);

  useEffect(() => {
    if (selected || selectedDaily) return;
    const targetId =
      location.hash === '#mindfulness-journal'
        ? 'mindfulness-journal'
        : location.hash === '#body-contemplation-32'
          ? 'body-contemplation-32'
          : null;
    if (!targetId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({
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

  useEffect(() => {
    if (!selected) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelected(null);
        setStatus('intro');
        setRemainingSeconds(0);
        setSearchParams({});
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selected, setSearchParams]);

  if (selectedDaily) {
    return (
      <DailyMindfulnessGuide
        exercise={selectedDaily}
        restoredSnapshot={restoredPractice?.dailyId === selectedDaily.id ? restoredPractice : null}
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
            <h1 className="font-serif-zen inline-flex items-center gap-2.5 text-[2rem] font-medium text-ink sm:text-[2.65rem]">
              <MeditationIcon className="h-7 w-7 shrink-0 text-sage-deep sm:h-8 sm:w-8" />
              <span>Thực tập chánh niệm</span>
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

        <div className="relative z-10">
          <HorizontalCardCarousel
            items={PRACTICE_EXERCISES.map((ex) => ({ ...ex, label: ex.title }))}
            ariaLabel="Danh sách bài thực tập chánh niệm — vuốt ngang để chuyển"
            dotsAriaLabel="Chọn bài thực tập"
            renderItem={(ex, index) => (
              <PracticeExerciseCard
                durationLabel={`${ex.durationMinutes} phút`}
                title={ex.title}
                summary={ex.summary}
                tone={GROUP_TONES[index % GROUP_TONES.length]}
                onSelect={() => handleSelectExercise(ex)}
              />
            )}
          />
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

          <HorizontalCardCarousel
            items={DAILY_MINDFULNESS_EXERCISES.map((ex) => ({ ...ex, label: ex.title }))}
            ariaLabel="Danh sách bài thực hành chánh niệm mỗi ngày — vuốt ngang để chuyển"
            dotsAriaLabel="Chọn bài thực hành mỗi ngày"
            renderItem={(ex, index) => (
              <PracticeExerciseCard
                durationLabel={ex.duration}
                title={ex.title}
                summary={ex.summary}
                headingAs="h3"
                tone={GROUP_TONES[index % GROUP_TONES.length]}
                icon={
                  ex.id === 'an' || ex.id === 'uong' ? (
                    <MealIcon className="h-5 w-5 shrink-0 text-sage-deep" />
                  ) : undefined
                }
                onSelect={() => handleSelectDailyExercise(ex)}
              />
            )}
          />

          <p className="zen-prose text-xs leading-relaxed text-ink-faint">
            {DAILY_MINDFULNESS_SECTION.disclaimer}
          </p>
        </section>

        <div className="relative z-10 pt-2">
          <MindfulnessJournalCard />
        </div>

        <div className="relative z-10 pt-1">
          <BodyContemplationSection />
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

  const modalBody = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={selected.title}
      onClick={(e) => {
        if (e.target === e.currentTarget && status !== 'running') {
          handleBackToList();
        }
      }}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
    >
      <section className="zen-card animate-view-enter flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[680px] flex-col overflow-hidden sm:max-h-[calc(100dvh-2.5rem)]">
        {/* Compact modal top bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-hairline/80 px-4 py-2.5 sm:px-6 sm:py-3">
          <button
            type="button"
            onClick={handleBackToList}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-mist/50 hover:text-ink sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Chọn bài tập khác</span>
          </button>

          <button
            type="button"
            onClick={handleBackToList}
            aria-label="Đóng bài tập thực hành"
            className="inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-mist/60 hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable inner body constrained safely within viewport */}
        <div className="zen-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-7 sm:py-6">
          {status === 'intro' && (
            <div className="space-y-4 sm:space-y-5">
              <div>
                <p className="font-mono-tabular text-xs text-sage-deep">
                  {selected.durationMinutes} phút · Thực hành ngoại tuyến
                </p>
                <h1 className="mt-1.5 font-serif-zen text-2xl font-medium text-ink sm:mt-2 sm:text-4xl">
                  {selected.title}
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-soft sm:mt-3.5 sm:text-base">
                  {selected.introduction}
                </p>
              </div>
            </div>
          )}

          {(status === 'running' || status === 'paused') && (
            <div className="flex flex-col items-center space-y-3 py-0.5 text-center sm:space-y-5 sm:py-1">
              <div>
                <h1 className="font-serif-zen text-xl font-medium text-ink sm:text-3xl">
                  {selected.title}
                </h1>
                <p className="mt-0.5 font-mono-tabular text-2xl font-normal tracking-wider text-sage-deep sm:mt-1 sm:text-3xl">
                  {formatPracticeTime(remainingSeconds)}
                </p>
              </div>

              {/* Enso Breathing Frame (GPU transform: scale & opacity only) */}
              <div className="relative flex h-36 w-36 items-center justify-center sm:h-48 sm:w-48">
                <Enso
                  tone="sage"
                  draw={status === 'running'}
                  breathing
                  breathingPhase={status === 'paused' ? 'paused' : phaseState.phase}
                  cycleDurationSeconds={timings.totalSeconds}
                  reducedMotion={prefersReduced}
                  className="h-34 w-34 sm:h-44 sm:w-44"
                />
                <div className="absolute flex flex-col items-center px-3">
                  <span className="font-serif-zen text-lg font-medium text-ink sm:text-xl">
                    {status === 'paused' ? 'Đang tạm dừng' : phaseState.label}
                  </span>
                  {status === 'running' && (
                    <span className="mt-0.5 font-mono-tabular text-xs text-sage-deep sm:mt-1">
                      {phaseState.phaseRemainingSeconds}s
                    </span>
                  )}
                </div>
              </div>

              {/* Calm Kit Progress Bar */}
              <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-sand/40 sm:h-2">
                <div
                  className="h-full rounded-full bg-[var(--btn-primary-bg)] transition-all duration-700"
                  style={{ width: `${Math.min(100, Math.round(progressRatio * 100))}%` }}
                />
              </div>

              {/* Guided Cue */}
              <div className="max-w-md space-y-1 px-1" aria-live="polite">
                <h2 className="font-serif-zen text-lg font-medium text-ink sm:text-xl">
                  {activeCue.title}
                </h2>
                <p className="text-xs leading-relaxed text-ink-soft sm:text-sm">
                  {activeCue.guidance}
                </p>
              </div>
            </div>
          )}

          {status === 'completed' && (
            <div className="space-y-4 py-1 text-center sm:space-y-5 sm:py-2">
              <div className="flex flex-col items-center gap-2">
                <Seal size="sm" animate />
                <p className="font-serif-zen text-base italic text-ink-soft sm:text-lg">
                  Một lần có mặt.
                </p>
              </div>

              <h1 className="font-serif-zen text-2xl font-medium text-ink sm:text-3xl">
                Đã khép lại bài thực tập
              </h1>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-soft sm:text-base">
                {selected.completionMessage}
              </p>

              <PostSessionJournalPrompt
                exerciseId={selected.id}
                exerciseTitle={selected.title}
                durationLabel={`${selected.durationMinutes} phút`}
              />
            </div>
          )}
        </div>

        {/* Pinned Bottom Action Bar */}
        <div className="shrink-0 border-t border-hairline/80 bg-surface/95 px-4 py-2.5 sm:px-7 sm:py-3.5">
          {status === 'intro' && (
            <div className="flex items-center justify-end sm:justify-start">
              <button
                type="button"
                onClick={handleStart}
                className="zen-btn-primary min-h-[44px] w-full px-6 text-sm sm:w-auto"
              >
                <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Bắt đầu bài tập</span>
              </button>
            </div>
          )}

          {(status === 'running' || status === 'paused') && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              {status === 'running' ? (
                <button
                  type="button"
                  onClick={() => setStatus('paused')}
                  className="zen-btn-secondary !min-h-[42px] px-4 text-xs sm:text-sm"
                >
                  <Pause className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Tạm dừng</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus('running')}
                  className="zen-btn-primary !min-h-[42px] px-4 text-xs sm:text-sm"
                >
                  <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Tiếp tục</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleStop}
                className="zen-btn-secondary !min-h-[42px] px-4 text-xs text-ink-soft sm:text-sm"
              >
                <Square className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Dừng lại</span>
              </button>
            </div>
          )}

          {status === 'completed' && (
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
                onClick={handleBackToList}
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

  return typeof document !== 'undefined' ? createPortal(modalBody, document.body) : modalBody;
};
