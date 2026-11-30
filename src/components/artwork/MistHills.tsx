import React, { useId } from 'react';

interface MistHillsProps {
  className?: string;
}

export const MistHills: React.FC<MistHillsProps> = ({ className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const gradBack = `mist-hill-back-${uid}`;
  const gradMid = `mist-hill-mid-${uid}`;
  const gradFront = `mist-hill-front-${uid}`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
      >
        <defs>
          <linearGradient id={gradBack} x1="600" y1="30" x2="600" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--sand)" stopOpacity="0.11" />
            <stop offset="100%" stopColor="var(--sand)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={gradMid} x1="600" y1="68" x2="600" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--sand)" stopOpacity="0.09" />
            <stop offset="100%" stopColor="var(--sand)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={gradFront} x1="600" y1="108" x2="600" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--sand)" stopOpacity="0.06" />
            <stop offset="100%" stopColor="var(--sand)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Distant mountain ridge */}
        <path
          d="M0 156 C160 112 290 88 440 104 C595 120 710 56 870 68 C1020 79 1110 118 1200 96 L1200 220 L0 220 Z"
          fill={`url(#${gradBack})`}
        />

        {/* Middle misty ridge */}
        <path
          d="M0 174 C210 126 365 138 545 148 C725 158 845 102 1015 112 C1105 118 1160 132 1200 138 L1200 220 L0 220 Z"
          fill={`url(#${gradMid})`}
        />

        {/* Closest soft slope */}
        <path
          d="M0 192 C190 162 350 172 520 178 C710 185 880 144 1060 154 C1125 158 1170 164 1200 168 L1200 220 L0 220 Z"
          fill={`url(#${gradFront})`}
        />
      </svg>
    </div>
  );
};
