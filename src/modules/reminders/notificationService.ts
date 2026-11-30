import type { ReminderActivity } from '../../types/index.ts';

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export interface NotificationDispatchResult {
  sent: boolean;
  reason:
    | 'sent'
    | 'sent_via_sw'
    | 'unsupported'
    | 'permission_denied'
    | 'permission_not_granted'
    | 'error';
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): BrowserNotificationPermission {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export async function requestNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }

  const current = window.Notification.permission;
  if (current === 'granted' || current === 'denied') {
    return current;
  }

  try {
    // Support both Promise-based and legacy callback-based requestPermission
    const result = await new Promise<NotificationPermission>((resolve) => {
      const maybePromise = window.Notification.requestPermission((legacyPerm) => {
        resolve(legacyPerm);
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        void maybePromise.then(resolve, () => resolve(window.Notification.permission));
      }
    });
    return result;
  } catch {
    return window.Notification.permission;
  }
}

export async function dispatchGentleNotification(params: {
  title: string;
  body: string;
  tag?: string;
  onClick?: () => void;
}): Promise<NotificationDispatchResult> {
  if (!isNotificationSupported()) {
    return { sent: false, reason: 'unsupported' };
  }

  // Always verify permission immediately before dispatching
  const permission = getNotificationPermission();
  if (permission === 'denied') {
    return { sent: false, reason: 'permission_denied' };
  }
  if (permission !== 'granted') {
    return { sent: false, reason: 'permission_not_granted' };
  }

  const options: NotificationOptions = {
    body: params.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: params.tag,
    silent: true,
    requireInteraction: false,
  };

  try {
    const notification = new window.Notification(params.title, options);
    notification.onclick = () => {
      try {
        window.focus();
        params.onClick?.();
        notification.close();
      } catch {
        // Ignore focus errors in restricted frames
      }
    };
    return { sent: true, reason: 'sent' };
  } catch {
    // Fallback for environments (e.g., Android Chrome PWA) requiring ServiceWorkerRegistration.showNotification
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.ready;
        if (registration && typeof registration.showNotification === 'function') {
          await registration.showNotification(params.title, options);
          return { sent: true, reason: 'sent_via_sw' };
        }
      } catch {
        return { sent: false, reason: 'error' };
      }
    }
    return { sent: false, reason: 'error' };
  }
}

export async function sendActivityReminderNotification(
  activity: ReminderActivity,
  onClick?: () => void
): Promise<NotificationDispatchResult> {
  return dispatchGentleNotification({
    title: `AN TÂM · ${activity.title}`,
    body: activity.customMessage || activity.description,
    tag: `antam-reminder-${activity.id}`,
    onClick,
  });
}
