import React from 'react';
import { ArrowRight } from 'lucide-react';
import { NowClock } from '../../components/artwork/index.ts';

interface HomeHeroFocusCardProps {
  onStartBreathing: () => void;
  style?: React.CSSProperties;
}

export const HomeHeroFocusCard: React.FC<HomeHeroFocusCardProps> = ({
  onStartBreathing,
  style,
}) => {
  return (
    <div style={style} className="animate-stagger-enter h-full">
      <section
        aria-labelledby="hero-focus-heading"
        className="relative flex h-full flex-col justify-center overflow-hidden rounded-[24px] border border-sage/25 bg-[color-mix(in_srgb,var(--mist)_64%,var(--surface))] px-5 py-5 shadow-[var(--card-shadow)] sm:rounded-[28px] sm:px-7 sm:py-6 lg:px-8 lg:py-7"
      >
        {/* Serene sunlit mountain & mist silhouette layer */}
        <svg
          viewBox="0 0 640 280"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none opacity-85 dark:opacity-55"
        >
          <defs>
            <radialGradient id="antamHeroSun" cx="78%" cy="28%" r="48%">
              <stop offset="0%" stopColor="#E69D5C" stopOpacity="0.46" />
              <stop offset="48%" stopColor="#E69D5C" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#E69D5C" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="antamRidgeFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--moss)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--mist)" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="antamRidgeNear" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--sage)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--sage)" stopOpacity="0.08" />
            </linearGradient>
          </defs>

          {/* Soft atmospheric dawn aura */}
          <rect width="640" height="280" fill="url(#antamHeroSun)" />

          {/* Warm sun / moon disc */}
          <circle cx="516" cy="64" r="24" fill="#E39753" fillOpacity="0.42" />

          {/* Distant layered mountain ridge */}
          <path
            d="M 190 280 C 260 220, 315 168, 378 158 C 430 150, 470 112, 526 116 C 574 120, 610 144, 640 162 L 640 280 Z"
            fill="url(#antamRidgeFar)"
          />

          {/* Closer gentle hillside */}
          <path
            d="M 140 280 C 228 242, 302 204, 386 206 C 460 208, 535 174, 640 198 L 640 280 Z"
            fill="url(#antamRidgeNear)"
          />
        </svg>

        {/* Balanced 2-column content + NowClock */}
        <div className="relative z-10 flex items-center justify-between gap-4 sm:gap-6">
          <div className="min-w-0 flex-1 max-w-[26rem]">
            <p className="zen-label">Điều nhỏ cho lúc này</p>

            <h2
              id="hero-focus-heading"
              className="mt-1.5 font-serif-zen text-[1.72rem] font-medium leading-[1.08] tracking-tight text-ink sm:mt-2 sm:text-[2.2rem] lg:text-[2.45rem]"
            >
              Trở về hơi thở
            </h2>

            <p className="mt-2 max-w-[26ch] text-[14.5px] leading-relaxed text-ink-soft sm:text-[15.5px]">
              Một phút dừng lại giữa guồng quay.
            </p>

            <div className="mt-4 sm:mt-5">
              <button
                type="button"
                onClick={onStartBreathing}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-[var(--btn-primary-bg)] px-5 py-2.5 text-sm font-medium text-[var(--btn-primary-text)] shadow-[0_8px_20px_-8px_rgba(32,50,38,0.42)] transition-[background-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-[var(--btn-primary-hover)] active:translate-y-0 active:scale-[0.98]"
              >
                <span>Bắt đầu ngay</span>
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="shrink-0">
            <div className="h-[104px] w-[104px] min-[400px]:h-[118px] min-[400px]:w-[118px] sm:h-[152px] sm:w-[152px] lg:h-[164px] lg:w-[164px]">
              <NowClock className="h-full w-full" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
