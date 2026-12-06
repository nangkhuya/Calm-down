import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { VI_COPY } from '../../i18n/vi-VN.ts';

interface WelcomeScreenProps {
  onEnter: () => void;
  onPrepareEnter?: () => void;
}

const UNLOCK_DURATION_MS = 3000;
const FADE_OUT_LEAD_MS = 650;

const IDLE_MARKS = [
  {
    text: VI_COPY.welcome.threeMarks[0],
    baseAngle: -30,
    color: 'var(--sage-deep)',
    swimDurationSec: 6.8,
  },
  {
    text: VI_COPY.welcome.threeMarks[1],
    baseAngle: 90,
    color: 'var(--tea-deep)',
    swimDurationSec: 8.1,
  },
  {
    text: VI_COPY.welcome.threeMarks[2],
    baseAngle: 210,
    color: 'color-mix(in srgb, var(--seal-text) 74%, var(--ink-soft))',
    swimDurationSec: 9.4,
  },
] as const;

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onEnter, onPrepareEnter }) => {
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const orbitPathId = useId();
  const rawIdleOrbitPathId = useId();
  const idleOrbitPathId = `antam-idle-${rawIdleOrbitPathId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const fadeTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const isUnlockingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const handleEnterRef = useRef<() => void>(() => {});

  const handleEnterClick = () => {
    if (isUnlockingRef.current) return;
    isUnlockingRef.current = true;
    setIsUnlocking(true);
    onPrepareEnter?.();

    fadeTimerRef.current = window.setTimeout(() => {
      setIsFadingOut(true);
    }, UNLOCK_DURATION_MS - FADE_OUT_LEAD_MS);

    exitTimerRef.current = window.setTimeout(() => {
      onEnter();
    }, UNLOCK_DURATION_MS);
  };

  handleEnterRef.current = handleEnterClick;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return;
      if (isUnlockingRef.current) return;
      const target = event.target as HTMLElement | null;
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      handleEnterRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 1, scale: 1, y: 0 }}
      animate={
        isFadingOut
          ? { opacity: 0, scale: 0.985, y: -6 }
          : { opacity: 1, scale: 1, y: 0 }
      }
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-paper px-6 py-12 text-ink"
    >
      <div className="paper-grain-overlay" aria-hidden="true" />

      {/* Subtle warm-mist aura behind medallion */}
      <motion.div
        aria-hidden="true"
        animate={isUnlocking ? { scale: 1.06, opacity: 0.9 } : { scale: 1, opacity: 0.7 }}
        transition={{ duration: 1, ease: 'easeOut' }}
        className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-mist blur-3xl sm:h-[520px] sm:w-[520px]"
      />

      <main className="animate-view-enter relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
        <div className="relative flex items-center justify-center">
          {/* Idle ambient water ripples & 3 counter-clockwise gliding phrases before click */}
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{ opacity: isUnlocking ? 0 : 1, scale: isUnlocking ? 1.05 : 1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          >
            {[0, 1.8, 3.6].map((delaySec, idx) => (
              <motion.span
                key={idx}
                className="absolute h-48 w-48 shrink-0 rounded-full border-[1.5px] sm:h-56 sm:w-56"
                style={{
                  borderColor:
                    idx === 1
                      ? 'color-mix(in srgb, var(--tea) 48%, transparent)'
                      : idx === 2
                        ? 'color-mix(in srgb, var(--sage) 52%, transparent)'
                        : 'color-mix(in srgb, var(--sage-deep) 52%, transparent)',
                  boxShadow:
                    '0 0 12px -2px color-mix(in srgb, var(--sage) 20%, transparent)',
                }}
                initial={{ scale: 0.99, opacity: 0 }}
                animate={{
                  scale: [0.99, 1.12, 1.38, 1.62],
                  opacity: [0, 0.72, 0.32, 0],
                }}
                transition={{
                  duration: 5.4,
                  times: [0, 0.16, 0.58, 1],
                  delay: delaySec,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
              />
            ))}

            <motion.div
              initial={{ rotate: 0 }}
              animate={{ rotate: -360 }}
              transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
              className="relative h-[284px] w-[284px] shrink-0 sm:h-[328px] sm:w-[328px]"
            >
              {IDLE_MARKS.map((mark) => (
                <motion.div
                  key={mark.text}
                  className="absolute inset-0"
                  initial={{ rotate: mark.baseAngle - 3, scale: 0.984 }}
                  animate={{
                    rotate: [mark.baseAngle - 3, mark.baseAngle + 3, mark.baseAngle - 3],
                    scale: [0.984, 1.022, 0.984],
                  }}
                  transition={{
                    duration: mark.swimDurationSec,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                >
                  <svg viewBox="0 0 320 320" className="h-full w-full overflow-visible">
                    <defs>
                      <path
                        id={`${idleOrbitPathId}-${mark.baseAngle}`}
                        d="M 160, 298 A 138,138 0 1,1 160.01,298"
                      />
                    </defs>
                    <text
                      fill={mark.color}
                      fillOpacity="0.92"
                      fontSize="16"
                      fontWeight="400"
                      fontStyle="italic"
                      letterSpacing="0.06em"
                      style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
                    >
                      <textPath
                        href={`#${idleOrbitPathId}-${mark.baseAngle}`}
                        startOffset="50%"
                        textAnchor="middle"
                      >
                        {mark.text}
                      </textPath>
                    </text>
                  </svg>
                </motion.div>
              ))}
            </motion.div>
          </motion.div>

          {/* Orbiting unlock phrase swirling inward around the logo and turning 1 full revolution */}
          {isUnlocking && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 1.22 }}
              animate={{
                opacity: [0, 1, 1, 0],
                scale: [1.22, 1, 1, 1.02],
              }}
              transition={{
                duration: UNLOCK_DURATION_MS / 1000,
                times: [0, 0.14, 0.8, 1],
                ease: 'easeInOut',
              }}
              className="pointer-events-none absolute z-20 h-[268px] w-[268px] shrink-0 text-ink sm:h-[308px] sm:w-[308px]"
            >
              {/* Static track & unlocking ring */}
              <svg
                viewBox="0 0 320 320"
                className="h-full w-full overflow-visible"
              >
                <circle
                  cx="160"
                  cy="160"
                  r="138"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.12"
                  strokeWidth="1"
                />

                <motion.circle
                  cx="160"
                  cy="160"
                  r="138"
                  fill="none"
                  stroke="var(--sage-deep)"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  transform="rotate(-90 160 160)"
                  initial={{ pathLength: 0, opacity: 0.28 }}
                  animate={{
                    pathLength: [0, 1, 1],
                    opacity: [0.28, 0.78, 0],
                  }}
                  transition={{
                    duration: UNLOCK_DURATION_MS / 1000,
                    times: [0, 0.82, 1],
                    ease: [0.32, 0.04, 0.22, 1],
                  }}
                />
              </svg>

              {/* Rotating phrase circling 1 full 360-degree turn around the meditation medallion */}
              <motion.div
                initial={{ rotate: 0 }}
                animate={{ rotate: 360 }}
                transition={{
                  duration: UNLOCK_DURATION_MS / 1000,
                  ease: [0.32, 0.04, 0.22, 1],
                }}
                className="absolute inset-0"
              >
                <svg viewBox="0 0 320 320" className="h-full w-full overflow-visible">
                  <defs>
                    {/* Starts at 6 o'clock clockwise so 50% sits upright at 12 o'clock */}
                    <path
                      id={orbitPathId}
                      d="M 160, 298 A 138,138 0 1,1 160.01,298"
                    />
                  </defs>
                  <text
                    fill="currentColor"
                    fillOpacity="0.9"
                    fontSize="12.5"
                    fontWeight="500"
                    letterSpacing="0.065em"
                    style={{ fontFamily: '"Be Vietnam Pro", system-ui, sans-serif' }}
                  >
                    <textPath
                      href={`#${orbitPathId}`}
                      startOffset="50%"
                      textAnchor="middle"
                    >
                      {VI_COPY.welcome.orbitPhrase}
                    </textPath>
                  </text>
                </svg>
              </motion.div>
            </motion.div>
          )}

          <div
            aria-hidden="true"
            className={`animate-halo-soft pointer-events-none absolute -inset-4 rounded-full border border-hairline bg-mist/40 transition-transform duration-1000 ${
              isUnlocking ? 'scale-[1.04]' : ''
            }`}
          />

          <motion.button
            type="button"
            onClick={handleEnterClick}
            disabled={isUnlocking}
            aria-label={`${VI_COPY.welcome.title} — ${VI_COPY.welcome.enterAction}`}
            animate={isUnlocking ? { scale: 1.02 } : { scale: 1 }}
            whileHover={!isUnlocking ? { scale: 1.015 } : undefined}
            whileTap={!isUnlocking ? { scale: 0.985 } : undefined}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className={`animate-breathe-float relative flex h-48 w-48 items-center justify-center overflow-hidden rounded-full border p-6 sm:h-56 sm:w-56 ${
              isUnlocking ? 'cursor-default' : 'cursor-pointer'
            }`}
            style={{
              backgroundColor: 'var(--medallion-paper)',
              borderColor: 'var(--medallion-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {!imageFailed ? (
              <img
                src="/assets/aistudio/image_b190c639.webp"
                alt="Hình minh họa nhân vật ngồi thiền an nhiên với làn hơi thở nhẹ nhàng"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full select-none object-contain mix-blend-multiply"
              />
            ) : (
              <svg
                viewBox="0 0 120 120"
                className="h-36 w-36 text-ink"
                aria-label="Biểu tượng ngồi thiền tĩnh tại"
              >
                <circle
                  cx="60"
                  cy="36"
                  r="14"
                  fill="var(--mist)"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path
                  d="M32 88 C32 62, 88 62, 88 88 Z"
                  fill="var(--mist)"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M78 36 C86 30, 92 40, 102 34"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </motion.button>
        </div>

        <h1 className="mt-12 font-serif-zen text-4xl font-medium tracking-[0.06em] text-ink sm:mt-14 sm:text-5xl">
          {VI_COPY.welcome.title}
        </h1>

        <p
          className={`mx-auto mt-4 w-full text-center font-serif-zen text-[clamp(19px,5.2vw,26px)] font-normal leading-[1.45] text-[var(--text-secondary)] transition-opacity duration-500 sm:mt-5 ${
            isUnlocking ? 'opacity-35' : 'opacity-100'
          }`}
        >
          <span className="block sm:whitespace-nowrap">
            {VI_COPY.welcome.greetingPrefix}
            <em className="italic text-sage-deep">{VI_COPY.welcome.greetingEmphasis}</em>
          </span>
          <span className="block">{VI_COPY.welcome.greetingSuffix.trim()}</span>
        </p>
      </main>
    </motion.div>
  );
};


