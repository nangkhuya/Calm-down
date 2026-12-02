import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BELL_POPUP_AUTO_CLOSE_MS } from '../../config/mindfulnessBellConfig.ts';
import { useMindfulnessBell } from '../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';

const FADE_DURATION_MS = 280;

export const MindfulnessBellPopup: React.FC = () => {
  const { preferences } = usePreferences();
  const { popupOpen, popupAudioLocked, closePopup } = useMindfulnessBell();

  const prefersReduced =
    preferences.reducedOtherMotion ||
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

  useEffect(() => {
    if (!popupOpen) return;
    const timerId = window.setTimeout(() => {
      requestClose();
    }, BELL_POPUP_AUTO_CLOSE_MS);
    return () => window.clearTimeout(timerId);
  }, [popupOpen, requestClose]);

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

  const modalNode = (
    <div
      onClick={requestClose}
      className={`fixed inset-0 z-[95] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5 ${
        prefersReduced ? '' : 'transition-opacity duration-300 ease-out'
      } ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <div
        role="status"
        aria-live="polite"
        onClick={(e) => e.stopPropagation()}
        className={`zen-card zen-notification-surface zen-scrollbar max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto px-6 py-7 text-center sm:max-h-[calc(100dvh-2.5rem)] sm:px-7 sm:py-8 ${
          prefersReduced ? '' : 'transition-all duration-300 ease-out'
        } ${visible ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0'}`}
      >
        <p className="font-serif-zen text-3xl font-medium tracking-wide text-ink sm:text-4xl">
          Chánh Niệm - Tỉnh Giác
        </p>
        <p className="mt-2.5 text-base text-ink-soft">(thở vào, thở ra)</p>

        {popupAudioLocked && (
          <p className="mt-4 text-xs text-ink-faint">
            Chạm vào màn hình để bật tiếng chuông.
          </p>
        )}

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={requestClose}
            className="zen-btn-secondary min-w-[96px] px-5 text-sm"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
