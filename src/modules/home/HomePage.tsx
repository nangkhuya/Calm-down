import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Cloud, Feather, Heart, Wind } from 'lucide-react';
import { GardenIcon, MeditationIcon, NowClock } from '../../components/artwork/index.ts';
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
import { listEmotionCheckIns } from '../../services/storage/therapyStorage.ts';
import { PRACTICE_EXERCISES } from '../mindful-practice/practiceEngine.ts';
import { HomeAvatarSwitcherModal } from './HomeAvatarSwitcherModal.tsx';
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
  BREATH_PULSE_REPEAT,
  HOME_MONK_ROTATION_INTERVAL_MS,
  formatLatestCheckInLine,
  getHomeDateMeta,
  getHomeLocalDateKey,
  getHomeMonkByIndex,
  getInitialHomeMonkIndex,
  getNextHomeMonkIndex,
  getTimeSlot,
  hasOpenedDailyDhammapadaToday,
  markBreathPulseClicked,
  markDailyDhammapadaOpenedToday,
  pickGreeting,
  resolveGreetingDate,
  shouldShowBreathPulse,
} from './homeHelpers.ts';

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
  return { ['--stagger-delay' as string]: `${step * 60}ms` };
}

export const HomePage: React.FC = () => {
  const { preferences } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const restoredHomeRef = useRef(consumeContinuitySection('home'));
  const restoredHome = restoredHomeRef.current;

  const [latestCheckInLine, setLatestCheckInLine] = useState<string | null>(null);
  const [dhammapadaOpen, setDhammapadaOpen] = useState(
    () => restoredHome?.dhammapadaOpen ?? false
  );
  const [showDailySutraHint, setShowDailySutraHint] = useState<boolean>(
    () => !hasOpenedDailyDhammapadaToday()
  );
  const [breathPulseActive, setBreathPulseActive] = useState<boolean>(
    () => shouldShowBreathPulse()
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
      setNow(new Date());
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
    setBreathPulseActive(shouldShowBreathPulse(now));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDateKey]);

  const handleActivateHeroBreathing = () => {
    const clickTime = new Date();
    setBreathPulseActive(false);
    markBreathPulseClicked(clickTime);
    navigate(`/practice?exercise=${heroExercise.id}`);
  };

  const handleHeroKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleActivateHeroBreathing();
    }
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
      })
      .catch(() => {
        if (!active) return;
        setLatestCheckInLine(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="relative overflow-x-clip pb-8 sm:pb-14">
      {/* Left-aligned main column within max-w-[980px] container */}
      <div className="relative z-10 max-w-[740px] space-y-8 sm:space-y-14">
        {/* 1. Lời chào theo giờ + Chú tiểu đồng hành (Widget 1) */}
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

        {/* 2. Thẻ tiêu điểm lớn "Điều nhỏ cho lúc này" (toàn bộ thẻ có thể bấm, có hiệu ứng thở lần đầu trong ngày) */}
        <div style={staggerStyle(1)} className="animate-stagger-enter">
          <section
            role="button"
            tabIndex={0}
            aria-label="Trở về hơi thở – Một phút dừng lại giữa guồng quay"
            onClick={handleActivateHeroBreathing}
            onKeyDown={handleHeroKeyDown}
            className={[
              'hero-focus-card relative cursor-pointer select-none overflow-hidden rounded-[20px] border border-sage/20 bg-[color-mix(in_srgb,var(--mist)_56%,var(--surface))] transition-[transform,background-color,border-color,box-shadow] duration-[120ms] hover:border-sage/35 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] sm:rounded-[24px]',
              breathPulseActive ? 'hero-focus-card--breath-active' : '',
              breathPulseActive && prefersReduced ? 'hero-focus-card--breath-static' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {breathPulseActive && !prefersReduced && (
              <span
                aria-hidden="true"
                className="hero-breath-glow"
                style={{
                  animationIterationCount:
                    BREATH_PULSE_REPEAT === Infinity ? 'infinite' : BREATH_PULSE_REPEAT,
                }}
              />
            )}

            <div className="hero-focus-grid">
              <div className="hero-focus-content">
                <p className="hero-focus-eyebrow zen-label">Điều nhỏ cho lúc này</p>

                <h2
                  id="hero-focus-heading"
                  className="hero-focus-title font-serif-zen font-medium text-ink"
                >
                  Trở về hơi thở
                </h2>

                <p className="hero-focus-desc text-ink-soft">
                  Một phút dừng lại giữa guồng quay.
                </p>
              </div>

              {/* Right artwork slot: Real-time hand-drawn "Now" clock */}
              <div className="hero-focus-clock-slot">
                <NowClock className="hero-focus-clock" />
              </div>
            </div>
          </section>
        </div>

        {/* 3. Hàng mời check-in */}
        <section
          aria-label="Check-in cảm xúc"
          style={staggerStyle(2)}
          className="animate-stagger-enter border-y border-hairline py-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-serif-zen text-2xl font-medium text-ink">
                Lòng bạn đang thế nào?
              </h2>
              {latestCheckInLine && (
                <p className="mt-1.5 text-xs text-ink-faint">
                  {latestCheckInLine}
                </p>
              )}
            </div>
            <Link
              to="/care/check-in"
              className="zen-btn-secondary w-fit shrink-0 text-sm"
            >
              Check-in 30 giây
            </Link>
          </div>
        </section>

        {/* 4. Nhóm "Thực tập" */}
        <section
          aria-labelledby="home-practice-heading"
          style={staggerStyle(3)}
          className="animate-stagger-enter space-y-4"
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
              className="zen-btn-link px-0 text-xs"
            >
              Xem tất cả thực tập
            </Link>
          </div>

          <PracticeDockGrid
            exercises={PRACTICE_EXERCISES}
            visuals={PRACTICE_VISUALS}
          />
        </section>

        {/* 5. "Vườn Tâm" */}
        <section
          aria-labelledby="home-garden-heading"
          style={staggerStyle(4)}
          className="animate-stagger-enter border-t border-hairline pt-6"
        >
          <h2
            id="home-garden-heading"
            className="zen-label inline-flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-[#7D1E2E] dark:text-[#DF7A84]"
          >
            <GardenIcon className="h-[19px] w-[19px] shrink-0" />
            <span>Vườn Tâm</span>
          </h2>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <p className="text-base text-ink-soft">
              Nơi cất giữ những khoảnh khắc của bạn.
            </p>
            <Link
              to="/care/check-in?tab=trends"
              className="zen-btn-link shrink-0 px-0 text-sm"
            >
              Xem xu hướng &amp; lịch sử
            </Link>
          </div>
        </section>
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
