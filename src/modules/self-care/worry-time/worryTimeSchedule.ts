import type { WorryTimeSessionEntry, WorryTimeSettings } from '../../../types/selfCare.ts';

export const WORRY_TIME_UPDATED_EVENT = 'antam:worry-time-updated';

export function emitWorryTimeUpdated(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(WORRY_TIME_UPDATED_EVENT));
  }
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseMinutesOfDay(hhmm: string): number | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatEndTime(startTime: string, durationMinutes: number): string {
  const startMins = parseMinutesOfDay(startTime);
  if (startMins === null) return startTime;
  const total = (startMins + Math.max(1, durationMinutes)) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function isWithinWorryTimeWindow(
  settings: WorryTimeSettings,
  now: Date = new Date()
): boolean {
  if (!settings.enabled) return false;
  const startMins = parseMinutesOfDay(settings.startTime);
  if (startMins === null) return false;
  const duration = Math.max(5, settings.durationMinutes);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const endMins = startMins + duration;

  if (endMins <= 24 * 60) {
    return currentMins >= startMins && currentMins <= endMins;
  }
  const wrappedEnd = endMins % (24 * 60);
  return currentMins >= startMins || currentMins <= wrappedEnd;
}

export function hasClosedWorryTimeToday(
  sessions: WorryTimeSessionEntry[],
  now: Date = new Date()
): boolean {
  const todayKey = getLocalDateKey(now);
  return sessions.some((s) => getLocalDateKey(new Date(s.timestamp)) === todayKey);
}

export function shouldDispatchWorryTimeNotification(
  settings: WorryTimeSettings,
  now: Date = new Date()
): boolean {
  if (!settings.enabled || !settings.browserNotificationEnabled) return false;
  const todayKey = getLocalDateKey(now);
  if (settings.lastNotifiedDate === todayKey) return false;
  return isWithinWorryTimeWindow(settings, now);
}

export function shouldShowWorryTimeAppReminder(
  settings: WorryTimeSettings,
  pendingCount: number,
  closedToday: boolean,
  now: Date = new Date()
): boolean {
  if (!settings.enabled || closedToday) return false;
  const todayKey = getLocalDateKey(now);
  if (settings.lastBannerDismissedDate === todayKey) return false;

  const startMins = parseMinutesOfDay(settings.startTime);
  if (startMins === null) return false;
  const currentMins = now.getHours() * 60 + now.getMinutes();
  // Show gentle in-app reminder when time has reached or is within the scheduled window (and there are worries or we're inside the window)
  const inWindow = isWithinWorryTimeWindow(settings, now);
  if (inWindow) return true;
  return pendingCount > 0 && currentMins >= startMins;
}

export const WORRY_TIME_ADD_CONFIRMATION =
  'Mình ghi lại rồi, hẹn lo vào giờ lo âu nhé.';
