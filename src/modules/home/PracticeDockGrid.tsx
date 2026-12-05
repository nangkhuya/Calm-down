import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { Wind, type LucideIcon } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import type { PracticeExercise } from '../mindful-practice/practiceEngine.ts';

export interface PracticeVisualConfig {
  icon: LucideIcon;
  tileClass: string;
}

interface PracticeDockGridProps {
  exercises: readonly PracticeExercise[];
  visuals: Record<string, PracticeVisualConfig>;
}

const MAX_INFLUENCE_RADIUS = 300;
const DOCK_SPRING = { stiffness: 340, damping: 26, mass: 0.45 } as const;

interface PracticeDockCardProps {
  exercise: PracticeExercise;
  visual: PracticeVisualConfig;
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
  reducedMotion: boolean;
}

const PracticeDockCard: React.FC<PracticeDockCardProps> = ({
  exercise,
  visual,
  mouseX,
  mouseY,
  reducedMotion,
}) => {
  const cellRef = useRef<HTMLDivElement>(null);
  const Icon = visual.icon;

  const proximity = useTransform<number, number>([mouseX, mouseY], ([x, y]) => {
    if (
      reducedMotion ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !cellRef.current
    ) {
      return 0;
    }

    const rect = cellRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = x - centerX;
    const dy = Math.max(0, Math.abs(y - centerY) - rect.height * 0.45);
    const distance = Math.hypot(dx, dy);

    if (distance >= MAX_INFLUENCE_RADIUS) {
      return 0;
    }

    return (1 + Math.cos((Math.PI * distance) / MAX_INFLUENCE_RADIUS)) / 2;
  });

  const smoothProximity = useSpring(proximity, DOCK_SPRING);
  const scale = useTransform(smoothProximity, [0, 1], [1, 1.09]);
  const y = useTransform(smoothProximity, [0, 1], [0, -5]);
  const zIndex = useTransform(smoothProximity, (v) =>
    v > 0.55 ? 20 : v > 0.12 ? 10 : 1
  );
  const boxShadow = useTransform(smoothProximity, (v) => {
    if (v <= 0.04) {
      return '0 0px 0px 0px rgba(42, 42, 36, 0)';
    }
    const offsetY = Math.round(6 + v * 10);
    const blur = Math.round(14 + v * 16);
    const alpha = (0.06 + v * 0.08).toFixed(3);
    return `0 ${offsetY}px ${blur}px -8px rgba(42, 42, 36, ${alpha})`;
  });

  return (
    <div ref={cellRef} className="relative flex">
      <motion.div
        style={
          reducedMotion
            ? undefined
            : {
                scale,
                y,
                zIndex,
                boxShadow,
                transformOrigin: '50% 68%',
                willChange: 'transform',
              }
        }
        className="flex w-full rounded-[20px]"
      >
        <Link
          to={`/practice?exercise=${exercise.id}`}
          className={`group flex min-h-[116px] w-full flex-col items-center justify-between rounded-[20px] border border-hairline px-3 py-4 text-center transition-colors hover:border-sage/45 sm:min-h-[138px] sm:rounded-[22px] sm:px-4 sm:py-5 ${visual.tileClass}`}
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-hairline/75 bg-surface/85 text-sage-deep transition-transform duration-200 group-hover:scale-105 sm:h-11 sm:w-11">
            <Icon className="h-[19px] w-[19px]" strokeWidth={1.65} aria-hidden="true" />
          </span>

          <div className="mt-3 space-y-1 sm:mt-4">
            <span className="block font-serif-zen text-[1.06rem] font-medium leading-snug text-ink sm:text-[1.15rem]">
              {exercise.title}
            </span>
            <span className="block font-mono-tabular text-[11.5px] text-ink-faint">
              {exercise.durationMinutes} phút
            </span>
          </div>
        </Link>
      </motion.div>
    </div>
  );
};

export const PracticeDockGrid: React.FC<PracticeDockGridProps> = ({
  exercises,
  visuals,
}) => {
  const { preferences } = usePreferences();
  const [osReducedMotion, setOsReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setOsReducedMotion(event.matches);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const reducedMotion = preferences.reducedOtherMotion || osReducedMotion;

  const mouseX = useMotionValue(Infinity);
  const mouseY = useMotionValue(Infinity);

  useEffect(() => {
    const resetPointer = () => {
      mouseX.set(Infinity);
      mouseY.set(Infinity);
    };
    window.addEventListener('blur', resetPointer);
    return () => window.removeEventListener('blur', resetPointer);
  }, [mouseX, mouseY]);

  return (
    <div
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse' || reducedMotion) return;
        mouseX.set(e.clientX);
        mouseY.set(e.clientY);
      }}
      onPointerLeave={() => {
        mouseX.set(Infinity);
        mouseY.set(Infinity);
      }}
      className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3.5 lg:gap-4"
    >
      {exercises.map((exercise) => {
        const visual = visuals[exercise.id] ?? {
          icon: Wind,
          tileClass: 'bg-tint-breath',
        };

        return (
          <PracticeDockCard
            key={exercise.id}
            exercise={exercise}
            visual={visual}
            mouseX={mouseX}
            mouseY={mouseY}
            reducedMotion={reducedMotion}
          />
        );
      })}
    </div>
  );
};
