import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dispatchGentleNotification,
  getNotificationPermission,
  requestNotificationPermission,
  sendActivityReminderNotification,
} from './notificationService.ts';
import { DEFAULT_REMINDER_ACTIVITIES } from './reminderEngine.ts';

function withMockWindow(
  mockNotification: unknown,
  fn: () => Promise<void> | void
): Promise<void> {
  const globalAny = globalThis as unknown as { window?: unknown };
  const prevWindow = globalAny.window;
  globalAny.window =
    mockNotification === undefined
      ? {}
      : {
          Notification: mockNotification,
          focus: () => {},
        };
  return Promise.resolve(fn()).finally(() => {
    if (prevWindow === undefined) {
      delete globalAny.window;
    } else {
      globalAny.window = prevWindow;
    }
  });
}

test('getNotificationPermission returns unsupported when Notification API is absent', async () => {
  await withMockWindow(undefined, () => {
    assert.equal(getNotificationPermission(), 'unsupported');
  });
});

test('dispatchGentleNotification blocks sending if permission is default or denied', async () => {
  let constructed = 0;

  class MockNotification {
    static permission: NotificationPermission = 'default';
    constructor() {
      constructed += 1;
    }
  }

  await withMockWindow(MockNotification, async () => {
    const resDefault = await dispatchGentleNotification({
      title: 'Test',
      body: 'Body',
    });
    assert.equal(resDefault.sent, false);
    assert.equal(resDefault.reason, 'permission_not_granted');
    assert.equal(constructed, 0);

    MockNotification.permission = 'denied';
    const resDenied = await dispatchGentleNotification({
      title: 'Test',
      body: 'Body',
    });
    assert.equal(resDenied.sent, false);
    assert.equal(resDenied.reason, 'permission_denied');
    assert.equal(constructed, 0);
  });
});

test('sendActivityReminderNotification dispatches gentle silent notification when granted', async () => {
  const captured: Array<{ title: string; options: NotificationOptions }> = [];

  class MockNotification {
    static permission: NotificationPermission = 'granted';
    onclick: (() => void) | null = null;
    constructor(title: string, options: NotificationOptions) {
      captured.push({ title, options });
    }
    close() {}
  }

  await withMockWindow(MockNotification, async () => {
    const activity = DEFAULT_REMINDER_ACTIVITIES[1];
    const res = await sendActivityReminderNotification(activity);
    assert.equal(res.sent, true);
    assert.equal(res.reason, 'sent');
    assert.equal(captured.length, 1);
    assert.equal(captured[0].title, `AN TÂM · ${activity.title}`);
    assert.equal(captured[0].options.silent, true);
    assert.equal(captured[0].options.tag, `antam-reminder-${activity.id}`);
  });
});

test('requestNotificationPermission resolves granted permission', async () => {
  class MockNotification {
    static permission: NotificationPermission = 'default';
    static async requestPermission() {
      MockNotification.permission = 'granted';
      return 'granted' as NotificationPermission;
    }
  }

  await withMockWindow(MockNotification, async () => {
    const perm = await requestNotificationPermission();
    assert.equal(perm, 'granted');
  });
});
