import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  clearReminderStorage,
  createDefaultReminderState,
  ensureDailyRollover,
  findDueReminder,
  getDailyProgress,
  getNextUpcomingReminder,
  loadReminderState,
  normalizeTimes,
  saveReminderState,
  SNOOZE_DURATION_MS,
} from '../modules/reminders/reminderEngine.ts';
import {
  type BrowserNotificationPermission,
  dispatchGentleNotification,
  getNotificationPermission,
  requestNotificationPermission,
  sendActivityReminderNotification,
} from '../modules/reminders/notificationService.ts';
import type { ReminderActivity, ReminderStoreState } from '../types/index.ts';

export type { BrowserNotificationPermission };

interface ActiveReminderAlert {
  activity: ReminderActivity;
  triggeredAt: number;
  reason: 'scheduled' | 'snoozed';
}

interface RemindersContextValue {
  state: ReminderStoreState;
  activeAlert: ActiveReminderAlert | null;
  practicingActivity: ReminderActivity | null;
  notificationPermission: BrowserNotificationPermission;
  progress: { completed: number; total: number; ratio: number };
  nextReminder: { activity: ReminderActivity; time: string } | null;
  toggleActivityEnabled: (id: string) => void;
  updateActivity: (
    id: string,
    patch: Partial<Pick<ReminderActivity, 'title' | 'description' | 'times' | 'customMessage' | 'enabled'>>
  ) => void;
  addCustomActivity: (input: {
    title: string;
    description: string;
    times: string[];
    customMessage: string;
  }) => void;
  deleteActivity: (id: string) => void;
  toggleCompletedToday: (id: string) => void;
  markCompletedToday: (id: string) => void;
  snooze10Minutes: (id: string) => void;
  dismissAlert: () => void;
  openPracticeModal: (activity: ReminderActivity) => void;
  closePracticeModal: () => void;
  toggleBrowserNotifications: () => Promise<{ ok: boolean; message: string }>;
  sendTestNotification: () => Promise<{ ok: boolean; message: string }>;
  clearRemindersData: () => void;
}

const RemindersContext = createContext<RemindersContextValue | null>(null);

