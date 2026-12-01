import React from 'react';
import type { EnergyLevelId } from '../../services/app/dailyWellbeingService.ts';

interface CloverBatteryIllustrationProps {
  levelId: EnergyLevelId;
  className?: string;
}

/**
 * Minh họa vẽ tay cỏ bốn lá mọc trên viên pin 3 vạch năng lượng thân tâm.
 * - low (30%): 1/3 vạch pin xanh, 3 lá xanh + 1 lá phác thảo
 * - medium (65%): 2/3 vạch pin xanh, 4 lá xanh dịu
 * - high (100%): 3/3 vạch pin xanh, 4 lá xanh trọn vẹn
 */
export const CloverBatteryIllustration: React.FC<CloverBatteryIllustrationProps> = ({
  levelId,
  className = 'h-20 w-20',
}) => {
  const filledBars = levelId === 'high' ? 3 : levelId === 'medium' ? 2 : 1;
  const topLeftLeafFilled = levelId !== 'low';

  return (
    <svg
      viewBox="0 0 120 156"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* 4-leaf clover sprouting from battery */}
      <g>
        {/* Top-left leaf (hollow in low state, filled in medium & high) */}
        <g transform="rotate(-44 60 44)">
          <path
            d="M 60 44 C 54 34, 44 24, 51 14 C 55 9, 59 13, 60 18 C 61 13, 65 9, 69 14 C 76 24, 66 34, 60 44 Z"
            fill={topLeftLeafFilled ? 'var(--leaf)' : 'var(--surface)'}
            fillOpacity={topLeftLeafFilled ? (levelId === 'medium' ? 0.72 : 0.92) : 1}
            stroke="var(--tea-deep)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Top-right leaf */}
        <g transform="rotate(44 60 44)">
          <path
            d="M 60 44 C 54 34, 44 24, 51 14 C 55 9, 59 13, 60 18 C 61 13, 65 9, 69 14 C 76 24, 66 34, 60 44 Z"
            fill="var(--leaf)"
            fillOpacity="0.92"
            stroke="var(--tea-deep)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Bottom-left leaf */}
        <g transform="rotate(-136 60 44)">
          <path
            d="M 60 44 C 54 34, 44 24, 51 14 C 55 9, 59 13, 60 18 C 61 13, 65 9, 69 14 C 76 24, 66 34, 60 44 Z"
            fill="var(--leaf)"
            fillOpacity="0.9"
            stroke="var(--tea-deep)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Bottom-right leaf */}
        <g transform="rotate(136 60 44)">
          <path
            d="M 60 44 C 54 34, 44 24, 51 14 C 55 9, 59 13, 60 18 C 61 13, 65 9, 69 14 C 76 24, 66 34, 60 44 Z"
            fill="var(--leaf)"
            fillOpacity="0.9"
            stroke="var(--tea-deep)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Stem connecting clover to battery cap */}
        <path
          d="M 60 44 Q 59 58 60 72"
          stroke="var(--tea-deep)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </g>

      {/* Battery cap / terminal */}
      <rect
        x="52"
        y="71"
        width="16"
        height="7"
        rx="1.8"
        fill="var(--tea-deep)"
        stroke="var(--tea-deep)"
        strokeWidth="1.5"
      />

      {/* Battery outer casing */}
      <rect
        x="36"
        y="78"
        width="48"
        height="68"
        rx="4.5"
        fill="var(--surface)"
        stroke="var(--tea-deep)"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />

      {/* Top segment (Bar 3: visible filled only at 100%) */}
      <rect
        x="42"
        y="84"
        width="36"
        height="16.5"
        rx="2"
        fill={filledBars >= 3 ? 'var(--leaf)' : 'transparent'}
        fillOpacity={filledBars >= 3 ? 0.92 : 0}
        stroke="var(--tea-deep)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Middle segment (Bar 2: filled at 65% and 100%) */}
      <rect
        x="42"
        y="104"
        width="36"
        height="16.5"
        rx="2"
        fill={filledBars >= 2 ? 'var(--leaf)' : 'transparent'}
        fillOpacity={filledBars >= 2 ? 0.92 : 0}
        stroke="var(--tea-deep)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Bottom segment (Bar 1: filled across all 3 levels) */}
      <rect
        x="42"
        y="124"
        width="36"
        height="16.5"
        rx="2"
        fill="var(--leaf)"
        fillOpacity="0.92"
        stroke="var(--tea-deep)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
};
