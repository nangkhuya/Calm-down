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
import {
  clearReminderSoundPreference,
  loadReminderSoundPreference,
  playReminderNotificationSound,
  REMINDER_SOUND_EVENT,
  REMINDER_SOUND_STORAGE_KEY,
  saveReminderSoundPreference,
  unlockReminderSoundAudio,
  type ReminderSoundId,
  type ReminderSoundPreference,
} from '../modules/reminders/reminderSoundService.ts';
import { loadNarrationSettings } from '../services/audio/narrationService.ts';
import type { ReminderActivity, ReminderStoreState } from '../types/index.ts';
import type { SelfKindnessReminderSample } from '../services/storage/therapyStorage.ts';

export type { BrowserNotificationPermission, ReminderSoundId, ReminderSoundPreference };

export type ActiveReminderAlert =
  | {
      id: string;
      kind: 'activity';
      activity: ReminderActivity;
      triggeredAt: number;
      reason: 'scheduled' | 'snoozed' | 'preview';
    }
  | {
      id: string;
      kind: 'worry-time';
      startTime: string;
      endTime: string;
      pendingCount: number;
      triggeredAt: number;
      reason: 'scheduled' | 'preview';
    }
  | {
      id: string;
      kind: 'self-kindness';
      sample: SelfKindnessReminderSample;
      triggeredAt: number;
      reason: 'app-open' | 'preview';
    };

export interface PushUnifiedAlertOptions {
  playSound?: boolean;
  priorityFront?: boolean;
  requireUserActivation?: boolean;
}

interface RemindersContextValue {
  state: ReminderStoreState;
  activeAlert: ActiveReminderAlert | null;
  alertQueueCount: number;
  practicingActivity: ReminderActivity | null;
  notificationPermission: BrowserNotificationPermission;
  soundPreference: ReminderSoundPreference;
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
  dismissAlertById: (id: string) => void;
  pushUnifiedAlert: (alert: ActiveReminderAlert, options?: PushUnifiedAlertOptions) => void;
  openPracticeModal: (activity: ReminderActivity) => void;
  closePracticeModal: () => void;
  toggleBrowserNotifications: () => Promise<{ ok: boolean; message: string }>;
  sendTestNotification: () => Promise<{ ok: boolean; message: string }>;
  triggerTestPopupAlert: (activity?: ReminderActivity) => { playedSound: boolean; globalMuted: boolean };
  updateSoundPreference: (patch: Partial<ReminderSoundPreference>) => ReminderSoundPreference;
  previewReminderSound: (soundId?: ReminderSoundId) => { played: boolean; globalMuted: boolean };
  clearRemindersData: () => void;
}

const RemindersContext = createContext<RemindersContextValue | null>(null);

