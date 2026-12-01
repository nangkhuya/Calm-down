import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, BellOff, ChevronDown, ChevronUp, Volume2, VolumeX } from 'lucide-react';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { useReminders } from '../../hooks/useReminders.tsx';
import {
  REMINDER_SOUND_OPTIONS,
  type ReminderSoundId,
} from './reminderSoundService.ts';

interface NotificationSettingsCardProps {
  onStatusMessage?: (message: string) => void;
}

export const NotificationSettingsCard: React.FC<NotificationSettingsCardProps> = ({
  onStatusMessage,
}) => {
  const location = useLocation();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const {
    state,
    notificationPermission,
    soundPreference,
    toggleBrowserNotifications,
    sendTestNotification,
    triggerTestPopupAlert,
    updateSoundPreference,
    previewReminderSound,
  } = useReminders();
  const { settings: narrationSettings } = useNarrationSettings();

  useEffect(() => {
    if (location.hash === '#notification-sound' && sectionRef.current) {
      sectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [location.hash]);

  const handleToggleBrowserNotification = async () => {
    const res = await toggleBrowserNotifications();
    onStatusMessage?.(res.message);
  };

  const handleSendTest = async () => {
    const res = await sendTestNotification();
    onStatusMessage?.(res.message);
  };

  const handleToggleSoundEnabled = () => {
    const nextEnabled = !(soundPreference.enabled && soundPreference.soundId !== 'silent');
    const nextSoundId: ReminderSoundId =
      nextEnabled && soundPreference.soundId === 'silent'
        ? 'soft-harp'
        : soundPreference.soundId;
    updateSoundPreference({ enabled: nextEnabled, soundId: nextSoundId });
    if (nextEnabled) {
      const { globalMuted } = previewReminderSound(nextSoundId);
      if (globalMuted) {
        onStatusMessage?.(
          'Đã bật âm thanh thông báo. Lưu ý: âm thanh toàn ứng dụng đang tắt ở thanh trên cùng.'
        );
      }
    }
  };

  const handleSelectSound = (soundId: ReminderSoundId) => {
    const nextEnabled = soundId !== 'silent';
    updateSoundPreference({ soundId, enabled: nextEnabled });
    if (nextEnabled) {
      const { globalMuted } = previewReminderSound(soundId);
      if (globalMuted) {
        onStatusMessage?.(
          'Đã chọn kiểu âm thanh mới. Hãy mở loa ở thanh trên cùng để nghe thử.'
        );
      }
    }
  };

  const handlePreviewPopup = () => {
    const { globalMuted } = triggerTestPopupAlert();
    if (globalMuted && soundPreference.enabled && soundPreference.soundId !== 'silent') {
      onStatusMessage?.(
        'Đã hiển thị popup nhắc lịch bên phải. Âm thanh toàn ứng dụng hiện đang tắt.'
      );
    }
  };

  const notificationStateText =
    notificationPermission === 'unsupported'
      ? 'Trình duyệt không hỗ trợ thông báo hệ thống'
      : notificationPermission === 'denied'
        ? 'Quyền thông báo trình duyệt đang bị chặn'
        : state.browserNotificationEnabled && notificationPermission === 'granted'
          ? 'Đang bật thông báo trình duyệt'
          : 'Đang tắt · chỉ nhắc nhẹ khi mở ứng dụng';

  return (
    <section
      id="notification-sound"
      ref={sectionRef}
      aria-labelledby="notification-sound-heading"
      className="zen-card p-4 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOptionsOpen((prev) => !prev)}
          aria-expanded={optionsOpen}
          aria-controls="notification-sound-options-panel"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-sage-deep"
        >
          {soundPreference.enabled && soundPreference.soundId !== 'silent' ? (
            <Volume2 className="h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <VolumeX className="h-5 w-5 shrink-0 text-ink-faint" strokeWidth={1.6} aria-hidden="true" />
          )}
          <h2
            id="notification-sound-heading"
            className="font-serif-zen text-xl font-medium text-ink sm:text-[1.375rem]"
          >
            Thông báo &amp; Âm thanh
          </h2>
        </button>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={soundPreference.enabled && soundPreference.soundId !== 'silent'}
            aria-label="Bật hoặc tắt âm thanh thông báo nhắc lịch"
            onClick={handleToggleSoundEnabled}
            className="zen-switch"
          >
            <span className="zen-switch-thumb" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setOptionsOpen((prev) => !prev)}
            aria-expanded={optionsOpen}
            aria-controls="notification-sound-options-panel"
            aria-label={
              optionsOpen
                ? 'Thu gọn tùy chọn thông báo và âm thanh'
                : 'Mở rộng tùy chọn thông báo và âm thanh'
            }
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                optionsOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {optionsOpen && (
        <div
          id="notification-sound-options-panel"
          className="mt-5 space-y-4 border-t border-hairline pt-5"
        >
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Chọn kiểu âm thanh thông báo"
          >
            {REMINDER_SOUND_OPTIONS.map((option) => {
              const isSelected =
                option.id === 'silent'
                  ? !soundPreference.enabled || soundPreference.soundId === 'silent'
                  : soundPreference.enabled && soundPreference.soundId === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectSound(option.id)}
                  className={`min-h-[36px] whitespace-nowrap px-3.5 py-1 text-xs font-medium ${
                    isSelected
                      ? 'zen-btn-glass-active'
                      : 'zen-btn-glass text-ink-soft hover:text-ink'
                  }`}
                >
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          {narrationSettings.muted &&
            soundPreference.enabled &&
            soundPreference.soundId !== 'silent' && (
              <p className="text-xs text-ink-faint">
                Âm thanh toàn ứng dụng đang tắt (biểu tượng loa trên thanh đầu trang).
              </p>
            )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-reminder-popup-trigger="true"
              onClick={handlePreviewPopup}
              className="zen-btn-secondary !min-h-[38px] whitespace-nowrap px-3.5 py-1.5 text-xs"
            >
              <Bell className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
              <span>Xem thử popup</span>
            </button>

            {soundPreference.enabled && soundPreference.soundId !== 'silent' && (
              <button
                type="button"
                onClick={() => {
                  const { globalMuted } = previewReminderSound();
                  if (globalMuted) {
                    onStatusMessage?.('Âm thanh toàn ứng dụng đang tắt ở thanh trên cùng.');
                  }
                }}
                className="zen-btn-glass min-h-[38px] whitespace-nowrap px-3.5 py-1.5 text-xs text-ink-soft hover:text-ink"
              >
                <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>Nghe thử âm</span>
              </button>
            )}
          </div>

          {/* Browser System Notification Subsection */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
            <div className="flex min-w-0 items-center gap-2 text-xs text-ink-soft">
              {state.browserNotificationEnabled && notificationPermission === 'granted' ? (
                <Bell className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <BellOff className="h-3.5 w-3.5 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>
                <strong className="font-medium text-ink">Thông báo hệ thống:</strong>{' '}
                {notificationStateText}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={state.browserNotificationEnabled && notificationPermission === 'granted'}
                aria-label="Bật hoặc tắt thông báo trình duyệt"
                onClick={() => void handleToggleBrowserNotification()}
                disabled={notificationPermission === 'unsupported'}
                className="zen-switch disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="zen-switch-thumb" aria-hidden="true" />
              </button>

              {state.browserNotificationEnabled && notificationPermission === 'granted' && (
                <button
                  type="button"
                  data-reminder-popup-trigger="true"
                  onClick={() => void handleSendTest()}
                  className="zen-btn-glass min-h-[36px] whitespace-nowrap px-3 py-1 text-xs text-ink-soft hover:text-ink"
                >
                  Thử hệ thống
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end border-t border-hairline/70 pt-3">
            <button
              type="button"
              onClick={() => setOptionsOpen(false)}
              aria-label="Thu gọn Thông báo & Âm thanh"
              title="Thu gọn"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
            >
              <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
