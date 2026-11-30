import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cloud, Feather, Heart, Wind, type LucideIcon } from 'lucide-react';
import { NowClock, Seal } from '../../components/artwork/index.ts';
import { DhammapadaModal } from '../../components/dhammapada/DhammapadaModal.tsx';
import { getDailyDhammapadaVerse } from '../../data/dhammapada.ts';
import { listEmotionCheckIns } from '../../services/storage/therapyStorage.ts';
import { PRACTICE_EXERCISES } from '../mindful-practice/practiceEngine.ts';
import {
  formatLatestCheckInLine,
  getHomeDateMeta,
  getHomeGreetingByHour,
  getHomeMonkByHour,
} from './homeHelpers.ts';

const PRACTICE_VISUALS: Record<
  string,
  { icon: LucideIcon; tileClass: string }
> = {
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
  const [latestCheckInLine, setLatestCheckInLine] = useState<string | null>(null);
  const [dhammapadaOpen, setDhammapadaOpen] = useState(false);

  const now = useMemo(() => new Date(), []);
  const dateMeta = useMemo(() => getHomeDateMeta(now), [now]);
  const greeting = useMemo(() => getHomeGreetingByHour(now.getHours()), [now]);
  const monkVisual = useMemo(() => getHomeMonkByHour(now.getHours()), [now]);
  const dailyVerse = useMemo(() => getDailyDhammapadaVerse(now), [now]);

  const heroExercise = useMemo(
    () =>
      PRACTICE_EXERCISES.find((ex) => ex.id === 'breathing-space') ??
      PRACTICE_EXERCISES[0],
    []
  );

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
    <div className="relative overflow-x-clip pb-10 sm:pb-14">
      {/* Left-aligned main column within max-w-[960px] container */}
      <div className="relative z-10 max-w-[740px] space-y-10 sm:space-y-14">
        {/* 1. Lời chào theo giờ + Chú tiểu đồng hành + Kinh Pháp Cú mỗi ngày */}
        <header
          style={staggerStyle(0)}
          className="animate-stagger-enter flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-1 sm:flex-nowrap sm:gap-6"
        >
          <div className="flex min-w-[235px] flex-1 items-center gap-4 sm:gap-7">
            <div className="w-24 shrink-0 select-none sm:w-32 md:w-36">
              <img
                src={monkVisual.src}
                alt={monkVisual.alt}
                referrerPolicy="no-referrer"
                draggable={false}
                className="h-auto w-full object-contain transition-[filter] duration-300 dark:drop-shadow-[0_0_12px_rgba(237,230,216,0.14)]"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="zen-label flex flex-wrap items-baseline gap-x-1.5">
                <span>{dateMeta.solarLabel}</span>
                <span className="normal-case tracking-[0.04em]">
                  {dateMeta.lunarLabel}
                </span>
              </p>
              {dateMeta.buddhistEvent && (
                <p className="mt-1 text-[11px] italic text-ink-faint/70">
                  {dateMeta.buddhistEvent}
                </p>
              )}
              <h1 className="mt-2 font-serif-zen text-3xl font-medium tracking-tight text-ink sm:mt-2.5 sm:text-[3.1rem]">
                {greeting}
              </h1>
              <p className="mt-2 flex items-center gap-2.5 text-sm text-ink-soft sm:mt-2.5 sm:text-base">
                <Seal size="sm" />
                <span>Thở vào, thở ra.</span>
              </p>
            </div>
          </div>

          {/* Kinh Pháp Cú (đọc ngay) + Logo tách nền bên phải phần đầu */}
          <button
            type="button"
            onClick={() => setDhammapadaOpen(true)}
            aria-label="Kinh Pháp Cú (đọc ngay) — mở bài kệ hôm nay"
            className="group ml-auto flex shrink-0 cursor-pointer flex-col items-center rounded-2xl px-2 py-1 text-center transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
          >
            <span className="font-script-zen whitespace-nowrap text-xl font-bold leading-none text-[#DF5146] transition-colors group-hover:text-[#C83D32] dark:text-[#EE786E] dark:group-hover:text-[#F59289] sm:text-[1.45rem]">
              Kinh Pháp Cú
            </span>
            <span className="mt-0.5 self-end pr-0.5 font-mono-tabular text-[10px] font-medium tracking-[0.02em] text-ink-soft transition-colors group-hover:text-ink group-hover:underline underline-offset-2 sm:text-[10.5px]">
              (đọc ngay)
            </span>
            <img
              src="/assets/dhammapada/scroll-logo.png"
              alt="Cuộn Kinh Pháp Cú"
              draggable={false}
              className="mt-0.5 h-auto w-20 select-none object-contain transition-transform duration-200 group-hover:scale-[1.04] dark:brightness-125 dark:drop-shadow-[0_0_10px_rgba(226,130,114,0.20)] sm:w-24 md:w-[6.5rem]"
            />
          </button>
        </header>

        {/* 2. Thẻ tiêu điểm lớn "Điều nhỏ cho lúc này" (thẻ DUY NHẤT có nền khác) */}
        <section
          aria-labelledby="hero-focus-heading"
          style={staggerStyle(1)}
          className="animate-stagger-enter relative overflow-hidden rounded-[24px] border border-sage/20 bg-[color-mix(in_srgb,var(--mist)_56%,var(--surface))] px-6 py-7 sm:px-9 sm:py-9"
        >
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative z-10 max-w-md">
              <p className="zen-label">Điều nhỏ cho lúc này</p>
              <h2
                id="hero-focus-heading"
                className="mt-2 font-serif-zen text-3xl font-medium text-ink sm:text-[2.25rem]"
              >
                Trở về hơi thở
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft sm:text-base">
                Một phút dừng lại giữa guồng quay.
              </p>
              <div className="mt-6">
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
              <NowClock className="h-48 w-48 sm:h-56 sm:w-56 md:h-60 md:w-60" />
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

          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4 md:gap-4">
            {PRACTICE_EXERCISES.map((exercise) => {
              const visual = PRACTICE_VISUALS[exercise.id] ?? {
                icon: Wind,
                tileClass: 'bg-tint-breath',
              };
              const Icon = visual.icon;

              return (
                <Link
                  key={exercise.id}
                  to={`/practice?exercise=${exercise.id}`}
                  className={`group flex flex-col justify-between rounded-[20px] border border-hairline p-4 transition-colors hover:border-sage/35 sm:p-5 ${visual.tileClass}`}
                >
                  <Icon
                    className="h-5 w-5 text-sage-deep"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <div className="mt-5">
                    <span className="block font-serif-zen text-xl font-medium leading-snug text-ink">
                      {exercise.title}
                    </span>
                    <span className="mt-1.5 block font-mono-tabular text-xs text-ink-faint">
                      {exercise.durationMinutes} phút
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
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
          <div className="rounded-[24px] bg-surface px-6 py-7 sm:px-8">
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
