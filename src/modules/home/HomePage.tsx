import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Cloud, Feather, Heart, Wind } from 'lucide-react';
import { MeditationIcon } from '../../components/artwork/index.ts';
import { DhammapadaModal } from '../../components/dhammapada/DhammapadaModal.tsx';
import { getDailyDhammapadaVerse } from '../../data/dhammapada.ts';
import {
  MN10_CONTEMPLATIONS,
  MN10_ROTATION_INTERVAL_MS,
  getNextMn10Index,
} from '../../data/mn10Contemplations.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  consumeContinuitySection,
  useSaveContinuitySnapshot,
  writeContinuitySection,
} from '../../services/app/activityContinuityService.ts';
import { notifyServiceWorkerWidgetRefresh } from '../../services/app/pwaWidgetService.ts';
import {
  listEmotionCheckIns,
  saveEmotionCheckIn,
  updateEmotionCheckIn,
} from '../../services/storage/therapyStorage.ts';
import { PRACTICE_EXERCISES } from '../mindful-practice/practiceEngine.ts';
import { loadMindGardenState } from '../self-care/mind-garden/gardenStorage.ts';
import { HomeAvatarSwitcherModal } from './HomeAvatarSwitcherModal.tsx';
import { HomeGardenSummaryCard } from './HomeGardenSummaryCard.tsx';
import { HomeHeroFocusCard } from './HomeHeroFocusCard.tsx';
import { HomeMoodCard } from './HomeMoodCard.tsx';
import { HomeTodayWidgetCard } from './HomeTodayWidgetCard.tsx';
import {
  PracticeDockGrid,
  type PracticeVisualConfig,
} from './PracticeDockGrid.tsx';
import {
  HOME_AVATAR_UPDATED_EVENT,
  readHomeAvatarState,
  resolveActiveHomeVisual,
  switchHomeAvatarDisplayMode,
  writeHomeAvatarState,
  type HomeAvatarDisplayMode,
  type HomeAvatarPreferenceState,
} from './homeAvatarStorage.ts';
import {
  HOME_MONK_ROTATION_INTERVAL_MS,
  formatLatestCheckInLine,
  getHomeDateMeta,
  getHomeLocalDateKey,
  getHomeMonkByIndex,
  getInitialHomeMonkIndex,
  getNextHomeMonkIndex,
  getTimeSlot,
  hasOpenedDailyDhammapadaToday,
  markDailyDhammapadaOpenedToday,
  pickGreeting,
  resolveGreetingDate,
  summarizeMindGardenForHome,
} from './homeHelpers.ts';
import {
  getQuickMoodById,
  inferTodayQuickMood,
  type QuickMoodId,
} from './homeMoodQuickOptions.ts';

const PRACTICE_VISUALS: Record<string, PracticeVisualConfig> = {
  'breathing-space': {
    icon: Wind,
    tileClass: 'bg-tint-breath',
  },
  'body-awareness': {
    icon: Feather,
    tileClass: 'bg-tint-body',
  },
  'name-the-feeling': {
    icon: Heart,
    tileClass: 'bg-tint-emotion',
  },
  'let-thoughts-pass': {
    icon: Cloud,
    tileClass: 'bg-tint-thought',
  },
};

function staggerStyle(step: number): React.CSSProperties {
  return { ['--stagger-delay' as string]: `${step * 55}ms` };
}

