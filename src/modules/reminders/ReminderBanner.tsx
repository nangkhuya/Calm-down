import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Check,
  Clock,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GardenIcon, MealIcon } from '../../components/artwork/index.ts';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import { saveWorryTimeSettings } from '../../services/storage/therapyStorage.ts';
import {
  emitWorryTimeUpdated,
  getLocalDateKey,
} from '../self-care/worry-time/worryTimeSchedule.ts';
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
  const navigate = useNavigate();
  const {
    activeAlert,
    alertQueueCount,
    soundPreference,
    markCompletedToday,
    snooze10Minutes,
    openPracticeModal,
    dismissAlert,
    dismissAlertById,
    updateSoundPreference,
    previewReminderSound,
  } = useReminders();
  const { preferences } = usePreferences();
  const { settings: narrationSettings } = useNarrationSettings();

  const prefersReduced =
    preferences.reducedOtherMotion ||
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
        ? 'soft-harp'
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

  const headerTagLabel =
    activeAlert.kind === 'activity'
      ? activeAlert.reason === 'snoozed'
        ? 'Nhắc lại'
        : activeAlert.reason === 'preview'
          ? 'Thử'
          : null
      : activeAlert.kind === 'worry-time'
        ? `${activeAlert.startTime}–${activeAlert.endTime}`
        : activeAlert.sample.dateKey;

  const alertAriaTitle =
    activeAlert.kind === 'activity'
      ? activeAlert.activity.title
      : activeAlert.kind === 'worry-time'
        ? 'Đã đến Giờ lo âu'
        : 'Lời nhắc từ chính bạn';

  return createPortal(
    <aside
      role="status"
      aria-live="polite"
      aria-label={`Thông báo lời nhắc: ${alertAriaTitle}`}
      className={`fixed right-3 top-[calc(4.15rem+env(safe-area-inset-top))] z-[95] w-[min(372px,calc(100vw-1.5rem))] sm:right-5 sm:top-[calc(4.75rem+env(safe-area-inset-top))] ${animationClass}`}
    >
      <div
        ref={cardRef}
        className="zen-notification-surface overflow-hidden rounded-[22px] border shadow-[0_22px_52px_-14px_rgba(43,42,38,0.24),0_4px_14px_-4px_rgba(43,42,38,0.08)] backdrop-blur-2xl dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.68),0_4px_16px_-4px_rgba(0,0,0,0.4)]"
      >
        {/* Top Apple-like notification header */}
        <div className="flex items-center justify-between gap-2 px-4 pt-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] border border-sage/30 bg-surface/85 text-sage-deep">
              {activeAlert.kind === 'self-kindness' ? (
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              ) : activeAlert.kind === 'worry-time' ? (
                <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              ) : activeAlert.activity.id === 'mind-garden' ||
                activeAlert.activity.targetRoute === '/care' ? (
                <GardenIcon className="h-3.5 w-3.5" />
              ) : /ăn\s*(cơm|uống|chậm|có biết)|uống\s*(nước|một ngụm|trà)/i.test(
                  activeAlert.activity.title
                ) ||
                activeAlert.activity.targetRoute?.includes('daily=an') ||
                activeAlert.activity.targetRoute?.includes('daily=uong') ? (
                <MealIcon className="h-3.5 w-3.5" />
              ) : (
                <Bell className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </span>
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-ink-faint">
              <span className="shrink-0 whitespace-nowrap font-semibold uppercase tracking-[0.14em] text-ink-soft">
                AN TÂM
              </span>
              <span className="shrink-0" aria-hidden="true">·</span>
              <span className="font-mono-tabular shrink-0 whitespace-nowrap">{formatAlertClock(activeAlert.triggeredAt)}</span>
              {headerTagLabel && (
                <>
                  <span className="shrink-0" aria-hidden="true">·</span>
                  <span className="truncate">{headerTagLabel}</span>
                </>
              )}
              {alertQueueCount > 1 && (
                <>
                  <span className="shrink-0" aria-hidden="true">·</span>
                  <span className="font-mono-tabular shrink-0 whitespace-nowrap">+{alertQueueCount - 1}</span>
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
          {activeAlert.kind === 'activity' && (
            <>
              <h3 className="font-serif-zen text-[1.25rem] font-medium leading-snug text-ink">
                {activeAlert.activity.title}
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                {activeAlert.activity.customMessage || activeAlert.activity.description}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleCloseWithTransition(() => openPracticeModal(activeAlert.activity))
                  }
                  className="zen-btn-primary !min-h-[36px] whitespace-nowrap px-3.5 py-1 text-xs"
                >
                  <Play className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>Thực hành ngay</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCloseWithTransition(() => markCompletedToday(activeAlert.activity.id))
                  }
                  className="zen-btn-secondary !min-h-[36px] whitespace-nowrap px-3 py-1 text-xs"
                >
                  <Check className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                  <span>Đã xong</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCloseWithTransition(() => snooze10Minutes(activeAlert.activity.id))
                  }
                  className="zen-btn-glass min-h-[36px] whitespace-nowrap px-2.5 py-1 text-xs text-ink-soft hover:text-ink"
                >
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>10 phút</span>
                </button>
              </div>
            </>
          )}

          {activeAlert.kind === 'self-kindness' && (
            <>
              <h3 className="font-serif-zen text-[1.25rem] font-medium leading-snug text-ink">
                Lời nhắc từ chính bạn
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                {activeAlert.sample.kind === 'achievement'
                  ? 'Bạn từng làm được: '
                  : 'Bạn từng biết ơn: '}
                <span className="text-ink">“{activeAlert.sample.text}”</span>
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleCloseWithTransition(() => {
                      dismissAlertById(activeAlert.id);
                      navigate('/care/self-compassion');
                    })
                  }
                  className="zen-btn-primary !min-h-[36px] whitespace-nowrap px-3.5 py-1 text-xs"
                >
                  <span>Mở Tự bi &amp; Biết ơn</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCloseWithTransition(() => dismissAlertById(activeAlert.id))
                  }
                  className="zen-btn-secondary !min-h-[36px] whitespace-nowrap px-3 py-1 text-xs"
                >
                  <Check className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                  <span>Đã nhận</span>
                </button>
              </div>
            </>
          )}

          {activeAlert.kind === 'worry-time' && (
            <>
              <h3 className="font-serif-zen text-[1.25rem] font-medium leading-snug text-ink">
                Đã đến khung Giờ lo âu
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                {activeAlert.pendingCount > 0
                  ? `Bạn đang có ${activeAlert.pendingCount} điều gửi tạm trong hộp (${activeAlert.startTime}–${activeAlert.endTime}).`
                  : `Khung giờ ${activeAlert.startTime}–${activeAlert.endTime} đã sẵn sàng — mở xem khi bạn muốn nhé.`}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleCloseWithTransition(() => {
                      dismissAlertById(activeAlert.id);
                      navigate('/care/worry-time');
                    })
                  }
                  className="zen-btn-primary !min-h-[36px] whitespace-nowrap px-3.5 py-1 text-xs"
                >
                  <span>Mở Giờ lo âu</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCloseWithTransition(() => {
                      dismissAlertById(activeAlert.id);
                      void saveWorryTimeSettings({
                        lastBannerDismissedDate: getLocalDateKey(),
                      }).then(() => emitWorryTimeUpdated());
                    })
                  }
                  className="zen-btn-secondary !min-h-[36px] whitespace-nowrap px-3 py-1 text-xs"
                >
                  <Clock className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                  <span>Để sau</span>
                </button>
              </div>
            </>
          )}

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
                  className="zen-switch zen-switch-sm"
                >
                  <span className="zen-switch-thumb" aria-hidden="true" />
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
                          ? 'border-sage-deep/55 bg-surface text-sage-deep shadow-[0_1px_2px_rgba(43,42,38,0.08)] dark:bg-sage/20 dark:text-ink'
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

