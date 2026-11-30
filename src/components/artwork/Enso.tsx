import React from 'react';

interface EnsoProps {
  className?: string;
  tone?: 'ink' | 'sage';
  draw?: boolean;
  breathing?: boolean;
  breathingPhase?: 'idle' | 'inhale' | 'exhale' | 'paused';
  cycleDurationSeconds?: number;
  cadencePreset?: '4-6' | '4-8';
  reducedMotion?: boolean;
}

export const Enso: React.FC<EnsoProps> = ({
  className = '',
  tone = 'sage',
  draw = false,
  breathing = false,
  breathingPhase = 'idle',
  cycleDurationSeconds = 10,
  cadencePreset = '4-6',
  reducedMotion = false,
}) => {
  const colorClass = tone === 'ink' ? 'text-ink' : 'text-sage-deep';

  const isRunning = breathing && (breathingPhase === 'inhale' || breathingPhase === 'exhale');
  const isPaused = breathing && breathingPhase === 'paused';

  const scaleAnimationStyle: React.CSSProperties | undefined =
    breathing && !reducedMotion && (isRunning || isPaused)
      ? {
          ['--breath-duration' as string]: `${cycleDurationSeconds}s`,
          animationPlayState: isRunning ? 'running' : 'paused',
        }
      : undefined;

  const breathClass = cadencePreset === '4-8' ? 'animate-enso-breathe-48' : 'animate-enso-breathe';
  const containerMotionClass =
    breathing && !reducedMotion && (isRunning || isPaused) ? breathClass : '';

  const reducedStrokeBoost =
    breathing && reducedMotion && breathingPhase === 'inhale'
      ? 'opacity-95'
      : breathing && reducedMotion && breathingPhase === 'exhale'
        ? 'opacity-65'
        : '';

  const strokeWidthPrimary =
    breathing && reducedMotion && breathingPhase === 'inhale' ? 11.5 : 8.5;

  return (
    <div
      aria-hidden="true"
      style={scaleAnimationStyle}
      className={`pointer-events-none select-none transition-opacity duration-700 ${colorClass} ${containerMotionClass} ${reducedStrokeBoost} ${className}`}
    >
      <svg
        viewBox="0 0 220 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
      >
        {/* Outer subtle dry-ink secondary brush sweep for organic thickness variation */}
        <path
          d="M 156 172 C 122 197 72 192 44 158 C 16 124 20 71 52 41 C 84 12 137 14 168 46 C 197 76 198 124 176 154"
          stroke="currentColor"
          strokeWidth={strokeWidthPrimary * 0.45}
          strokeLinecap="round"
          strokeOpacity="0.28"
          pathLength={1}
          strokeDasharray={draw && !reducedMotion ? '1' : undefined}
          className={draw && !reducedMotion ? 'animate-enso-draw' : undefined}
        />

        {/* Main imperfect Enso ink brushstroke with natural gap at bottom-right */}
        <path
          d="M 164 166 C 134 195 82 197 49 166 C 17 134 16 80 46 47 C 77 14 130 13 163 42 C 194 70 199 116 179 148"
          stroke="currentColor"
          strokeWidth={strokeWidthPrimary}
          strokeLinecap="round"
          strokeOpacity="0.82"
          pathLength={1}
          strokeDasharray={draw && !reducedMotion ? '1' : undefined}
          className={draw && !reducedMotion ? 'animate-enso-draw' : undefined}
        />

        {/* Delicate brush lift taper near opening */}
        <path
          d="M 179 148 C 175 155 170 160 164 166"
          stroke="currentColor"
          strokeWidth={strokeWidthPrimary * 0.35}
          strokeLinecap="round"
          strokeOpacity="0.32"
        />
      </svg>
    </div>
  );
};
