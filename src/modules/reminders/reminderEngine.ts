import type {
  ReminderActivity,
  ReminderDailyState,
  ReminderStoreState,
} from '../../types/index.ts';

export const REMINDER_STORAGE_KEY = 'antam:mindful-reminders:v1';
export const GARDEN_REMINDER_ID = 'mind-garden';
export const GARDEN_REMINDER_TITLE = 'Nhìn lại Vườn Tâm';
const GARDEN_REMINDER_SEEDED_KEY = 'antam:garden-reminder-seeded:v1';
export const SNOOZE_DURATION_MS = 10 * 60 * 1000;

export const DEFAULT_REMINDER_ACTIVITIES: ReminderActivity[] = [
  {
    id: 'write-note',
    title: 'Viết ghi chú',
    description: 'Chép lại cảm xúc, ý nghĩ hoặc điều biết ơn',
    times: ['21:00'],
    enabled: true,
    customMessage:
      'Dành vài phút chép lại cảm xúc còn đọng hoặc một điều nhỏ bạn thấy biết ơn hôm nay.',
    isDefault: true,
    targetRoute: '/care/worry-time',
  },
  {
    id: 'sit-breathe',
    title: 'Ngồi thở',
    description: 'Dừng lại vài phút theo dõi hơi thở vào – ra',
    times: ['08:00', '14:30'],
    enabled: true,
    customMessage:
      'Thả lỏng đôi vai, dừng lại một nhịp để theo dõi hơi thở vào – ra tự nhiên.',
    isDefault: true,
    targetRoute: '/practice',
  },
  {
    id: 'nature-gaze',
    title: 'Ngắm thiên nhiên',
    description: 'Nhìn cây xanh, mây trời, ánh nắng hay khu vườn',
    times: ['10:30'],
    enabled: true,
    customMessage:
      'Rời mắt khỏi màn hình một chút để ngắm khoảng trời, tán cây hay ánh nắng bên ngoài.',
    isDefault: true,
    targetRoute: '/sanctuary',
  },
  {
    id: 'barefoot-walk',
    title: 'Đi dạo chân đất',
    description: 'Chạm bước chân nhẹ nhàng trên mặt đất, cỏ, nền nhà mát',
    times: ['17:00'],
    enabled: true,
    customMessage:
      'Bước chậm rãi và cảm nhận từng điểm chạm mát lành dưới lòng bàn chân.',
    isDefault: true,
  },
  {
    id: 'listen-sutra',
    title: 'Nghe kinh',
    description: 'Lắng nghe bài kinh, lời giảng tĩnh tâm',
    times: ['19:30'],
    enabled: true,
    customMessage:
      'Mở một bài kinh hoặc lời giảng tĩnh tâm, ngồi yên lắng nghe trong không gian dịu nhẹ.',
    isDefault: true,
    targetRoute: '/sanctuary',
  },
  {
    id: 'mindful-bow',
    title: 'Lạy Phật',
    description: 'Thực hành lễ lạy chánh niệm, lắng dịu thân – tâm',
    times: ['06:30'],
    enabled: true,
    customMessage:
      'Thực hành lễ lạy chậm rãi trong chánh niệm, buông bớt căng thẳng nơi thân – tâm.',
    isDefault: true,
  },
  {
    id: GARDEN_REMINDER_ID,
    title: GARDEN_REMINDER_TITLE,
    description: 'Ghé thăm mảnh đất tâm nhẹ nhàng một phút mỗi ngày',
    times: ['20:00'],
    enabled: true,
    customMessage: 'Vườn có một cây đang cần được nhìn lại.',
    isDefault: true,
    targetRoute: '/care',
  },
];

