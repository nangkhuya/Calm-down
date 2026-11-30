import React, { useId, useRef, useState } from 'react';
import {
  INTENSITY_LEVELS,
  INTENSITY_MAX,
  INTENSITY_MIN,
  clampIntensity,
  getIntensityMeta,
  intensityToAngle,
  pointerToIntensity,
} from './moodGauge.ts';

interface IntensityGaugeProps {
  value: number;
  onChange: (next: number) => void;
  moodLabel: string;
  isDarkTheme: boolean;
  compact?: boolean;
}

const CX = 180;
const CY = 164;
const RADIUS = 112;
const VIEWBOX_W = 360;
const VIEWBOX_H = 204;

export const IntensityGauge: React.FC<IntensityGaugeProps> = ({
  value,
  onChange,
  moodLabel,
  isDarkTheme,
  compact = false,
}) => {
  const safeValue = clampIntensity(value);
  const meta = getIntensityMeta(safeValue);
  const angle = intensityToAngle(safeValue);
  const gradientId = useId();
  const glowId = useId();
  const sliderId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const activeColor = isDarkTheme ? meta.darkAccent : meta.lightAccent;
  const dashOffset = 100 - (safeValue / INTENSITY_MAX) * 100;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const svgX = ((clientX - rect.left) / rect.width) * VIEWBOX_W;
    const svgY = ((clientY - rect.top) / rect.height) * VIEWBOX_H;
    const next = pointerToIntensity(svgX - CX, svgY - CY);
    if (next !== safeValue) {
      onChange(next);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
    const delta = e.deltaY < 0 || e.deltaX > 0 ? 1 : -1;
    const next = clampIntensity(safeValue + delta);
    if (next !== safeValue) {
      e.preventDefault();
      onChange(next);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(clampIntensity(safeValue + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(clampIntensity(safeValue - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(INTENSITY_MIN);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(INTENSITY_MAX);
    }
  };

  // Arc endpoints for semicircle radius=112 centered at (180, 164)
  const arcPath = `M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`;

  return (
    <div
      onWheel={handleWheel}
      className={`rounded-2xl border border-[#DED6C6] bg-[#FDFBF7] transition-colors dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)]/75 ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="text-xs tracking-wide text-[var(--text-muted)]">
            Cường độ của “{moodLabel}”
          </span>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span
              className="font-mono-tabular text-3xl font-medium tracking-tight text-[var(--text-primary)]"
              style={{ color: activeColor }}
            >
              {safeValue}/5
            </span>
            <span className="text-sm font-medium text-[var(--text-primary)]">
              {meta.label}
            </span>
          </div>
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          Chạm, kéo kim đo hoặc chọn mốc 0–5
        </span>
      </div>

      {/* Semicircular SVG Gauge */}
      <div
        role="group"
        aria-label={`Kim đo cường độ cho ${moodLabel}`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="mt-3 flex flex-col items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className={`w-full select-none touch-none cursor-grab active:cursor-grabbing ${
            compact ? 'max-w-[300px]' : 'max-w-[360px]'
          }`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor={isDarkTheme ? '#8F8A7B' : '#9EB5C4'} />
              <stop offset="28%" stopColor={isDarkTheme ? '#9CA884' : '#4E6352'} />
              <stop offset="62%" stopColor={isDarkTheme ? '#BE9B67' : '#8B6D47'} />
              <stop offset="100%" stopColor={isDarkTheme ? '#C96D5A' : '#9E4A3E'} />
            </linearGradient>
            <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle inner reference ring */}
          <path
            d={`M ${CX - 82} ${CY} A 82 82 0 0 1 ${CX + 82} ${CY}`}
            fill="none"
            stroke="currentColor"
            strokeOpacity={isDarkTheme ? 0.08 : 0.14}
            strokeWidth={1}
            strokeDasharray="3 5"
          />

          {/* Base neutral track */}
          <path
            d={arcPath}
            fill="none"
            stroke={isDarkTheme ? 'currentColor' : '#E5DEC9'}
            strokeOpacity={isDarkTheme ? 0.14 : 0.95}
            strokeWidth={14}
            strokeLinecap="round"
          />

          {/* Soft ambient halo behind active arc */}
          {safeValue > 0 && (
            <path
              d={arcPath}
              pathLength={100}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth={18}
              strokeLinecap="round"
              strokeDasharray="100"
              strokeDashoffset={dashOffset}
              opacity={isDarkTheme ? 0.22 : 0.16}
              filter={`url(#${glowId})`}
              style={{
                transition: isDragging
                  ? 'stroke-dashoffset 60ms linear'
                  : 'stroke-dashoffset 340ms cubic-bezier(0.22, 1.15, 0.36, 1)',
              }}
            />
          )}

          {/* Active progressive arc */}
          <path
            d={arcPath}
            pathLength={100}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray="100"
            strokeDashoffset={dashOffset}
            opacity={safeValue === 0 ? 0.25 : 0.96}
            style={{
              transition: isDragging
                ? 'stroke-dashoffset 60ms linear'
                : 'stroke-dashoffset 340ms cubic-bezier(0.22, 1.15, 0.36, 1)',
            }}
          />

          {/* Minor half-step ticks */}
          {[0.5, 1.5, 2.5, 3.5, 4.5].map((step) => {
            const theta = Math.PI * (1 - step / INTENSITY_MAX);
            const cos = Math.cos(theta);
            const sin = Math.sin(theta);
            const x1 = CX + (RADIUS - 15) * cos;
            const y1 = CY - (RADIUS - 15) * sin;
            const x2 = CX + (RADIUS - 10) * cos;
            const y2 = CY - (RADIUS - 10) * sin;
            return (
              <line
                key={step}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="currentColor"
                strokeOpacity={0.22}
                strokeWidth={1.25}
                strokeLinecap="round"
              />
            );
          })}

          {/* Major ticks (0..5) and crisp numeric labels */}
          {INTENSITY_LEVELS.map((lvl) => {
            const theta = Math.PI * (1 - lvl.value / INTENSITY_MAX);
            const cos = Math.cos(theta);
            const sin = Math.sin(theta);
            const isSelected = lvl.value === safeValue;
            const isPassed = lvl.value <= safeValue;

            const x1 = CX + (RADIUS - 19) * cos;
            const y1 = CY - (RADIUS - 19) * sin;
            const x2 = CX + (RADIUS + 11) * cos;
            const y2 = CY - (RADIUS + 11) * sin;
            const lx = CX + (RADIUS + 30) * cos;
            const ly = CY - (RADIUS + 30) * sin;

            return (
              <g key={lvl.value}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isSelected ? activeColor : 'currentColor'}
                  strokeOpacity={isSelected ? 0.95 : isPassed ? 0.55 : 0.25}
                  strokeWidth={isSelected ? 2.6 : 1.6}
                  strokeLinecap="round"
                />
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isSelected ? activeColor : 'currentColor'}
                  opacity={isSelected ? 1 : 0.65}
                  fontSize={isSelected ? 15 : 13}
                  fontWeight={isSelected ? 700 : 500}
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {lvl.value}
                </text>
              </g>
            );
          })}

          {/* Min / Max endpoint captions */}
          <text
            x={CX - RADIUS}
            y={CY + 24}
            textAnchor="middle"
            fill="currentColor"
            opacity={0.55}
            fontSize={10.5}
          >
            Min
          </text>
          <text
            x={CX + RADIUS}
            y={CY + 24}
            textAnchor="middle"
            fill="currentColor"
            opacity={0.55}
            fontSize={10.5}
          >
            Max
          </text>

          {/* Mechanical Needle with spring rotation */}
          <g
            style={{
              transform: `rotate(${angle}deg)`,
              transformOrigin: `${CX}px ${CY}px`,
              transition: isDragging
                ? 'transform 55ms linear'
                : 'transform 380ms cubic-bezier(0.22, 1.2, 0.36, 1)',
            }}
          >
            {/* Subtle drop shadow behind needle */}
            <polygon
              points={`${CX - 3.6},${CY + 14} ${CX + 3.6},${CY + 14} ${CX + 1.1},${CY - RADIUS + 12} ${CX - 1.1},${CY - RADIUS + 12}`}
              fill={isDarkTheme ? 'rgba(0,0,0,0.45)' : 'rgba(31,29,26,0.14)'}
              transform="translate(0, 2)"
            />
            {/* Needle body */}
            <polygon
              points={`${CX - 3.5},${CY + 13} ${CX + 3.5},${CY + 13} ${CX + 0.9},${CY - RADIUS + 10} ${CX - 0.9},${CY - RADIUS + 10}`}
              fill={isDarkTheme ? '#EFE8DA' : '#1F1D1A'}
            />
            {/* Needle spine accent tip */}
            <circle cx={CX} cy={CY - RADIUS + 12} r={2.2} fill={activeColor} />
          </g>

          {/* Pivot hub */}
          <circle
            cx={CX}
            cy={CY}
            r={11}
            fill={isDarkTheme ? '#2B2D25' : '#FDFBF7'}
            stroke={activeColor}
            strokeWidth={2.5}
          />
          <circle cx={CX} cy={CY} r={4.2} fill={activeColor} />
        </svg>

        <p className="mt-0.5 text-center text-xs text-[var(--text-secondary)]">
          {meta.hint}
        </p>
      </div>

      {/* Tactile 0..5 Tick Buttons */}
      <div className="mt-4 grid grid-cols-6 gap-1.5 sm:gap-2">
        {INTENSITY_LEVELS.map((lvl) => {
          const active = lvl.value === safeValue;
          return (
            <button
              key={lvl.value}
              type="button"
              onClick={() => onChange(lvl.value)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-xl border px-1 py-1.5 text-center transition-all duration-150 ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)] shadow-sm'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              <div className="font-mono-tabular text-sm font-semibold">{lvl.value}</div>
              <div
                className={`hidden text-[10px] leading-tight sm:block ${
                  active ? 'opacity-90' : 'text-[var(--text-muted)]'
                }`}
              >
                {lvl.shortLabel}
              </div>
            </button>
          );
        })}
      </div>

      {/* Synchronized Range Slider for smooth drag & screen-reader accessibility */}
      <div className="mt-3 flex items-center gap-3">
        <label htmlFor={sliderId} className="sr-only">
          Thanh điều chỉnh cường độ từ 0 đến 5 cho {moodLabel}
        </label>
        <span className="font-mono-tabular text-xs text-[var(--text-muted)]">0</span>
        <input
          id={sliderId}
          type="range"
          min={INTENSITY_MIN}
          max={INTENSITY_MAX}
          step={1}
          value={safeValue}
          onChange={(e) => onChange(clampIntensity(Number(e.target.value)))}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-hairline)] accent-[var(--accent-primary)]"
        />
        <span className="font-mono-tabular text-xs text-[var(--text-muted)]">5</span>
      </div>
    </div>
  );
};
