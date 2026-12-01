import React, { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useReminders } from '../../../hooks/useReminders.tsx';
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
import {
  formatEndTime,
  getLocalDateKey,
  hasClosedWorryTimeToday,
  shouldDispatchWorryTimeNotification,
  shouldShowWorryTimeAppReminder,
  WORRY_TIME_UPDATED_EVENT,
} from './worryTimeSchedule.ts';

const WORRY_TIME_ALERT_ID = 'worry-time';

export const WorryTimeReminderBanner: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    state: reminderState,
    pushUnifiedAlert,
    dismissAlertById,
  } = useReminders();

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
      const unifiedConfig = {
        ...cfg,
        browserNotificationEnabled: reminderState.browserNotificationEnabled,
      };
      const endLabel = formatEndTime(cfg.startTime, cfg.durationMinutes);

      if (shouldDispatchWorryTimeNotification(unifiedConfig, now)) {
        const perm = getNotificationPermission();
        if (perm === 'granted') {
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

      if (
        !location.pathname.startsWith('/care/worry-time') &&
        shouldShowWorryTimeAppReminder(unifiedConfig, pending, closedToday, now)
      ) {
        pushUnifiedAlert(
          {
            id: WORRY_TIME_ALERT_ID,
            kind: 'worry-time',
            startTime: cfg.startTime,
            endTime: endLabel,
            pendingCount: pending,
            triggeredAt: now.getTime(),
            reason: 'scheduled',
          },
          { playSound: true, requireUserActivation: true }
        );
      } else {
        dismissAlertById(WORRY_TIME_ALERT_ID);
      }
    } catch {
      // Silent fail for non-blocking background reminder check
    }
  }, [
    dismissAlertById,
    location.pathname,
    navigate,
    pushUnifiedAlert,
    reminderState.browserNotificationEnabled,
  ]);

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

  return null;
};

