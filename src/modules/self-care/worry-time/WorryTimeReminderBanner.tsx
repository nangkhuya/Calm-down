import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Clock, X } from 'lucide-react';
import {
  dispatchGentleNotification,
  getNotificationPermission,
} from '../../reminders/notificationService.ts';
import {
  getWorryTimeSettings,
  listWorryTimeItems,
  listWorryTimeSessions,
  saveWorryTimeSettings,
} from '../../../services/storage/therapyStorage.ts';
import type { WorryTimeSettings } from '../../../types/selfCare.ts';
import {
  formatEndTime,
  getLocalDateKey,
  hasClosedWorryTimeToday,
  shouldDispatchWorryTimeNotification,
  shouldShowWorryTimeAppReminder,
  WORRY_TIME_UPDATED_EVENT,
} from './worryTimeSchedule.ts';

export const WorryTimeReminderBanner: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [showBanner, setShowBanner] = useState(false);
  const [settings, setSettings] = useState<WorryTimeSettings | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const checkSchedule = useCallback(async () => {
    try {
      const now = new Date();
      const [cfg, items, sessions] = await Promise.all([
        getWorryTimeSettings(),
        listWorryTimeItems(),
        listWorryTimeSessions(),
      ]);

      const pending = items.filter((i) => i.disposition === 'pending').length;
      const closedToday = hasClosedWorryTimeToday(sessions, now);

      setSettings(cfg);
      setPendingCount(pending);

      if (shouldDispatchWorryTimeNotification(cfg, now)) {
        const perm = getNotificationPermission();
        if (perm === 'granted') {
          const endLabel = formatEndTime(cfg.startTime, cfg.durationMinutes);
          const result = await dispatchGentleNotification({
            title: 'AN TÂM · Đã đến Giờ lo âu',
            body:
              pending > 0
                ? `Khung giờ ${cfg.startTime}–${endLabel}: bạn có ${pending} điều đang chờ trong hộp.`
                : `Khung giờ ${cfg.startTime}–${endLabel} đã đến. Mở hộp nếu bạn muốn xem lại nhé.`,
            tag: `antam-worry-time-${getLocalDateKey(now)}`,
            onClick: () => navigate('/care/worry-time'),
          });
          if (result.sent) {
            await saveWorryTimeSettings({ lastNotifiedDate: getLocalDateKey(now) });
          }
        }
      }

      const canNotifyViaBrowser =
        cfg.browserNotificationEnabled && getNotificationPermission() === 'granted';

      if (
        !canNotifyViaBrowser &&
        !location.pathname.startsWith('/care/worry-time') &&
        shouldShowWorryTimeAppReminder(cfg, pending, closedToday, now)
      ) {
        setShowBanner(true);
      } else {
        setShowBanner(false);
      }
    } catch {
      // Silent fail for non-blocking background reminder check
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    void checkSchedule();
    const interval = window.setInterval(() => void checkSchedule(), 30_000);
    const onUpdate = () => void checkSchedule();
    window.addEventListener(WORRY_TIME_UPDATED_EVENT, onUpdate);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener(WORRY_TIME_UPDATED_EVENT, onUpdate);
    };
  }, [checkSchedule]);

  if (!showBanner || !settings) return null;

  const endTimeLabel = formatEndTime(settings.startTime, settings.durationMinutes);

  const handleDismissToday = async () => {
    setShowBanner(false);
    await saveWorryTimeSettings({ lastBannerDismissedDate: getLocalDateKey() });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-[var(--text-primary)]">
          <Clock className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>
            Khung <strong>Giờ lo âu</strong> ({settings.startTime}–{endTimeLabel}) đã đến
            {pendingCount > 0
              ? ` · bạn đang có ${pendingCount} điều gửi tạm trong hộp.`
              : ' · mở xem khi nào bạn thấy sẵn sàng nhé.'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowBanner(false);
              navigate('/care/worry-time');
            }}
            className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Mở Giờ lo âu
          </button>
          <button
            type="button"
            onClick={() => void handleDismissToday()}
            aria-label="Để sau"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Để sau</span>
          </button>
        </div>
      </div>
    </div>
  );
};
