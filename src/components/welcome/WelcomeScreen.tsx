import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';

interface WelcomeScreenProps {
  onEnter: () => void;
  onPrepareEnter?: () => void;
}

const WELCOME_PHRASE = 'Chào mừng Bạn đến vương quốc của hiện tại nhiệm mầu';
const UNLOCK_DURATION_MS = 3000;
const FADE_OUT_LEAD_MS = 650;

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onEnter, onPrepareEnter }) => {
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const orbitPathId = useId();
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
              className="pointer-events-none absolute h-[268px] w-[268px] text-ink sm:h-[308px] sm:w-[308px]"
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
                      {WELCOME_PHRASE}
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

          <motion.div
            animate={isUnlocking ? { scale: 1.02 } : { scale: 1 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="animate-breathe-float relative flex h-48 w-48 items-center justify-center overflow-hidden rounded-full border p-6 sm:h-56 sm:w-56"
            style={{
              backgroundColor: 'var(--medallion-paper)',
              borderColor: 'var(--medallion-border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {!imageFailed ? (
              <img
                src="/assets/aistudio/image_b190c639.png"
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
          </motion.div>
        </div>

        <h1 className="mt-10 font-serif-zen text-4xl font-medium tracking-[0.06em] text-ink sm:mt-12 sm:text-5xl">
          An Tâm
        </h1>

        <motion.button
          type="button"
          onClick={handleEnterClick}
          disabled={isUnlocking}
          animate={
            isUnlocking
              ? { opacity: 0, y: -14, scale: 0.94 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          transition={{ duration: 0.36, ease: 'easeOut' }}
          className={`zen-btn-secondary mt-8 min-h-[52px] max-w-xl px-7 py-3.5 text-center text-[15px] leading-relaxed sm:px-9 sm:text-base ${
            isUnlocking ? 'pointer-events-none' : ''
          }`}
        >
          {WELCOME_PHRASE}.
        </motion.button>
      </main>
    </motion.div>
  );
};