export const RemindersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ReminderStoreState>(() => loadReminderState());
  const stateRef = useRef<ReminderStoreState>(state);
  const [activeAlert, setActiveAlert] = useState<ActiveReminderAlert | null>(null);
  const [practicingActivity, setPracticingActivity] = useState<ReminderActivity | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermission>(() => getNotificationPermission());

  // Keep ref synchronized and persist to localStorage
  useEffect(() => {
    stateRef.current = state;
    saveReminderState(state);
  }, [state]);

  const openPracticeModal = useCallback((activity: ReminderActivity) => {
    setPracticingActivity(activity);
    setActiveAlert((curr) => (curr?.activity.id === activity.id ? null : curr));
  }, []);

  // Evaluate due reminders and midnight local rollover cleanly outside state updater
  const evaluateReminders = useCallback(() => {
    const now = new Date();
    const currentState = stateRef.current;
    const rolled = ensureDailyRollover(currentState, now);
    const due = findDueReminder(rolled, now);

    if (!due) {
      if (rolled !== currentState) {
        stateRef.current = rolled;
        setState(rolled);
      }
      return;
    }

    const nextSnoozed = { ...rolled.daily.snoozedUntil };
    if (due.reason === 'snoozed') {
      delete nextSnoozed[due.activity.id];
    }

    const nextTriggered = {
      ...rolled.daily.triggeredSlots,
      ...(due.reason === 'scheduled' ? { [due.slotKey]: true } : {}),
    };

    const nextState: ReminderStoreState = {
      ...rolled,
      daily: {
        ...rolled.daily,
        snoozedUntil: nextSnoozed,
        triggeredSlots: nextTriggered,
      },
    };

    stateRef.current = nextState;
    setState(nextState);
    setActiveAlert({
      activity: due.activity,
      triggeredAt: now.getTime(),
      reason: due.reason,
    });

    if (nextState.browserNotificationEnabled) {
      const currentPerm = getNotificationPermission();
      setNotificationPermission(currentPerm);
      if (currentPerm === 'granted') {
        void sendActivityReminderNotification(due.activity, () => {
          openPracticeModal(due.activity);
        });
      }
    }
  }, [openPracticeModal]);

  useEffect(() => {
    evaluateReminders();
    const interval = window.setInterval(evaluateReminders, 10_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNotificationPermission(getNotificationPermission());
        evaluateReminders();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let permStatus: PermissionStatus | null = null;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      void navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          permStatus = status;
          status.onchange = () => {
            setNotificationPermission(getNotificationPermission());
          };
        })
        .catch(() => {
          // Permissions query for notifications may not be supported in all browsers
        });
    }

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [evaluateReminders]);

  const toggleActivityEnabled = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      ),
    }));
  }, []);

  const updateActivity = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<ReminderActivity, 'title' | 'description' | 'times' | 'customMessage' | 'enabled'>
      >
    ) => {
      setState((prev) => ({
        ...prev,
        activities: prev.activities.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            title: patch.title !== undefined ? patch.title.trim() || item.title : item.title,
            description:
              patch.description !== undefined ? patch.description.trim() : item.description,
            times: patch.times !== undefined ? normalizeTimes(patch.times) : item.times,
            customMessage:
              patch.customMessage !== undefined ? patch.customMessage.trim() : item.customMessage,
            enabled: patch.enabled !== undefined ? patch.enabled : item.enabled,
          };
        }),
      }));
    },
    []
  );

  const addCustomActivity = useCallback(
    (input: {
      title: string;
      description: string;
      times: string[];
      customMessage: string;
    }) => {
      const cleanTitle = input.title.trim();
      if (!cleanTitle) return;
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `custom-${crypto.randomUUID()}`
          : `custom-${Date.now()}`;
      const newActivity: ReminderActivity = {
        id,
        title: cleanTitle,
        description: input.description.trim() || 'Khoảng dừng nhẹ nhàng trong ngày',
        times: normalizeTimes(input.times),
        enabled: true,
        customMessage:
          input.customMessage.trim() ||
          `Dành vài phút cho "${cleanTitle}" trong sự chú tâm dịu dàng.`,
        isDefault: false,
      };
      setState((prev) => ({
        ...prev,
        activities: [...prev.activities, newActivity],
      }));
    },
    []
  );

  const deleteActivity = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.filter((item) => item.id !== id),
      daily: {
        ...prev.daily,
        completedIds: prev.daily.completedIds.filter((cid) => cid !== id),
      },
    }));
    setActiveAlert((curr) => (curr?.activity.id === id ? null : curr));
  }, []);

  const markCompletedToday = useCallback((id: string) => {
    setState((prev) => {
      const rolled = ensureDailyRollover(prev);
      const completedSet = new Set(rolled.daily.completedIds);
      completedSet.add(id);
      const nextSnoozed = { ...rolled.daily.snoozedUntil };
      delete nextSnoozed[id];
      return {
        ...rolled,
        daily: {
          ...rolled.daily,
          completedIds: Array.from(completedSet),
          snoozedUntil: nextSnoozed,
        },
      };
    });
    setActiveAlert((curr) => (curr?.activity.id === id ? null : curr));
  }, []);

  const toggleCompletedToday = useCallback((id: string) => {
    setState((prev) => {
      const rolled = ensureDailyRollover(prev);
      const exists = rolled.daily.completedIds.includes(id);
      const nextCompleted = exists
        ? rolled.daily.completedIds.filter((cid) => cid !== id)
        : [...rolled.daily.completedIds, id];
      const nextSnoozed = { ...rolled.daily.snoozedUntil };
      if (!exists) {
        delete nextSnoozed[id];
      }
      return {
        ...rolled,
        daily: {
          ...rolled.daily,
          completedIds: nextCompleted,
          snoozedUntil: nextSnoozed,
        },
      };
    });
    setActiveAlert((curr) => (curr?.activity.id === id ? null : curr));
  }, []);

  const snooze10Minutes = useCallback((id: string) => {
    const snoozeTarget = Date.now() + SNOOZE_DURATION_MS;
    setState((prev) => {
      const rolled = ensureDailyRollover(prev);
      return {
        ...rolled,
        daily: {
          ...rolled.daily,
          snoozedUntil: {
            ...rolled.daily.snoozedUntil,
            [id]: snoozeTarget,
          },
        },
      };
    });
    setActiveAlert((curr) => (curr?.activity.id === id ? null : curr));
  }, []);

  const dismissAlert = useCallback(() => {
    setActiveAlert(null);
  }, []);

  const closePracticeModal = useCallback(() => {
    setPracticingActivity(null);
  }, []);

  const toggleBrowserNotifications = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const currentPermission = getNotificationPermission();
    setNotificationPermission(currentPermission);

    if (currentPermission === 'unsupported') {
      return {
        ok: false,
        message:
          'Trình duyệt hiện tại chưa hỗ trợ thông báo hệ thống. Lời nhắc trong ứng dụng vẫn hoạt động bình thường.',
      };
    }

    if (state.browserNotificationEnabled) {
      setState((prev) => ({ ...prev, browserNotificationEnabled: false }));
      return {
        ok: true,
        message:
          'Đã tắt thông báo trình duyệt. Bạn vẫn sẽ thấy lời nhắc nhẹ khi đang mở ứng dụng.',
      };
    }

    const permission = await requestNotificationPermission();
    setNotificationPermission(permission);

    if (permission === 'granted') {
      setState((prev) => ({ ...prev, browserNotificationEnabled: true }));
      return {
        ok: true,
        message: 'Đã bật thông báo trình duyệt cho các giờ nhắc chánh niệm.',
      };
    }

    return {
      ok: false,
      message:
        permission === 'denied'
          ? 'Quyền thông báo đang bị trình duyệt chặn. Bạn có thể cấp lại trong cài đặt trang web hoặc dùng lời nhắc ngay trong ứng dụng.'
          : 'Bạn chưa cấp quyền thông báo trình duyệt. AN TÂM sẽ tiếp tục nhắc nhẹ khi bạn mở ứng dụng.',
    };
  }, [state.browserNotificationEnabled]);

  const sendTestNotification = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const perm = getNotificationPermission();
    setNotificationPermission(perm);

    const result = await dispatchGentleNotification({
      title: 'AN TÂM · Nhịp chánh niệm',
      body: 'Đây là thông báo thử nhẹ nhàng. Dừng lại một hơi thở nhé.',
      tag: 'antam-reminder-test',
    });

    if (result.sent) {
      return {
        ok: true,
        message: 'Đã gửi một thông báo thử nhẹ nhàng qua trình duyệt.',
      };
    }

    if (result.reason === 'unsupported') {
      return {
        ok: false,
        message: 'Trình duyệt hiện tại không hỗ trợ API thông báo.',
      };
    }
    if (result.reason === 'permission_denied') {
      return {
        ok: false,
        message: 'Quyền thông báo đang bị chặn trong cài đặt trình duyệt.',
      };
    }
    if (result.reason === 'permission_not_granted') {
      return {
        ok: false,
        message: 'Chưa có quyền gửi thông báo. Vui lòng bật và cho phép thông báo trước.',
      };
    }
    return {
      ok: false,
      message: 'Chưa thể gửi thông báo trình duyệt trong ngữ cảnh hiện tại.',
    };
  }, []);

  const clearRemindersData = useCallback(() => {
    clearReminderStorage();
    setState(createDefaultReminderState());
    setActiveAlert(null);
    setPracticingActivity(null);
  }, []);

  const progress = useMemo(() => getDailyProgress(state), [state]);
  const nextReminder = useMemo(() => getNextUpcomingReminder(state), [state]);

  const value: RemindersContextValue = {
    state,
    activeAlert,
    practicingActivity,
    notificationPermission,
    progress,
    nextReminder,
    toggleActivityEnabled,
    updateActivity,
    addCustomActivity,
    deleteActivity,
    toggleCompletedToday,
    markCompletedToday,
    snooze10Minutes,
    dismissAlert,
    openPracticeModal,
    closePracticeModal,
    toggleBrowserNotifications,
    sendTestNotification,
    clearRemindersData,
  };

  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>;
};

export function useReminders(): RemindersContextValue {
  const ctx = useContext(RemindersContext);
  if (!ctx) {
    throw new Error('useReminders must be used within RemindersProvider');
  }
  return ctx;
}
