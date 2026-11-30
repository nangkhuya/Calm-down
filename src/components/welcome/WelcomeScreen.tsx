import React, { useEffect, useRef, useState } from 'react';

interface WelcomeScreenProps {
  onEnter: () => void;
  onPrepareEnter?: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onEnter, onPrepareEnter }) => {
  const [isExiting, setIsExiting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const exitTimerRef = useRef<number | null>(null);
  const isExitingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const handleEnterRef = useRef<() => void>(() => {});

  const handleEnterClick = () => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    setIsExiting(true);
    onPrepareEnter?.();
    exitTimerRef.current = window.setTimeout(() => {
      onEnter();
    }, 320);
  };

  handleEnterRef.current = handleEnterClick;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return;
      if (isExitingRef.current) return;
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
    <div
      className={`relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-paper px-6 py-12 text-ink transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isExiting ? 'scale-[0.985] -translate-y-2 opacity-0' : 'scale-100 translate-y-0 opacity-100'
      }`}
    >
      <div className="app-ink-backdrop" aria-hidden="true">
        <div className="app-ink-artwork" />
      </div>
      <div className="paper-grain-overlay" aria-hidden="true" />

      {/* Subtle warm-mist aura behind medallion */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-mist opacity-70 blur-3xl sm:h-[520px] sm:w-[520px]"
      />

      <main className="animate-view-enter relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="animate-halo-soft pointer-events-none absolute -inset-4 rounded-full border border-hairline bg-mist/40"
          />

          <div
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
          </div>
        </div>

        <h1 className="mt-8 font-serif-zen text-4xl font-medium tracking-[0.06em] text-ink sm:text-5xl">
          An Tâm
        </h1>

        <button
          type="button"
          onClick={handleEnterClick}
          disabled={isExiting}
          style={{ boxShadow: 'var(--card-shadow)' }}
          className="mt-8 inline-flex min-h-[52px] max-w-xl items-center justify-center rounded-full border border-sand bg-surface px-7 py-3.5 text-center text-[15px] font-medium leading-relaxed text-ink transition-all duration-200 hover:-translate-y-0.5 hover:border-sage-deep hover:bg-[var(--btn-primary-bg)] hover:text-[var(--btn-primary-text)] active:translate-y-0 sm:px-9 sm:text-base"
        >
          Chào mừng Bạn đến vương quốc của hiện tại nhiệm mầu.
        </button>
      </main>
    </div>
  );
};
