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
        // Button's native click handler will invoke handleEnterClick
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
      className={`relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[var(--bg-canvas)] px-6 py-12 text-[var(--text-primary)] transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isExiting ? 'scale-[0.985] -translate-y-2 opacity-0' : 'scale-100 translate-y-0 opacity-100'
      }`}
    >
      {/* Subtle misty celadon & warm-paper ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-75 blur-3xl sm:h-[540px] sm:w-[540px]"
        style={{
          background:
            'radial-gradient(circle, rgba(220, 231, 239, 0.55) 0%, rgba(244, 239, 228, 0.35) 48%, transparent 74%)',
        }}
      />

      <main className="animate-view-enter relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
        {/* Bright Warm-Paper Medallion (#F4EFE4 + #D8CFC0 border) so ink lines & pale blue figure stay vivid */}
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="animate-halo-soft pointer-events-none absolute -inset-4 rounded-full border border-[#DED6C6]/75 bg-[radial-gradient(circle,rgba(220,231,239,0.42)_0%,transparent_72%)] dark:border-white/15"
          />

          <div
            className="animate-breathe-float relative flex h-48 w-48 items-center justify-center overflow-hidden rounded-full border border-[#D8CFC0] bg-[#F4EFE4] p-6 sm:h-56 sm:w-56"
            style={{ boxShadow: '0 8px 24px rgba(34, 29, 24, 0.05)' }}
          >
            {!imageFailed ? (
              <img
                src="/assets/aistudio/image_b190c639.png"
                alt="Hình minh họa nhân vật ngồi thiền an nhiên với làn hơi thở nhẹ nhàng"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-contain mix-blend-multiply select-none"
              />
            ) : (
              <svg
                viewBox="0 0 120 120"
                className="h-36 w-36 text-[#1F1D1A]"
                aria-label="Biểu tượng ngồi thiền tĩnh tại"
              >
                <circle cx="60" cy="36" r="14" fill="#DCE7EF" stroke="currentColor" strokeWidth="2.5" />
                <path
                  d="M32 88 C32 62, 88 62, 88 88 Z"
                  fill="#DCE7EF"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M78 36 C86 30, 92 40, 102 34"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </div>
        </div>

        {/* App Name in Ink Charcoal (#1F1D1A in light paper) */}
        <h1 className="mt-8 font-serif-zen text-4xl font-medium tracking-[0.06em] text-[var(--text-primary)] sm:text-5xl">
          An Tâm
        </h1>

        {/* Primary Entry Button in Giấy Gió Mực Tàu style */}
        <button
          type="button"
          onClick={handleEnterClick}
          disabled={isExiting}
          style={{
            boxShadow: '0 8px 24px rgba(34, 29, 24, 0.05)',
            transition:
              'transform 200ms cubic-bezier(0.16, 1, 0.3, 1), background-color 200ms ease, border-color 200ms ease, color 200ms ease, box-shadow 220ms ease',
          }}
          className="mt-8 inline-flex min-h-[52px] max-w-xl items-center justify-center rounded-full border border-[#C8BEAC] bg-[#EFE9DC] px-7 py-3.5 text-center text-[15px] font-medium leading-relaxed text-[#1F1D1A] hover:-translate-y-0.5 hover:border-[#4E6352] hover:bg-[#4E6352] hover:text-[#FDFBF7] hover:shadow-[0_12px_28px_rgba(34,29,24,0.09)] active:translate-y-0 active:scale-[0.985] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)] dark:text-[var(--text-primary)] dark:hover:border-[var(--accent-primary)] dark:hover:bg-[var(--accent-primary)] dark:hover:text-[var(--accent-text)] sm:px-9 sm:text-base"
        >
          Chào mừng Bạn đến vương quốc của hiện tại nhiệm mầu.
        </button>
      </main>
    </div>
  );
};
