import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearReminderSoundPreference,
  DEFAULT_REMINDER_SOUND_PREFERENCE,
  getReminderSoundOption,
  loadReminderSoundPreference,
  playReminderNotificationSound,
  REMINDER_SOUND_OPTIONS,
  REMINDER_SOUND_STORAGE_KEY,
  saveReminderSoundPreference,
} from './reminderSoundService.ts';

function createMockWindow() {
  const storage = new Map<string, string>();
  const events: Array<{ type: string; detail: unknown }> = [];
  const mockWindow = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, val: string) => {
        storage.set(key, val);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    },
    dispatchEvent: (event: Event & { detail?: unknown }) => {
      events.push({ type: event.type, detail: event.detail });
      return true;
    },
  };
  return { mockWindow, storage, events };
}

test('loadReminderSoundPreference returns crystal-chime enabled by default', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const { mockWindow } = createMockWindow();
  (globalThis as { window?: unknown }).window = mockWindow;

  try {
    const pref = loadReminderSoundPreference();
    assert.deepEqual(pref, DEFAULT_REMINDER_SOUND_PREFERENCE);
    assert.equal(pref.enabled, true);
    assert.equal(pref.soundId, 'crystal-chime');
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('saveReminderSoundPreference persists soundId and enabled flag cleanly', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const { mockWindow, storage, events } = createMockWindow();
  (globalThis as { window?: unknown }).window = mockWindow;

  try {
    const updated = saveReminderSoundPreference({ soundId: 'singing-bowl', enabled: true });
    assert.equal(updated.soundId, 'singing-bowl');
    assert.equal(updated.enabled, true);
    assert.ok(storage.get(REMINDER_SOUND_STORAGE_KEY)?.includes('singing-bowl'));
    assert.equal(events.length, 1);

    const muted = saveReminderSoundPreference({ enabled: false });
    assert.equal(muted.enabled, false);
    assert.equal(muted.soundId, 'singing-bowl');

    const cleared = clearReminderSoundPreference();
    assert.deepEqual(cleared, DEFAULT_REMINDER_SOUND_PREFERENCE);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('loadReminderSoundPreference falls back cleanly on malformed JSON or invalid soundId', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const { mockWindow, storage } = createMockWindow();
  (globalThis as { window?: unknown }).window = mockWindow;

  try {
    storage.set(REMINDER_SOUND_STORAGE_KEY, '{"soundId":"unknown-tone","enabled":false}');
    const pref = loadReminderSoundPreference();
    assert.equal(pref.soundId, 'crystal-chime');
    assert.equal(pref.enabled, false);

    storage.set(REMINDER_SOUND_STORAGE_KEY, 'not-valid-json');
    const fallback = loadReminderSoundPreference();
    assert.deepEqual(fallback, DEFAULT_REMINDER_SOUND_PREFERENCE);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('playReminderNotificationSound returns false when muted, disabled, or silent', () => {
  assert.equal(
    playReminderNotificationSound(
      { enabled: true, soundId: 'crystal-chime' },
      { globalMuted: true }
    ),
    false
  );
  assert.equal(
    playReminderNotificationSound(
      { enabled: false, soundId: 'crystal-chime' },
      { globalMuted: false }
    ),
    false
  );
  assert.equal(
    playReminderNotificationSound(
      { enabled: true, soundId: 'silent' },
      { globalMuted: false }
    ),
    false
  );
  assert.equal(REMINDER_SOUND_OPTIONS.length, 5);
  assert.equal(getReminderSoundOption('bamboo-drop').shortLabel, 'Giọt trúc');
});