export const HomePage: React.FC = () => {
  const { preferences } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const restoredHomeRef = useRef(consumeContinuitySection('home'));
  const restoredHome = restoredHomeRef.current;

  const [latestCheckInLine, setLatestCheckInLine] = useState<string | null>(null);
  const [selectedMoodId, setSelectedMoodId] = useState<QuickMoodId | null>(null);
  const [savingMood, setSavingMood] = useState(false);
  const [justSavedFeedback, setJustSavedFeedback] = useState<string | null>(null);
  const activeQuickCheckInIdRef = useRef<string | null>(null);
  const savedFeedbackTimerRef = useRef<number | null>(null);

  const [gardenSummary, setGardenSummary] = useState(() =>
    summarizeMindGardenForHome(loadMindGardenState().plots)
  );

  const [dhammapadaOpen, setDhammapadaOpen] = useState(
    () => restoredHome?.dhammapadaOpen ?? false
  );
  const [showDailySutraHint, setShowDailySutraHint] = useState<boolean>(
    () => !hasOpenedDailyDhammapadaToday()
  );
  const [mn10Index, setMn10Index] = useState(() => restoredHome?.mn10Index ?? 0);

  useSaveContinuitySnapshot(() => {
    writeContinuitySection('home', {
      dhammapadaOpen,
      mn10Index,
    });
  });

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const [now, setNow] = useState(() => new Date());
  const [monkIndex, setMonkIndex] = useState(() =>
    getInitialHomeMonkIndex(new Date())
  );
  const [avatarState, setAvatarState] = useState<HomeAvatarPreferenceState>(() =>
    readHomeAvatarState()
  );
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  const dateMeta = useMemo(() => getHomeDateMeta(now), [now]);
  const greetingDate = useMemo(
    () => resolveGreetingDate(now, location.search),
    [now, location.search]
  );
  const greetingSlot = useMemo(() => getTimeSlot(greetingDate), [greetingDate]);
  const greetingDayKey = `${greetingDate.getFullYear()}-${greetingDate.getMonth()}-${greetingDate.getDate()}`;
  const greeting = useMemo(
    () => pickGreeting(greetingSlot, greetingDate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [greetingSlot, greetingDayKey]
  );
  const monkVisual = useMemo(() => getHomeMonkByIndex(monkIndex), [monkIndex]);
  const activeHomeVisual = useMemo(
    () => resolveActiveHomeVisual(avatarState, monkVisual),
    [avatarState, monkVisual]
  );
  const dailyVerse = useMemo(() => getDailyDhammapadaVerse(now), [now]);
  const activeContemplation =
    MN10_CONTEMPLATIONS[mn10Index] ?? MN10_CONTEMPLATIONS[0];

  const heroExercise = useMemo(
    () =>
      PRACTICE_EXERCISES.find((ex) => ex.id === 'breathing-space') ??
      PRACTICE_EXERCISES[0],
    []
  );

  useEffect(() => {
    const syncNow = () => {
      const nextNow = new Date();
      setNow(nextNow);
      setGardenSummary(summarizeMindGardenForHome(loadMindGardenState(nextNow.getTime()).plots));
    };
    const interval = window.setInterval(syncNow, 60_000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (savedFeedbackTimerRef.current !== null) {
        window.clearTimeout(savedFeedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMonkIndex((prev) => getNextHomeMonkIndex(prev));
    }, HOME_MONK_ROTATION_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [monkIndex]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMn10Index((prev) => getNextMn10Index(prev));
    }, MN10_ROTATION_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [mn10Index]);

  const currentDateKey = getHomeLocalDateKey(now);
  useEffect(() => {
    setShowDailySutraHint(!hasOpenedDailyDhammapadaToday(now));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDateKey]);

  const handleActivateHeroBreathing = () => {
    navigate(`/practice?exercise=${heroExercise.id}`);
  };

  const handleOpenDailySutra = () => {
    markDailyDhammapadaOpenedToday(now);
    setShowDailySutraHint(false);
    setDhammapadaOpen(true);
  };

  useEffect(() => {
    const syncAvatarState = () => {
      setAvatarState(readHomeAvatarState());
    };
    window.addEventListener(HOME_AVATAR_UPDATED_EVENT, syncAvatarState);
    window.addEventListener('storage', syncAvatarState);
    return () => {
      window.removeEventListener(HOME_AVATAR_UPDATED_EVENT, syncAvatarState);
      window.removeEventListener('storage', syncAvatarState);
    };
  }, []);

  const handleSelectAvatarMode = (nextMode: HomeAvatarDisplayMode) => {
    const nextState = writeHomeAvatarState(
      switchHomeAvatarDisplayMode(avatarState, nextMode)
    );
    setAvatarState(nextState);
  };

  const handleAdvanceContemplation = () => {
    setMn10Index((prev) => {
      const next = getNextMn10Index(prev);
      notifyServiceWorkerWidgetRefresh(next);
      return next;
    });
  };

  useEffect(() => {
    let active = true;
    void listEmotionCheckIns()
      .then((entries) => {
        if (!active) return;
        const latest = entries[0];
        setLatestCheckInLine(formatLatestCheckInLine(latest));
        setSelectedMoodId(inferTodayQuickMood(latest));
      })
      .catch(() => {
        if (!active) return;
        setLatestCheckInLine(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectQuickMood = async (moodId: QuickMoodId) => {
    if (savingMood) return;
    const option = getQuickMoodById(moodId);
    setSelectedMoodId(moodId);
    setSavingMood(true);

    try {
      const payload = {
        emotions: [option.emotionId],
        intensity: option.intensity,
        contexts: [],
        sleepHours: 7,
        sleepQuality: 3,
        mode: 'simple' as const,
      };

      const existingId = activeQuickCheckInIdRef.current;
      const savedEntry = existingId
        ? (await updateEmotionCheckIn(existingId, payload)) ??
          (await saveEmotionCheckIn(payload))
        : await saveEmotionCheckIn(payload);

      activeQuickCheckInIdRef.current = savedEntry.id;
      setLatestCheckInLine(formatLatestCheckInLine(savedEntry));
      setJustSavedFeedback(`Đã ghi nhận · ${option.feedback}`);

      if (savedFeedbackTimerRef.current !== null) {
        window.clearTimeout(savedFeedbackTimerRef.current);
      }
      savedFeedbackTimerRef.current = window.setTimeout(() => {
        setJustSavedFeedback(null);
        savedFeedbackTimerRef.current = null;
      }, 3600);
    } catch {
      setJustSavedFeedback(option.feedback);
    } finally {
      setSavingMood(false);
    }
  };

  return (
    <div className="relative overflow-x-clip pb-8 sm:pb-12">
      <div className="relative z-10 space-y-6 sm:space-y-8 lg:space-y-9">
        {/* 1. Lời chào theo giờ + Chú tiểu đồng hành + Câu quán niệm MN 10 */}
        <HomeTodayWidgetCard
          variant="hero"
          style={staggerStyle(0)}
          dateMeta={dateMeta}
          greeting={greeting}
          monkVisual={activeHomeVisual}
          isCustomAvatar={activeHomeVisual.kind === 'custom'}
          onOpenAvatarOptions={() => setAvatarModalOpen(true)}
          activeContemplation={activeContemplation}
          mn10Index={mn10Index}
          onAdvanceContemplation={handleAdvanceContemplation}
          onOpenDailySutra={handleOpenDailySutra}
          showDailySutraHint={showDailySutraHint}
          prefersReduced={prefersReduced}
        />

        {/* Responsive Bento Canvas:
            - Mobile / Tablet: Hero Focus -> Practice Dock -> Mood Card -> Vườn Tâm
            - Desktop (lg+): Row 1 [Hero Focus (7 cols) + Mood Card (5 cols)] -> Row 2 [Practice Dock (12 cols)] -> Row 3 [Vườn Tâm (12 cols)]
        */}
        <div className="grid grid-cols-1 gap-6 sm:gap-7 lg:grid-cols-12 lg:items-stretch lg:gap-7">
          {/* 2. Thẻ tiêu điểm chính "Điều nhỏ cho lúc này" */}
          <div className="order-1 lg:order-1 lg:col-span-7">
            <HomeHeroFocusCard
              style={staggerStyle(1)}
              date={greetingDate}
              onStartBreathing={handleActivateHeroBreathing}
            />
          </div>

          {/* 3. Nhóm "Thực tập" (4 thẻ nhanh) */}
          <section
            aria-labelledby="home-practice-heading"
            style={staggerStyle(2)}
            className="animate-stagger-enter order-2 space-y-3.5 lg:order-3 lg:col-span-12"
          >
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="home-practice-heading"
                className="zen-label inline-flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-[#7D1E2E] dark:text-[#DF7A84]"
              >
                <MeditationIcon className="h-[19px] w-[19px] shrink-0" />
                <span>Thực tập</span>
              </h2>
              <Link
                to="/practice"
                className="zen-btn-link whitespace-nowrap px-0 text-xs sm:text-[13px]"
              >
                Xem tất cả thực tập
              </Link>
            </div>

            <PracticeDockGrid
              exercises={PRACTICE_EXERCISES}
              visuals={PRACTICE_VISUALS}
            />
          </section>

          {/* 4. Thẻ tương tác cảm xúc "Lòng bạn hôm nay thế nào?" */}
          <div className="order-3 lg:order-2 lg:col-span-5">
            <HomeMoodCard
              style={staggerStyle(3)}
              selectedMoodId={selectedMoodId}
              justSavedFeedback={justSavedFeedback}
              latestCheckInLine={latestCheckInLine}
              isSaving={savingMood}
              onSelectMood={(id) => void handleSelectQuickMood(id)}
            />
          </div>

          {/* 5. Thẻ tóm tắt Vườn Tâm */}
          <div className="order-4 lg:order-4 lg:col-span-12">
            <HomeGardenSummaryCard
              style={staggerStyle(4)}
              summary={gardenSummary}
            />
          </div>
        </div>
      </div>

      <DhammapadaModal
        open={dhammapadaOpen}
        verse={dailyVerse}
        dateLabel={`${dateMeta.solarLabel} ${dateMeta.lunarLabel}`}
        onClose={() => setDhammapadaOpen(false)}
      />

      <HomeAvatarSwitcherModal
        open={avatarModalOpen}
        avatarState={avatarState}
        monkPreview={monkVisual}
        onSelectMode={handleSelectAvatarMode}
        onClose={() => setAvatarModalOpen(false)}
      />
    </div>
  );
};
