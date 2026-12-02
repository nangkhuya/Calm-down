import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePreferences } from '../../hooks/usePreferences.tsx';

interface NowClockProps {
  className?: string;
}

const CENTER = 150;

interface ClockAngles {
  hourDeg: number;
  minuteDeg: number;
  secondDeg: number;
  hour12: number;
}

function computeClockState(date: Date, quantizeSeconds = false): ClockAngles {
  const ms = quantizeSeconds ? 0 : date.getMilliseconds();
  const seconds = date.getSeconds() + ms / 1000;
  const minutes = date.getMinutes() + seconds / 60;
  const hour12 = date.getHours() % 12;
  const hours = hour12 + minutes / 60;

  return {
    hourDeg: hours * 30,
    minuteDeg: minutes * 6,
    secondDeg: seconds * 6,
    hour12,
  };
}

/**
 * Generates a closed Catmull-Rom spline converted to SVG cubic Bézier segments,
 * creating an organic hand-brushed ink circle rather than a sterile geometric ring.
 */
function buildOrganicRingPath(
  baseRadius: number,
  phaseShift: number,
  ampPrimary: number,
  ampSecondary: number,
  offsetX = 0,
  offsetY = 0
): string {
  const count = 32;
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const r =
      baseRadius +
      ampPrimary * Math.sin(2 * theta + 0.5 + phaseShift) -
      ampSecondary * Math.cos(3 * theta - 0.8 + phaseShift) +
      0.65 * Math.sin(5 * theta + 1.3 + phaseShift);
    pts.push({
      x: CENTER + offsetX + r * Math.sin(theta),
      y: CENTER + offsetY - r * Math.cos(theta),
    });
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < count; i++) {
    const p0 = pts[(i - 1 + count) % count];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % count];
    const p3 = pts[(i + 2) % count];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return `${d} Z`;
}

const DIAL_RADIUS = 132.5;
const OUTER_INK_MAIN = buildOrganicRingPath(DIAL_RADIUS, 0.0, 1.8, 1.3);
const OUTER_INK_DRY_OUTER = buildOrganicRingPath(134.8, 0.45, 2.2, 1.5, 0.5, -0.4);
const OUTER_INK_DRY_INNER = buildOrganicRingPath(130.2, -0.35, 1.6, 1.4, -0.4, 0.4);

interface HourMarkSpec {
  hour: number;
  isCardinal: boolean;
  tickPath: string;
  labelX: number;
  labelY: number;
  labelRotate: number;
}

const ANGLE_JITTER_DEG = [0.5, -1.2, 1.1, -0.7, 1.4, -0.9, 0.4, -1.3, 0.9, -0.8, 1.2, -0.6];
const TICK_INNER_OFFSET = [118.2, 118.8, 118.0, 118.6, 118.3, 118.9, 118.1, 118.5, 118.2, 118.8, 118.4, 118.6];
const TICK_OUTER_OFFSET = [127.6, 127.0, 127.8, 127.3, 127.7, 127.4, 128.0, 127.2, 127.5, 127.3, 127.8, 127.2];
const TICK_CURVE_BEND = [0.55, -0.65, 0.6, -0.5, 0.75, -0.6, 0.45, -0.7, 0.55, -0.6, 0.65, -0.55];
const LABEL_TILT_DEG = [-1.4, 2.1, -1.8, 1.2, -2.1, 1.5, -1.1, 2.0, -1.6, 1.3, -2.0, 1.7];
const LABEL_RING_RADIUS = DIAL_RADIUS * 0.75; // ~99.4 in 300x300 viewBox