export const RemindersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ReminderStoreState>(() => loadReminderState());
  const stateRef = useRef<ReminderStoreState>(state);
  const [alertQueue, setAlertQueue] = useState<ActiveReminderAlert[]>([]);
  const [practicingActivity, setPracticingActivity] = useState<ReminderActivity | null>(null);
  const activeAlert = alertQueue[0] ?? null;
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermission>(() => getNotificationPermission());
  const [soundPreference, setSoundPreference] = useState<ReminderSoundPreference>(() =>
    loadReminderSoundPreference()
  );
  const soundPreferenceRef = useRef<ReminderSoundPreference>(soundPreference);

  // Keep ref synchronized and persist to localStorage
  useEffect(() => {
    stateRef.current = state;
    saveReminderState(state);
  }, [state]);

  useEffect(() => {
    soundPreferenceRef.current = soundPreference;
  }, [soundPreference]);

  useEffect(() => {
    const handleSoundEvent = (e: Event) => {
      const custom = e as CustomEvent<ReminderSoundPreference>;
      if (custom.detail) {
        soundPreferenceRef.current = custom.detail;
        setSoundPreference(custom.detail);
      } else {
        const loaded = loadReminderSoundPreference();
        soundPreferenceRef.current = loaded;
        setSoundPreference(loaded);
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === REMINDER_SOUND_STORAGE_KEY || e.key === null) {
        const loaded = loadReminderSoundPreference();
        soundPreferenceRef.current = loaded;
        setSoundPreference(loaded);
      }
    };
    const handleGestureUnlock = () => {
      unlockReminderSoundAudio();
    };
    window.addEventListener(REMINDER_SOUND_EVENT, handleSoundEvent);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('pointerdown', handleGestureUnlock, { passive: true, once: true });
    window.addEventListener('keydown', handleGestureUnlock, { passive: true, once: true });
    return () => {
      window.removeEventListener(REMINDER_SOUND_EVENT, handleSoundEvent);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('pointerdown', handleGestureUnlock);
      window.removeEventListener('keydown', handleGestureUnlock);
    };
  }, []);

  const pushUnifiedAlert = useCallback(
    (alert: ActiveReminderAlert, options?: PushUnifiedAlertOptions) => {
      let inserted = false;
      setAlertQueue((prev) => {
        const alreadyExists = prev.some((item) => item.id === alert.id);
        if (alreadyExists && !options?.priorityFront) {
          // Keep existing position while updating payload quietly
          return prev.map((item) => (item.id === alert.id ? alert : item));
        }
        inserted = true;
        const filtered = prev.filter((item) => item.id !== alert.id);
        return options?.priorityFront ? [alert, ...filtered] : [...filtered, alert];
      });

      if (options?.playSound !== false && (inserted || options?.priorityFront)) {
        const globalMuted = loadNarrationSettings().muted;
        playReminderNotificationSound(soundPreferenceRef.current, {
          globalMuted,
          requireUserActivation: options?.requireUserActivation ?? true,
        });
      }
    },
    []
  );

  const dismissAlertById = useCallback((id: string) => {
    setAlertQueue((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const openPracticeModal = useCallback((activity: ReminderActivity) => {
    setPracticingActivity(activity);
    setAlertQueue((prev) => prev.filter((item) => item.id !== `activity:${activity.id}`));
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
    pushUnifiedAlert(
      {
        id: `activity:${due.activity.id}`,
        kind: 'activity',
        activity: due.activity,
        triggeredAt: now.getTime(),
        reason: due.reason,
      },
      { playSound: true, requireUserActivation: true }
    );

    if (nextState.browserNotificationEnabled) {
      const currentPerm = getNotificationPermission();
      setNotificationPermission(currentPerm);
      if (currentPerm === 'granted') {
        void sendActivityReminderNotification(due.activity, () => {
          openPracticeModal(due.activity);
        });
      }
    }
  }, [openPracticeModal, pushUnifiedAlert]);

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
    setAlertQueue((prev) => prev.filter((item) => item.id !== `activity:${id}`));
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
    setAlertQueue((prev) => prev.filter((item) => item.id !== `activity:${id}`));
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
    setAlertQueue((prev) => prev.filter((item) => item.id !== `activity:${id}`));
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
    setAlertQueue((prev) => prev.filter((item) => item.id !== `activity:${id}`));
  }, []);

  const dismissAlert = useCallback(() => {
    setAlertQueue((prev) => prev.slice(1));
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

  const updateSoundPreference = useCallback(
    (patch: Partial<ReminderSoundPreference>): ReminderSoundPreference => {
      const next = saveReminderSoundPreference(patch);
      soundPreferenceRef.current = next;
      setSoundPreference(next);
      return next;
    },
    []
  );

  const previewReminderSound = useCallback(
    (soundId?: ReminderSoundId): { played: boolean; globalMuted: boolean } => {
      unlockReminderSoundAudio();
      const globalMuted = loadNarrationSettings().muted;
      const played = playReminderNotificationSound(soundPreferenceRef.current, {
        globalMuted,
        forcePlayEvenIfDisabled: true,
        overrideSoundId: soundId,
      });
      return { played, globalMuted };
    },
    []
  );

  const triggerTestPopupAlert = useCallback(
    (activity?: ReminderActivity): { playedSound: boolean; globalMuted: boolean } => {
      unlockReminderSoundAudio();
      const targetActivity =
        activity ??
        stateRef.current.activities.find((a) => a.enabled) ??
        stateRef.current.activities[0] ?? {
          id: 'preview-breathe',
          title: 'Ngồi thở',
          description: 'Dừng lại vài phút theo dõi hơi thở vào – ra',
          times: ['08:00'],
          enabled: true,
          customMessage: 'Thả lỏng đôi vai, dừng lại một nhịp để theo dõi hơi thở vào – ra tự nhiên.',
          isDefault: true,
        };

      pushUnifiedAlert(
        {
          id: `activity:${targetActivity.id}`,
          kind: 'activity',
          activity: targetActivity,
          triggeredAt: Date.now(),
          reason: 'preview',
        },
        { playSound: false, priorityFront: true }
      );

      const globalMuted = loadNarrationSettings().muted;
      const playedSound = playReminderNotificationSound(soundPreferenceRef.current, {
        globalMuted,
      });
      return { playedSound, globalMuted };
    },
    [pushUnifiedAlert]
  );

  const sendTestNotification = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const perm = getNotificationPermission();
    setNotificationPermission(perm);
    triggerTestPopupAlert();

    const result = await dispatchGentleNotification({
      title: 'AN TÂM · Nhịp chánh niệm',
      body: 'Đây là thông báo thử nhẹ nhàng. Dừng lại một hơi thở nhé.',
      tag: 'antam-reminder-test',
    });

    if (result.sent) {
      return {
        ok: true,
        message: 'Đã hiển thị popup nhắc lịch bên phải và gửi thông báo trình duyệt.',
      };
    }

    if (result.reason === 'unsupported') {
      return {
        ok: false,
        message: 'Đã mở popup trong ứng dụng. Trình duyệt hiện tại không hỗ trợ API thông báo hệ thống.',
      };
    }
    if (result.reason === 'permission_denied') {
      return {
        ok: false,
        message: 'Đã mở popup trong ứng dụng. Quyền thông báo trình duyệt đang bị chặn.',
      };
    }
    if (result.reason === 'permission_not_granted') {
      return {
        ok: false,
        message: 'Đã mở popup trong ứng dụng. Vui lòng cấp quyền nếu bạn muốn nhận thêm thông báo hệ thống.',
      };
    }
    return {
      ok: false,
      message: 'Đã mở popup trong ứng dụng, nhưng chưa thể gửi thông báo hệ thống.',
    };
  }, [triggerTestPopupAlert]);

  const clearRemindersData = useCallback(() => {
    clearReminderStorage();
    const resetSound = clearReminderSoundPreference();
    soundPreferenceRef.current = resetSound;
    setSoundPreference(resetSound);
    setState(createDefaultReminderState());
    setAlertQueue([]);
    setPracticingActivity(null);
  }, []);

  const progress = useMemo(() => getDailyProgress(state), [state]);
  const nextReminder = useMemo(() => getNextUpcomingReminder(state), [state]);

  const value: RemindersContextValue = {
    state,
    activeAlert,
    alertQueueCount: alertQueue.length,
    practicingActivity,
    notificationPermission,
    soundPreference,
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
    dismissAlertById,
    pushUnifiedAlert,
    openPracticeModal,
    closePracticeModal,
    toggleBrowserNotifications,
    sendTestNotification,
    triggerTestPopupAlert,
    updateSoundPreference,
    previewReminderSound,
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
