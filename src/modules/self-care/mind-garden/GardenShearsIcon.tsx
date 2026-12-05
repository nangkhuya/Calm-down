import React from 'react';

interface GardenShearsIconProps {
  className?: string;
  /** Play subtle multi-beat suggestive wiggle + articulated blade snip */
  nudging?: boolean;
  /** Keep blades slightly opened when mowing mode is active */
  active?: boolean;
}

/**
 * Custom articulated garden shears icon with two separate blade groups
 * so CSS keyframes produce a crisp, natural hedge-trimmer snip motion.
 */
export const GardenShearsIcon: React.FC<GardenShearsIconProps> = ({
  className = 'h-4 w-4',
  nudging = false,
  active = false,
}) => {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={`${className} ${nudging ? 'garden-shears-svg-nudge' : ''}`}
    >
      {/* Upper blade + lower handle pair (pivots at 14, 14) */}
      <g
        className={
          nudging
            ? 'garden-shears-blade-a'
            : active
              ? 'origin-[14px_14px] -rotate-[10deg] transition-transform duration-200'
              : 'origin-[14px_14px] transition-transform duration-200'
        }
      >
        {/* Brushed steel upper blade */}
        <path
          d="M14 14L23.5 5.2C24.2 4.55 25.1 4.9 24.8 5.85L21.9 11.75L14 14Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Wooden handle */}
        <path
          d="M13.2 14.5L6.1 20.6C4.95 21.55 3.6 20.45 4.4 19.15L9.9 13.7"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Lower blade + upper handle pair (pivots at 14, 14) */}
      <g
        className={
          nudging
            ? 'garden-shears-blade-b'
            : active
              ? 'origin-[14px_14px] rotate-[10deg] transition-transform duration-200'
              : 'origin-[14px_14px] transition-transform duration-200'
        }
      >
        {/* Brushed steel lower blade */}
        <path
          d="M14 14L23.5 22.8C24.2 23.45 25.1 23.1 24.8 22.15L21.9 16.25L14 14Z"
          fill="currentColor"
          fillOpacity="0.14"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Wooden handle */}
        <path
          d="M13.2 13.5L6.1 7.4C4.95 6.45 3.6 7.55 4.4 8.85L9.9 14.3"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Brass pivot rivet */}
      <circle cx="14" cy="14" r="1.7" fill="currentColor" />
    </svg>
  );
};