const HOUR_MARKS: HourMarkSpec[] = Array.from({ length: 12 }, (_, hour) => {
  const deg = hour * 30 + ANGLE_JITTER_DEG[hour];
  const rad = (deg * Math.PI) / 180;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);

  const rIn = TICK_INNER_OFFSET[hour];
  const rOut = TICK_OUTER_OFFSET[hour];
  const rMid = (rIn + rOut) / 2;
  const bend = TICK_CURVE_BEND[hour];

  const x1 = CENTER + rIn * sin;
  const y1 = CENTER - rIn * cos;
  const x2 = CENTER + rOut * sin;
  const y2 = CENTER - rOut * cos;
  const mx = CENTER + rMid * sin + bend * cos;
  const my = CENTER - rMid * cos + bend * sin;

  const labelRad = ((hour * 30 + ANGLE_JITTER_DEG[hour] * 0.6) * Math.PI) / 180;

  return {
    hour,
    isCardinal: hour % 3 === 0,
    tickPath: `M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${mx.toFixed(2)} ${my.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    labelX: CENTER + LABEL_RING_RADIUS * Math.sin(labelRad),
    labelY: CENTER - LABEL_RING_RADIUS * Math.cos(labelRad),
    labelRotate: LABEL_TILT_DEG[hour],
  };
});

export const NowClock: React.FC<NowClockProps> = ({ className = '' }) => {
  const { preferences } = usePreferences();

  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const reducedMotion = preferences.reducedOtherMotion || osReducedMotion;

  const initialAngles = useMemo(
    () => computeClockState(new Date(), reducedMotion),
    [reducedMotion]
  );
  const [currentHour12, setCurrentHour12] = useState<number>(() => initialAngles.hour12);

  const hourHandRef = useRef<SVGGElement | null>(null);
  const minuteHandRef = useRef<SVGGElement | null>(null);
  const secondHandRef = useRef<SVGGElement | null>(null);
  const lastHourRef = useRef<number>(initialAngles.hour12);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setOsReducedMotion(event.matches);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    let rafId: number | null = null;
    let intervalId: number | null = null;

    const syncHands = () => {
      const next = computeClockState(new Date(), reducedMotion);
      if (hourHandRef.current) {
        hourHandRef.current.style.transform = `rotate(${next.hourDeg}deg)`;
      }
      if (minuteHandRef.current) {
        minuteHandRef.current.style.transform = `rotate(${next.minuteDeg}deg)`;
      }
      if (secondHandRef.current) {
        secondHandRef.current.style.transform = `rotate(${next.secondDeg}deg)`;
      }
      if (lastHourRef.current !== next.hour12) {
        lastHourRef.current = next.hour12;
        setCurrentHour12(next.hour12);
      }
    };

    const stopTimers = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const tickSmooth = () => {
      if (document.hidden) {
        rafId = null;
        return;
      }
      syncHands();
      rafId = window.requestAnimationFrame(tickSmooth);
    };

    const startLoop = () => {
      stopTimers();
      syncHands();
      if (document.hidden) return;
      if (reducedMotion) {
        intervalId = window.setInterval(syncHands, 1000);
      } else {
        rafId = window.requestAnimationFrame(tickSmooth);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopTimers();
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopTimers();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [reducedMotion]);

  return (
    <div
      style={{ color: 'var(--ink)', transition: 'color 0.3s ease' }}
      className={`now-clock-root relative z-10 aspect-square w-full select-none text-ink ${
        reducedMotion ? '' : 'animate-clock-breathe'
      } ${className}`}
    >
      <svg
        viewBox="0 0 300 300"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Đồng hồ hiển thị giờ hiện tại"
        className="block h-full w-full"
      >
        {/* Outer hand-brushed ink ring with subtle dry-brush texture */}
        <path
          d={OUTER_INK_DRY_OUTER}
          className="now-clock-ring-outer"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={0.55}
          strokeDasharray="34 11 18 9 50 14"
        />
        <path
          d={OUTER_INK_MAIN}
          className="now-clock-ring-main"
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={1}
        />
        <path
          d={OUTER_INK_DRY_INNER}
          className="now-clock-ring-inner"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={0.42}
          strokeDasharray="44 12 22 10 30 16"
        />

        {/* 12 hand-drawn hour ticks & upright handwritten "Now" markers */}
        {HOUR_MARKS.map((mark) => {
          const isCurrentHour = mark.hour === currentHour12;
          return (
            <g key={mark.hour}>
              <path
                d={mark.tickPath}
                className="now-clock-tick"
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={isCurrentHour ? 1 : 0.96}
              />
              <text
                x={mark.labelX}
                y={mark.labelY}
                data-cardinal={mark.isCardinal ? 'true' : 'false'}
                transform={`rotate(${mark.labelRotate} ${mark.labelX.toFixed(2)} ${mark.labelY.toFixed(2)})`}
                className="now-clock-label"
                fill="currentColor"
                stroke="none"
                fillOpacity={isCurrentHour ? 1 : 0.94}
                fontSize={isCurrentHour ? 22 : 20.5}
                fontWeight={isCurrentHour ? 700 : 600}
                textAnchor="middle"
                dominantBaseline="central"
                style={{ fontFamily: '"Caveat", "Kalam", cursive' }}
              >
                Now
              </text>
            </g>
          );
        })}

        {/* Clock hands & truly hollow center pivot (shortened clear of 0.75R "Now" ring) */}
        <g transform={`translate(${CENTER}, ${CENTER})`}>
          {/* Hour hand: ≈ 0.42R (~55.5) */}
          <g
            ref={hourHandRef}
            style={{
              transform: `rotate(${initialAngles.hourDeg}deg)`,
              transformOrigin: '0px 0px',
            }}
          >
            <line
              x1={0}
              y1={-7.8}
              x2={0}
              y2={-55.5}
              className="now-clock-hand-hour"
              fill="none"
              stroke="currentColor"
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={1}
            />
          </g>

          {/* Minute hand: ≈ 0.56R (~74) */}
          <g
            ref={minuteHandRef}
            style={{
              transform: `rotate(${initialAngles.minuteDeg}deg)`,
              transformOrigin: '0px 0px',
            }}
          >
            <line
              x1={0}
              y1={-7.5}
              x2={0}
              y2={-74}
              className="now-clock-hand-minute"
              fill="none"
              stroke="currentColor"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={1}
            />
          </g>

          {/* Second hand: ≈ 0.60R (~79.5) with short tail ~15 */}
          <g
            ref={secondHandRef}
            style={{
              transform: `rotate(${initialAngles.secondDeg}deg)`,
              transformOrigin: '0px 0px',
            }}
          >
            <line
              x1={0}
              y1={-7}
              x2={0}
              y2={-79.5}
              className="now-clock-hand-second"
              fill="none"
              stroke="var(--sage-deep)"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={1}
            />
            <line
              x1={0}
              y1={7}
              x2={0}
              y2={15}
              className="now-clock-hand-second"
              fill="none"
              stroke="var(--sage-deep)"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={1}
            />
          </g>

          {/* Hollow center ring pivot */}
          <circle
            cx={0}
            cy={0}
            r={6.2}
            className="now-clock-pivot"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={1}
          />
        </g>
      </svg>
    </div>
  );
};
