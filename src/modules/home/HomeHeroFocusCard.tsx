import React, { useId } from 'react';
import { ArrowRight } from 'lucide-react';
import { NowClock } from '../../components/artwork/index.ts';
import { getHeroSkyPhase, type HeroSkyPhase } from './homeHelpers.ts';

interface HomeHeroFocusCardProps {
  onStartBreathing: () => void;
  date?: Date;
  style?: React.CSSProperties;
}

const FOUR_POINT_STAR_PATH =
  'M 0 -6 Q 1 -1 6 0 Q 1 1 0 6 Q -1 1 -6 0 Q -1 -1 0 -6 Z';

export const HomeHeroFocusCard: React.FC<HomeHeroFocusCardProps> = ({
  onStartBreathing,
  date,
  style,
}) => {
  const uid = useId().replace(/:/g, '');
  const skyPhase: HeroSkyPhase = getHeroSkyPhase(date);

  const ids = {
    morningAura: `heroMorningAura-${uid}`,
    noonAura: `heroNoonAura-${uid}`,
    sunsetSky: `heroSunsetSky-${uid}`,
    sunsetDisc: `heroSunsetDisc-${uid}`,
    nightSky: `heroNightSky-${uid}`,
    moonHalo: `heroMoonHalo-${uid}`,
    moonMask: `heroMoonMask-${uid}`,
    ridgeFar: `heroRidgeFar-${uid}`,
    ridgeNear: `heroRidgeNear-${uid}`,
  };

  const farRidgeTopColor =
    skyPhase === 'sunset'
      ? 'var(--tea)'
      : skyPhase === 'night'
        ? 'var(--sage-deep)'
        : 'var(--moss)';

  const nearRidgeColor =
    skyPhase === 'sunset'
      ? 'var(--tea-deep)'
      : skyPhase === 'night'
        ? 'var(--sage-deep)'
        : 'var(--sage)';

  return (
    <div style={style} className="animate-stagger-enter h-full">
      <section
        aria-labelledby="hero-focus-heading"
        data-sky-phase={skyPhase}
        className="relative flex h-full flex-col justify-center overflow-hidden rounded-[24px] border border-sage/25 bg-[color-mix(in_srgb,var(--mist)_64%,var(--surface))] px-5 py-5 shadow-[var(--card-shadow)] sm:rounded-[28px] sm:px-7 sm:py-6 lg:px-8 lg:py-7"
      >
        {/* Time-of-day atmospheric mountain & sky landscape */}
        <svg
          viewBox="0 0 640 280"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none opacity-90 dark:opacity-80"
        >
          <defs>
            {/* Morning (Sáng): warm dawn glow rising behind peaks */}
            <radialGradient id={ids.morningAura} cx="66%" cy="52%" r="48%">
              <stop offset="0%" stopColor="#F0AC65" stopOpacity="0.52" />
              <stop offset="48%" stopColor="#E69D5C" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#E69D5C" stopOpacity="0" />
            </radialGradient>

            {/* Noon (Trưa): bright clear sky sun radiance */}
            <radialGradient id={ids.noonAura} cx="63%" cy="22%" r="50%">
              <stop offset="0%" stopColor="#F2C46B" stopOpacity="0.46" />
              <stop offset="42%" stopColor="#9EC3D6" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#9EC3D6" stopOpacity="0" />
            </radialGradient>

            {/* Sunset (Chiều / Hoàng hôn): warm amber & rose-coral horizon wash */}
            <radialGradient id={ids.sunsetSky} cx="68%" cy="54%" r="56%">
              <stop offset="0%" stopColor="#E47E5B" stopOpacity="0.48" />
              <stop offset="46%" stopColor="#ECA86C" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#ECA86C" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={ids.sunsetDisc} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F2B46D" stopOpacity="0.78" />
              <stop offset="100%" stopColor="#D6684C" stopOpacity="0.62" />
            </linearGradient>

            {/* Night (Tối): quiet twilight indigo-slate sky canopy */}
            <radialGradient id={ids.nightSky} cx="72%" cy="32%" r="48%">
              <stop offset="0%" stopColor="#283857" stopOpacity="0.46" />
              <stop offset="56%" stopColor="#3B4D70" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#465778" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={ids.moonHalo} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F8ECC4" stopOpacity="0.62" />
              <stop offset="55%" stopColor="#E9D69B" stopOpacity="0.20" />
              <stop offset="100%" stopColor="#E9D69B" stopOpacity="0" />
            </radialGradient>
            <mask id={ids.moonMask}>
              <rect width="640" height="280" fill="black" />
              <circle cx="408" cy="64" r="20" fill="white" />
              <circle cx="417" cy="57" r="17" fill="black" />
            </mask>

            {/* Mountain ridges shared geometry, tinted per time of day */}
            <linearGradient id={ids.ridgeFar} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={farRidgeTopColor}
                stopOpacity={skyPhase === 'night' ? 0.34 : 0.38}
              />
              <stop offset="100%" stopColor="var(--mist)" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id={ids.ridgeNear} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={nearRidgeColor}
                stopOpacity={skyPhase === 'night' ? 0.28 : 0.32}
              />
              <stop offset="100%" stopColor={nearRidgeColor} stopOpacity="0.09" />
            </linearGradient>
          </defs>

          {/* 1. Sky Atmosphere Backdrop */}
          {skyPhase === 'morning' && (
            <>
              <rect width="640" height="280" fill={`url(#${ids.morningAura})`} />
              {/* Morning rising sun tucked behind the distant mountain ridge */}
              <circle cx="422" cy="144" r="44" fill="#F0AD67" fillOpacity="0.22" />
              <circle cx="422" cy="144" r="30" fill="#E89D54" fillOpacity="0.62" />
            </>
          )}

          {skyPhase === 'noon' && (
            <>
              <rect width="640" height="280" fill={`url(#${ids.noonAura})`} />
              {/* High midday sun above the mountains */}
              <circle cx="402" cy="56" r="34" fill="#F2C36B" fillOpacity="0.20" />
              <circle cx="402" cy="56" r="21" fill="#EAB758" fillOpacity="0.60" />

              {/* Soft daytime clouds drifting above the mountain ridges */}
              <g>
                <path
                  d="M 294 94 H 374 A 11 11 0 0 0 374 72 A 15 15 0 0 0 347 64 A 18 18 0 0 0 313 70 A 12 12 0 0 0 294 94 Z"
                  fill="var(--surface)"
                  fillOpacity="0.82"
                  stroke="var(--sage)"
                  strokeOpacity="0.20"
                  strokeWidth="1"
                />
                <path
                  d="M 432 114 H 494 A 9 9 0 0 0 494 96 A 12 12 0 0 0 472 90 A 13 13 0 0 0 448 94 A 10 10 0 0 0 432 114 Z"
                  fill="var(--surface)"
                  fillOpacity="0.72"
                  stroke="var(--sage)"
                  strokeOpacity="0.18"
                  strokeWidth="1"
                />
                <path
                  d="M 218 122 H 264 A 7 7 0 0 0 264 108 A 10 10 0 0 0 246 103 A 9 9 0 0 0 227 108 A 7 7 0 0 0 218 122 Z"
                  fill="var(--surface)"
                  fillOpacity="0.52"
                />
              </g>
            </>
          )}

          {skyPhase === 'sunset' && (
            <>
              <rect width="640" height="280" fill={`url(#${ids.sunsetSky})`} />
              {/* Subtle warm sunset cloud streaks */}
              <ellipse cx="366" cy="96" rx="44" ry="7" fill="#F0B184" fillOpacity="0.34" />
              <ellipse cx="484" cy="112" rx="34" ry="5.5" fill="#E69573" fillOpacity="0.28" />
              {/* Setting sun dipping low near the mountain saddle */}
              <circle cx="432" cy="146" r="46" fill="#EB9C68" fillOpacity="0.24" />
              <circle cx="432" cy="146" r="29" fill={`url(#${ids.sunsetDisc})`} />
            </>
          )}

          {skyPhase === 'night' && (
            <>
              <rect width="640" height="280" fill={`url(#${ids.nightSky})`} />

              {/* Soft moonlight aura + crescent moon */}
              <circle cx="408" cy="64" r="38" fill={`url(#${ids.moonHalo})`} />
              <circle
                cx="408"
                cy="64"
                r="20"
                fill="#F7E9BA"
                fillOpacity="0.90"
                mask={`url(#${ids.moonMask})`}
              />

              {/* Subtle starfield across the twilight canopy */}
              <g>
                <g transform="translate(338 50) scale(0.9)">
                  <circle r="4.5" fill="#465778" fillOpacity="0.24" />
                  <path d={FOUR_POINT_STAR_PATH} fill="#FAF0CD" fillOpacity="0.92" />
                </g>
                <g transform="translate(466 44) scale(0.8)">
                  <circle r="4" fill="#465778" fillOpacity="0.24" />
                  <path d={FOUR_POINT_STAR_PATH} fill="#FAF0CD" fillOpacity="0.88" />
                </g>
                <g transform="translate(364 106) scale(0.65)">
                  <circle r="3.5" fill="#465778" fillOpacity="0.22" />
                  <path d={FOUR_POINT_STAR_PATH} fill="#FAF0CD" fillOpacity="0.84" />
                </g>
                <circle cx="308" cy="76" r="1.6" fill="#FAF0CD" fillOpacity="0.78" />
                <circle cx="378" cy="30" r="1.8" fill="#FAF0CD" fillOpacity="0.85" />
                <circle cx="444" cy="92" r="1.5" fill="#FAF0CD" fillOpacity="0.74" />
                <circle cx="496" cy="76" r="1.8" fill="#FAF0CD" fillOpacity="0.82" />
                <circle cx="548" cy="36" r="1.6" fill="#FAF0CD" fillOpacity="0.72" />
                <circle cx="322" cy="128" r="1.4" fill="#FAF0CD" fillOpacity="0.65" />
              </g>
            </>
          )}

          {/* 2. Distant layered mountain ridge (drawn above sunrise/sunset sun edge) */}
          <path
            d="M 165 280 C 235 232, 292 178, 362 162 C 414 150, 456 112, 520 118 C 572 122, 608 148, 640 166 L 640 280 Z"
            fill={`url(#${ids.ridgeFar})`}
          />

          {/* 3. Closer gentle hillside */}
          <path
            d="M 120 280 C 215 244, 294 206, 384 208 C 464 210, 540 176, 640 202 L 640 280 Z"
            fill={`url(#${ids.ridgeNear})`}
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
