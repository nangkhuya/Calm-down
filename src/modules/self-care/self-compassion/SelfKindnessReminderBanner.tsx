import React, { useEffect, useRef } from 'react';
import { useMindfulnessBell } from '../../../hooks/useMindfulnessBell.tsx';
import { useReminders } from '../../../hooks/useReminders.tsx';
import { pickRandomSelfKindnessReminder } from '../../../services/storage/therapyStorage.ts';

/**
 * Kích hoạt 1 lời nhắc từ chính người dùng khi mở app thông qua hệ thống thông báo
 * đồng bộ chung (ReminderBanner + Thông báo & Âm thanh).
 * Chỉ lấy từ mục Biết ơn / Điều đã làm được (gratitude_achievements),
 * tuyệt đối không lấy từ nhật ký cảm xúc hay Thought Record.
 */
export const SelfKindnessReminderBanner: React.FC = () => {
  const { pushUnifiedAlert } = useReminders();
  const { popupOpen: bellPopupOpen } = useMindfulnessBell();
  const dispatchedRef = useRef(false);

  useEffect(() => {
    if (dispatchedRef.current || bellPopupOpen) return;
    let active = true;
    const timerId = window.setTimeout(() => {
      if (!active || dispatchedRef.current) return;
      void pickRandomSelfKindnessReminder().then((picked) => {
        if (!active || dispatchedRef.current || !picked) return;
        dispatchedRef.current = true;
        pushUnifiedAlert(
          {
            id: 'self-kindness',
            kind: 'self-kindness',
            sample: picked,
            triggeredAt: Date.now(),
            reason: 'app-open',
          },
          { playSound: true, requireUserActivation: true }
        );
      });
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [bellPopupOpen, pushUnifiedAlert]);

  return null;
};

