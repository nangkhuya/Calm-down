import React, { useId } from 'react';

interface CairnProps {
  className?: string;
}

export const Cairn: React.FC<CairnProps> = ({ className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const stoneBottom = `cairn-bottom-${uid}`;
  const stoneMid = `cairn-mid-${uid}`;
  const stoneTop = `cairn-top-${uid}`;

  return (
    <div aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
      <svg
        viewBox="0 0 180 150"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
      >
        <defs>
          <linearGradient id={stoneBottom} x1="40" y1="88" x2="112" y2="132" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--surface)" stopOpacity="0.96" />
            <stop offset="55%" stopColor="var(--sand)" stopOpacity="0.62" />
            <stop offset="100%" stopColor="var(--tea)" stopOpacity="0.48" />
          </linearGradient>
          <linearGradient id={stoneMid} x1="48" y1="56" x2="104" y2="94" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--surface)" stopOpacity="0.98" />
            <stop offset="60%" stopColor="var(--sand)" stopOpacity="0.54" />
            <stop offset="100%" stopColor="var(--tea)" stopOpacity="0.42" />
          </linearGradient>
          <linearGradient id={stoneTop} x1="58" y1="30" x2="96" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--surface)" stopOpacity="1" />
            <stop offset="65%" stopColor="var(--sand)" stopOpacity="0.48" />
            <stop offset="100%" stopColor="var(--tea)" stopOpacity="0.36" />
          </linearGradient>
        </defs>

        {/* Ground contact shadow */}
        <ellipse cx="78" cy="133" rx="46" ry="5.5" fill="var(--tea-deep)" fillOpacity="0.14" />

        {/* Botanical stem & 2 moss/leaf leaves beside stones */}
        <path
          d="M116 130 C122 104 128 84 140 60"
          stroke="var(--moss)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M127 98 C142 92 154 82 159 69 C144 71 132 82 127 98 Z"
          fill="var(--leaf)"
          fillOpacity="0.72"
          stroke="var(--sage)"
          strokeOpacity="0.35"
          strokeWidth="0.9"
        />
        <path
          d="M135 72 C143 56 144 43 139 31 C131 44 129 58 135 72 Z"
          fill="var(--moss)"
          fillOpacity="0.68"
          stroke="var(--sage)"
          strokeOpacity="0.35"
          strokeWidth="0.9"
        />

        {/* Bottom pebble */}
        <ellipse
          cx="77"
          cy="112"
          rx="42"
          ry="19"
          transform="rotate(-1.2 77 112)"
          fill={`url(#${stoneBottom})`}
          stroke="var(--tea)"
          strokeOpacity="0.28"
          strokeWidth="1"
        />

        {/* Middle pebble */}
        <ellipse
          cx="75"
          cy="80"
          rx="31"
          ry="15"
          transform="rotate(2.2 75 80)"
          fill={`url(#${stoneMid})`}
          stroke="var(--tea)"
          strokeOpacity="0.28"
          strokeWidth="1"
        />

        {/* Top pebble */}
        <ellipse
          cx="77"
          cy="52"
          rx="20"
          ry="11"
          transform="rotate(-2.8 77 52)"
          fill={`url(#${stoneTop})`}
          stroke="var(--tea)"
          strokeOpacity="0.28"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
};