export function getLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimeHHMM(now: Date = new Date()): string {
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function isValidTimeSlot(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

export function normalizeTimes(times: string[]): string[] {
  const unique = new Set<string>();
  for (const item of times) {
    const clean = item.trim();
    if (isValidTimeSlot(clean)) {
      unique.add(clean);
    }
  }
  return Array.from(unique).sort();
}

export function createEmptyDailyState(dateKey: string): ReminderDailyState {
  return {
    dateKey,
    completedIds: [],
    snoozedUntil: {},
    triggeredSlots: {},
  };
}

export function createDefaultReminderState(now: Date = new Date()): ReminderStoreState {
  return {
    activities: DEFAULT_REMINDER_ACTIVITIES.map((item) => ({
      ...item,
      times: [...item.times],
    })),
    daily: createEmptyDailyState(getLocalDateKey(now)),
    browserNotificationEnabled: false,
  };
}

export function ensureDailyRollover(
  state: ReminderStoreState,
  now: Date = new Date()
): ReminderStoreState {
  const todayKey = getLocalDateKey(now);
  if (state.daily.dateKey === todayKey) {
    return state;
  }
  return {
    ...state,
    daily: createEmptyDailyState(todayKey),
  };
}

export function loadReminderState(now: Date = new Date()): ReminderStoreState {
  const fallback = createDefaultReminderState(now);
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<ReminderStoreState>;
    const validActivities: ReminderActivity[] = Array.isArray(parsed.activities)
      ? parsed.activities
          .filter(
            (item): item is ReminderActivity =>
              Boolean(item && typeof item.id === 'string' && typeof item.title === 'string')
          )
          .map((item) => ({
            id: item.id,
            title: item.title.trim(),
            description: typeof item.description === 'string' ? item.description.trim() : '',
            times: normalizeTimes(Array.isArray(item.times) ? item.times : []),
            enabled: Boolean(item.enabled),
            customMessage:
              typeof item.customMessage === 'string' ? item.customMessage.trim() : '',
            isDefault: Boolean(item.isDefault),
            targetRoute: typeof item.targetRoute === 'string' ? item.targetRoute : undefined,
          }))
      : fallback.activities;

    const activities = validActivities.length > 0 ? [...validActivities] : [...fallback.activities];
    const hasGardenActivity = activities.some(
      (item) => item.id === GARDEN_REMINDER_ID || item.title === GARDEN_REMINDER_TITLE
    );
    const gardenSeeded = window.localStorage.getItem(GARDEN_REMINDER_SEEDED_KEY) === '1';

    if (!hasGardenActivity && !gardenSeeded) {
      const defaultGarden = DEFAULT_REMINDER_ACTIVITIES.find(
        (item) => item.id === GARDEN_REMINDER_ID
      );
      if (defaultGarden) {
        activities.push({ ...defaultGarden, times: [...defaultGarden.times] });
      }
      window.localStorage.setItem(GARDEN_REMINDER_SEEDED_KEY, '1');
    }

    const todayKey = getLocalDateKey(now);
    const rawDaily = parsed.daily;
    const daily: ReminderDailyState =
      rawDaily && rawDaily.dateKey === todayKey
        ? {
            dateKey: todayKey,
            completedIds: Array.isArray(rawDaily.completedIds)
              ? rawDaily.completedIds.filter((id): id is string => typeof id === 'string')
              : [],
            snoozedUntil:
              rawDaily.snoozedUntil && typeof rawDaily.snoozedUntil === 'object'
                ? rawDaily.snoozedUntil
                : {},
            triggeredSlots:
              rawDaily.triggeredSlots && typeof rawDaily.triggeredSlots === 'object'
                ? rawDaily.triggeredSlots
                : {},
          }
        : createEmptyDailyState(todayKey);

    return {
      activities,
      daily,
      browserNotificationEnabled: Boolean(parsed.browserNotificationEnabled),
    };
  } catch {
    return fallback;
  }
}

export function saveReminderState(state: ReminderStoreState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(state));
    window.localStorage.setItem(GARDEN_REMINDER_SEEDED_KEY, '1');
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearReminderStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(REMINDER_STORAGE_KEY);
    window.localStorage.removeItem(GARDEN_REMINDER_SEEDED_KEY);
  } catch {
    // Ignore
  }
}

export interface DueReminderMatch {
  activity: ReminderActivity;
  slotKey: string;
  reason: 'scheduled' | 'snoozed';
}

export function findDueReminder(
  state: ReminderStoreState,
  now: Date = new Date()
): DueReminderMatch | null {
  const currentHHMM = formatTimeHHMM(now);
  const nowMs = now.getTime();
  const completedSet = new Set(state.daily.completedIds);

  for (const activity of state.activities) {
    if (!activity.enabled || completedSet.has(activity.id)) {
      continue;
    }

    const snoozeTarget = state.daily.snoozedUntil[activity.id];
    if (typeof snoozeTarget === 'number' && nowMs >= snoozeTarget) {
      return {
        activity,
        slotKey: `snooze:${snoozeTarget}`,
        reason: 'snoozed',
      };
    }

    for (const time of activity.times) {
      if (time === currentHHMM) {
        const slotKey = `${activity.id}:${time}`;
        if (!state.daily.triggeredSlots[slotKey]) {
          return {
            activity,
            slotKey,
            reason: 'scheduled',
          };
        }
      }
    }
  }

  return null;
}

export function getNextUpcomingReminder(
  state: ReminderStoreState,
  now: Date = new Date()
): { activity: ReminderActivity; time: string } | null {
  const currentHHMM = formatTimeHHMM(now);
  const completedSet = new Set(state.daily.completedIds);
  const candidates: Array<{ activity: ReminderActivity; time: string }> = [];

  for (const activity of state.activities) {
    if (!activity.enabled || completedSet.has(activity.id)) continue;
    for (const time of activity.times) {
      if (time > currentHHMM) {
        candidates.push({ activity, time });
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.time.localeCompare(b.time));
  return candidates[0];
}

export function getDailyProgress(state: ReminderStoreState): {
  completed: number;
  total: number;
  ratio: number;
} {
  const active = state.activities.filter((a) => a.enabled);
  const completedSet = new Set(state.daily.completedIds);
  if (active.length === 0) {
    return {
      completed: state.daily.completedIds.length,
      total: state.activities.length,
      ratio:
        state.activities.length > 0
          ? state.daily.completedIds.length / state.activities.length
          : 0,
    };
  }
  const completed = active.filter((a) => completedSet.has(a.id)).length;
  return {
    completed,
    total: active.length,
    ratio: completed / active.length,
  };
}
