import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Cloud, Feather, Heart, Wind } from 'lucide-react';
import { NowClock } from '../../components/artwork/index.ts';
import { DhammapadaModal } from '../../components/dhammapada/DhammapadaModal.tsx';
import { getDailyDhammapadaVerse } from '../../data/dhammapada.ts';
import {
  MN10_CONTEMPLATIONS,
  MN10_ROTATION_INTERVAL_MS,
  getNextMn10Index,
} from '../../data/mn10Contemplations.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { notifyServiceWorkerWidgetRefresh } from '../../services/app/pwaWidgetService.ts';
import { listEmotionCheckIns } from '../../services/storage/therapyStorage.ts';
import { PRACTICE_EXERCISES } from '../mindful-practice/practiceEngine.ts';
import { HomeTodayWidgetCard } from './HomeTodayWidgetCard.tsx';
import {
  PracticeDockGrid,
  type PracticeVisualConfig,
} from './PracticeDockGrid.tsx';
import {
  HOME_MONK_ROTATION_INTERVAL_MS,
  formatLatestCheckInLine,
  getHomeDateMeta,
  getHomeMonkByIndex,
  getInitialHomeMonkIndex,
  getNextHomeMonkIndex,
  getTimeSlot,
  pickGreeting,
  resolveGreetingDate,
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
  const [latestCheckInLine, setLatestCheckInLine] = useState<string | null>(null);
  const [dhammapadaOpen, setDhammapadaOpen] = useState(false);
  const [mn10Index, setMn10Index] = useState(0);

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const [now, setNow] = useState(() => new Date());
  const [monkIndex, setMonkIndex] = useState(() =>
    getInitialHomeMonkIndex(new Date())
  );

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
          monkVisual={monkVisual}
          activeContemplation={activeContemplation}
          mn10Index={mn10Index}
          onAdvanceContemplation={handleAdvanceContemplation}
          prefersReduced={prefersReduced}
        />

        {/* 2. Thẻ tiêu điểm lớn "Điều nhỏ cho lúc này" (thẻ DUY NHẤT có nền khác) */}
        <section
          aria-labelledby="hero-focus-heading"
          style={staggerStyle(1)}
          className="animate-stagger-enter relative rounded-[20px] border border-sage/20 bg-[color-mix(in_srgb,var(--mist)_56%,var(--surface))] px-5 py-6 sm:rounded-[24px] sm:px-9 sm:py-9"
        >
          {/* Kinh Pháp Cú (hôm nay) đặt trên viền góc phải trên của thẻ */}
          <button
            type="button"
            onClick={() => setDhammapadaOpen(true)}
            aria-label="Kinh Pháp Cú (hôm nay) — mở bài kệ hôm nay"
            className="group absolute -top-[25px] right-3.5 z-20 flex cursor-pointer flex-col items-center rounded-xl px-2 py-0.5 text-center transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 sm:-top-[31px] sm:right-6"
          >
            <span className="font-script-zen whitespace-nowrap text-xl font-semibold leading-none text-[#DF5146] transition-colors group-hover:text-[#C83D32] dark:text-[#EE786E] dark:group-hover:text-[#F59289] sm:text-[1.45rem]">
              Kinh Pháp Cú
            </span>
            <span className="mt-[9px] whitespace-nowrap font-mono-tabular text-[10px] font-medium leading-none tracking-[0.06em] text-ink/85 underline-offset-2 transition-colors group-hover:text-ink group-hover:underline dark:text-ink-soft dark:group-hover:text-ink sm:mt-[10px] sm:text-[10.5px]">
              (hôm nay)
            </span>
          </button>

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="relative z-10 max-w-md">
              <p className="zen-label">Điều nhỏ cho lúc này</p>
              <h2
                id="hero-focus-heading"
                className="mt-1.5 font-serif-zen text-[1.85rem] font-medium text-ink sm:mt-2 sm:text-[2.25rem]"
              >
                Trở về hơi thở
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft sm:mt-2 sm:text-base">
                Một phút dừng lại giữa guồng quay.
              </p>
              <div className="mt-5 sm:mt-6">
                <Link
                  to={`/practice?exercise=${heroExercise.id}`}
                  className="zen-btn-primary text-sm"
                >
                  Thở cùng nhau
                </Link>
              </div>
            </div>

            {/* Right artwork slot: Real-time hand-drawn "Now" clock */}
            <div className="relative flex shrink-0 items-center justify-center self-center">
              <NowClock className="h-44 w-44 sm:h-56 sm:w-56 md:h-60 md:w-60" />
            </div>
          </div>
        </section>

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
            <h2 id="home-practice-heading" className="zen-label">
              Thực tập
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
          <h2 id="home-garden-heading" className="zen-label">
            Vườn Tâm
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

        {/* 6. Thẻ nhắc nhỏ cuối trang */}
        <section
          aria-label="Lời nhắc chánh niệm"
          style={staggerStyle(5)}
          className="animate-stagger-enter"
        >
          <div className="rounded-[24px] border border-hairline bg-surface px-6 py-7 sm:px-8">
            <p className="font-serif-zen text-2xl font-medium text-ink">
              Chánh Niệm - Tỉnh Giác
            </p>
            <p className="mt-1 font-serif-zen text-base italic text-ink-soft">
              (thở vào, thở ra)
            </p>
          </div>
        </section>
      </div>

      <DhammapadaModal
        open={dhammapadaOpen}
        verse={dailyVerse}
        dateLabel={`${dateMeta.solarLabel} ${dateMeta.lunarLabel}`}
        onClose={() => setDhammapadaOpen(false)}
      />
    </div>
  );
};
