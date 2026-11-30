import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cloud, Feather, Heart, Wind, type LucideIcon } from 'lucide-react';
import { BambooShadow, Cairn, Enso, MistHills } from '../../components/artwork/index.ts';
import { listEmotionCheckIns } from '../../services/storage/therapyStorage.ts';
import { PRACTICE_EXERCISES } from '../mindful-practice/practiceEngine.ts';
import {
  formatLatestCheckInLine,
  formatVietnameseDateLabel,
  getHomeGreetingByHour,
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

  const now = useMemo(() => new Date(), []);
  const dateLabel = useMemo(() => formatVietnameseDateLabel(now), [now]);
  const greeting = useMemo(() => getHomeGreetingByHour(now.getHours()), [now]);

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
      {/* Top-right subtle ink-wash bamboo shadow (leaves space on right on desktop) */}
      <BambooShadow className="absolute -right-4 -top-6 h-44 w-44 sm:h-60 sm:w-60 md:right-0 md:top-0 md:h-72 md:w-72" />

      {/* Bottom distant misty hills */}
      <MistHills className="absolute inset-x-0 bottom-0 h-28 sm:h-36" />

      {/* Left-aligned main column within max-w-[960px] container */}
      <div className="relative z-10 max-w-[740px] space-y-10 sm:space-y-14">
        {/* 1. Lời chào theo giờ */}
        <header
          style={staggerStyle(0)}
          className="animate-stagger-enter pt-1"
        >
          <p className="zen-label">{dateLabel}</p>
          <h1 className="mt-2.5 font-serif-zen text-4xl font-medium tracking-tight text-ink sm:text-[3.1rem]">
            {greeting}
          </h1>
          <p className="mt-2.5 text-base text-ink-soft">
            Thở vào, thở ra.
          </p>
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

            {/* Right artwork slot: Cairn over soft faint Enso, kept clear of text */}
            <div className="relative flex h-32 w-40 shrink-0 items-center justify-center self-end sm:h-36 sm:w-44 sm:self-center">
              <Enso
                tone="sage"
                className="absolute inset-0 scale-110 opacity-[0.16]"
              />
              <Cairn className="relative h-28 w-36 sm:h-32 sm:w-40" />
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
    </div>
  );
};
