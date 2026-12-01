import React, { useId } from 'react';
import { Seal } from './Seal.tsx';

interface SealProgressRingProps {
  /** Changes each time a new MN10 contemplation starts so the 30s arc restarts cleanly */
  cycleKey: number | string;
  durationMs?: number;
  reducedMotion?: boolean;
  className?: string;
}

const VIEWBOX_SIZE = 38;
const CENTER = 19;
const RADIUS = 17;
const CIRCUMFERENCE = Number((2 * Math.PI * RADIUS).toFixed(3));

export const SealProgressRing: React.FC<SealProgressRingProps> = ({
  cycleKey,
  durationMs = 30_000,
  reducedMotion = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `mn10-jade-grad-${uid}`;
  const glowId = `mn10-jade-glow-${uid}`;

  const ringVars = {
    ['--ring-circumference' as string]: `${CIRCUMFERENCE}`,
    ['--ring-duration' as string]: `${durationMs}ms`,
  } as React.CSSProperties;

  return (
    <span
      className={`relative inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center ${className}`}
      title="Câu quán niệm chuyển tiếp êm dịu sau mỗi 30 giây"
    >
      <Seal size="sm" />

      <svg
        aria-hidden="true"
        viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      >
        <defs>
          <linearGradient id={gradId} x1="8%" y1="0%" x2="92%" y2="100%">
            <stop offset="0%" stopColor="#14B8A6" />
            <stop offset="48%" stopColor="#2EE6B8" />
            <stop offset="100%" stopColor="#67F5D8" />
          </linearGradient>

          <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="1.35" result="softGlow" />
            <feMerge>
              <feMergeNode in="softGlow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Đường dẫn mảnh rất nhẹ làm nền */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.09"
          strokeWidth="1"
        />

        {reducedMotion ? (
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeOpacity="0.65"
            strokeWidth="1.35"
          />
        ) : (
          <g key={cycleKey} style={ringVars}>
            {/* Hào quang xanh ngọc dịu quanh đường chạy */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.2"
              strokeOpacity="0.34"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
              filter={`url(#${glowId})`}
              className="animate-mn10-ring-sweep"
            />

            {/* Sợi line neon xanh ngọc thanh mảnh */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
              className="animate-mn10-ring-sweep"
            />

            {/* Hạt sáng nhỏ dẫn đường lướt nhẹ theo vòng */}
            <g className="animate-mn10-bead-orbit">
              <circle
                cx={CENTER}
                cy={CENTER - RADIUS}
                r="1.45"
                fill="#5FFCE0"
                filter={`url(#${glowId})`}
              />
            </g>
          </g>
        )}
      </svg>
    </span>
  );
};
