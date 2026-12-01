import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, Check, Clock, Play, Volume2, VolumeX, X } from 'lucide-react';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import {
  getReminderSoundOption,
  REMINDER_SOUND_OPTIONS,
  type ReminderSoundId,
} from './reminderSoundService.ts';

const EXIT_ANIMATION_MS = 220;

function formatAlertClock(ts: number): string {
  const date = new Date(ts);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export const ReminderBanner: React.FC = () => {
  const {
    activeAlert,
    soundPreference,
    markCompletedToday,
    snooze10Minutes,
    openPracticeModal,
    dismissAlert,
    updateSoundPreference,
    previewReminderSound,
  } = useReminders();
  const { preferences } = usePreferences();
  const { settings: narrationSettings } = useNarrationSettings();

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const [isClosing, setIsClosing] = useState(false);
  const [soundDrawerOpen, setSoundDrawerOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!activeAlert) {
      clearCloseTimer();
      setIsClosing(false);
      setSoundDrawerOpen(false);
      return;
    }
    setIsClosing(false);
  }, [activeAlert, clearCloseTimer]);

  useEffect(() => clearCloseTimer, [clearCloseTimer]);

  const handleCloseWithTransition = useCallback(
    (afterClose?: () => void) => {
      if (prefersReduced) {
        if (afterClose) {
          afterClose();
        } else {
          dismissAlert();
        }
        return;
      }
      clearCloseTimer();
      setIsClosing(true);
      closeTimerRef.current = window.setTimeout(() => {
        setIsClosing(false);
        if (afterClose) {
          afterClose();
        } else {
          dismissAlert();
        }
      }, EXIT_ANIMATION_MS);
    },
    [clearCloseTimer, dismissAlert, prefersReduced]
  );

  useEffect(() => {
    if (!activeAlert) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleCloseWithTransition();
      }
    };
    const onPointerDownOutside = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (cardRef.current?.contains(target)) return;
      if (target.closest('[data-reminder-popup-trigger="true"]')) return;
      handleCloseWithTransition();
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDownOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDownOutside);
    };
  }, [activeAlert, handleCloseWithTransition]);

  if (!activeAlert || typeof document === 'undefined') return null;

  const { activity, triggeredAt, reason } = activeAlert;
  const isSoundActive =
    soundPreference.enabled &&
    soundPreference.soundId !== 'silent' &&
    !narrationSettings.muted;
  const currentSoundMeta = getReminderSoundOption(soundPreference.soundId);

  const handleSelectSound = (soundId: ReminderSoundId) => {
    const nextEnabled = soundId === 'silent' ? false : true;
    updateSoundPreference({ soundId, enabled: nextEnabled });
    if (soundId !== 'silent') {
      previewReminderSound(soundId);
    }
  };

  const handleToggleSoundEnabled = () => {
    const nextEnabled = !soundPreference.enabled;
    const nextSoundId =
      nextEnabled && soundPreference.soundId === 'silent'
        ? 'crystal-chime'
        : soundPreference.soundId;
    updateSoundPreference({ enabled: nextEnabled, soundId: nextSoundId });
    if (nextEnabled) {
      previewReminderSound(nextSoundId);
    }
  };

  const animationClass = prefersReduced
    ? ''
    : isClosing
      ? 'animate-reminder-slide-out'
      : 'animate-reminder-slide-in';

  return createPortal(
    <aside
      role="status"
      aria-live="polite"
      aria-label={`Thông báo nhắc lịch: ${activity.title}`}
      className={`fixed right-3 top-[calc(4.15rem+env(safe-area-inset-top))] z-[95] w-[min(372px,calc(100vw-1.5rem))] sm:right-5 sm:top-[calc(4.75rem+env(safe-area-inset-top))] ${animationClass}`}
    >
      <div
        ref={cardRef}
        className="overflow-hidden rounded-[22px] border border-hairline bg-surface/94 text-ink shadow-[0_22px_52px_-14px_rgba(43,42,38,0.24),0_4px_14px_-4px_rgba(43,42,38,0.08)] backdrop-blur-2xl dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.68),0_4px_16px_-4px_rgba(0,0,0,0.4)]"
      >
        {/* Top Apple-like notification header */}
        <div className="flex items-center justify-between gap-2 px-4 pt-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] border border-hairline bg-mist text-sage-deep">
              <Bell className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-ink-faint">
              <span className="font-semibold uppercase tracking-[0.14em] text-ink-soft">
                AN TÂM
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{formatAlertClock(triggeredAt)}</span>
              {reason === 'snoozed' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Nhắc lại</span>
                </>
              )}
              {reason === 'preview' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Thử</span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setSoundDrawerOpen((prev) => !prev)}
              aria-expanded={soundDrawerOpen}
              aria-label="Tùy chọn âm thanh thông báo"
              title={`Âm thanh: ${
                soundPreference.enabled && soundPreference.soundId !== 'silent'
                  ? currentSoundMeta.shortLabel
                  : 'Im lặng'
              }`}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                soundDrawerOpen
                  ? 'border-sage/45 bg-mist text-sage-deep'
                  : 'border-hairline bg-paper/70 text-ink-soft hover:text-ink'
              }`}
            >
              {isSoundActive ? (
                <Volume2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.65} aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.65} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {soundPreference.enabled && soundPreference.soundId !== 'silent'
                  ? currentSoundMeta.shortLabel
                  : 'Im lặng'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleCloseWithTransition()}
              aria-label="Đóng thông báo"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-paper/70 text-ink-faint transition-colors hover:text-ink"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-4 pb-3.5 pt-2.5">
          <h3 className="font-serif-zen text-[1.25rem] font-medium leading-snug text-ink">
            {activity.title}
          </h3>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            {activity.customMessage || activity.description}
          </p>

          {/* Compact Action Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleCloseWithTransition(() => openPracticeModal(activity))}
              className="zen-btn-primary !min-h-[36px] whitespace-nowrap px-3.5 py-1 text-xs"
            >
              <Play className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>Thực hành ngay</span>
            </button>

            <button
              type="button"
              onClick={() => handleCloseWithTransition(() => markCompletedToday(activity.id))}
              className="zen-btn-secondary !min-h-[36px] whitespace-nowrap px-3 py-1 text-xs"
            >
              <Check className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>Đã xong</span>
            </button>

            <button
              type="button"
              onClick={() => handleCloseWithTransition(() => snooze10Minutes(activity.id))}
              className="zen-btn-glass min-h-[36px] whitespace-nowrap px-2.5 py-1 text-xs text-ink-soft hover:text-ink"
            >
              <Clock className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>10 phút</span>
            </button>
          </div>

          {/* Inline Notification Sound Options Drawer */}
          {soundDrawerOpen && (
            <div className="mt-3 border-t border-hairline pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-ink-soft">
                  Âm thanh thông báo
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundPreference.enabled && soundPreference.soundId !== 'silent'}
                  aria-label="Bật hoặc tắt âm thanh thông báo"
                  onClick={handleToggleSoundEnabled}
                  className={`inline-flex min-h-[28px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                    soundPreference.enabled && soundPreference.soundId !== 'silent'
                      ? 'border-sage/45 bg-mist text-sage-deep'
                      : 'border-hairline bg-paper text-ink-faint'
                  }`}
                >
                  <span>
                    {soundPreference.enabled && soundPreference.soundId !== 'silent'
                      ? 'Đang bật'
                      : 'Đang tắt'}
                  </span>
                </button>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {REMINDER_SOUND_OPTIONS.map((option) => {
                  const selected =
                    option.id === 'silent'
                      ? !soundPreference.enabled || soundPreference.soundId === 'silent'
                      : soundPreference.enabled && soundPreference.soundId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleSelectSound(option.id)}
                      className={`inline-flex min-h-[30px] items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        selected
                          ? 'border-sage-deep/50 bg-mist text-sage-deep'
                          : 'border-hairline bg-paper/80 text-ink-soft hover:border-sage/40 hover:text-ink'
                      }`}
                    >
                      <span>{option.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {narrationSettings.muted && soundPreference.enabled && soundPreference.soundId !== 'silent' && (
                <p className="mt-2 text-[11px] text-ink-faint">
                  Âm thanh toàn ứng dụng đang tắt ở thanh trên cùng.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>,
    document.body
  );
};
