import React, { useCallback, useEffect, useState } from 'react';
import { BELL_POPUP_AUTO_CLOSE_MS } from '../../config/mindfulnessBellConfig.ts';
import { useMindfulnessBell } from '../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';

const FADE_DURATION_MS = 280;

export const MindfulnessBellPopup: React.FC = () => {
  const { preferences } = usePreferences();
  const { popupOpen, popupAudioLocked, closePopup } = useMindfulnessBell();

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  const requestClose = useCallback(() => {
    if (prefersReduced) {
      setVisible(false);
      setMounted(false);
      closePopup();
      return;
    }
    setVisible(false);
    closePopup();
  }, [closePopup, prefersReduced]);

  // Manage fade-in / fade-out without stealing focus
  useEffect(() => {
    if (popupOpen) {
      setMounted(true);
      if (prefersReduced) {
        setVisible(true);
        return;
      }
      const rafId = window.requestAnimationFrame(() => {
        setVisible(true);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    if (!mounted) return;

    if (prefersReduced) {
      setVisible(false);
      setMounted(false);
      return;
    }

    setVisible(false);
    const unmountTimer = window.setTimeout(() => {
      setMounted(false);
    }, FADE_DURATION_MS);

    return () => window.clearTimeout(unmountTimer);
  }, [popupOpen, mounted, prefersReduced]);

  // Auto-close after 10 seconds
  useEffect(() => {
    if (!popupOpen) return;
    const timerId = window.setTimeout(() => {
      requestClose();
    }, BELL_POPUP_AUTO_CLOSE_MS);
    return () => window.clearTimeout(timerId);
  }, [popupOpen, requestClose]);

  // Allow Escape key dismissal without stealing focus
  useEffect(() => {
    if (!popupOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [popupOpen, requestClose]);

  if (!mounted) return null;

  return (
    <div
      onClick={requestClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#1F1D1A]/45 p-4 backdrop-blur-xs dark:bg-black/60 ${
        prefersReduced ? '' : 'transition-opacity duration-300 ease-out'
      } ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <div
        role="status"
        aria-live="polite"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] px-7 py-8 text-center shadow-2xl ${
          prefersReduced ? '' : 'transition-all duration-300 ease-out'
        } ${visible ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0'}`}
      >
        <p className="font-serif-zen text-3xl font-medium tracking-wide text-[var(--text-primary)] sm:text-4xl">
          Chánh Niệm - Tỉnh Giác
        </p>
        <p className="mt-2.5 text-base text-[var(--text-secondary)]">
          (thở vào, thở ra)
        </p>

        {popupAudioLocked && (
          <p className="mt-4 text-xs text-[var(--text-muted)]">
            Chạm vào màn hình để bật tiếng chuông.
          </p>
        )}

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={requestClose}
            className="inline-flex min-h-[44px] min-w-[88px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)]"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
