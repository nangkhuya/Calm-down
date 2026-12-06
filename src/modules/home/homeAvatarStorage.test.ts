import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDefaultHomeAvatarState,
  HOME_AVATAR_STORAGE_KEY,
  readHomeAvatarState,
  resolveActiveHomeVisual,
  sanitizeHomeAvatarState,
  switchHomeAvatarDisplayMode,
  writeHomeAvatarState,
} from './homeAvatarStorage.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('default home avatar mode is monk with no custom avatar', () => {
  const state = getDefaultHomeAvatarState();
  assert.equal(state.displayMode, 'monk');
  assert.equal(state.customAvatar, null);
});

test('sanitizeHomeAvatarState enforces monk fallback when customAvatar is missing or unsafe', () => {
  const empty = sanitizeHomeAvatarState({ displayMode: 'custom', customAvatar: null });
  assert.equal(empty.displayMode, 'monk');
  assert.equal(empty.customAvatar, null);

  const unsafe = sanitizeHomeAvatarState({
    displayMode: 'custom',
    customAvatar: {
      id: 'bad',
      imageDataUrl: 'javascript:alert(1)',
    },
  });
  assert.equal(unsafe.displayMode, 'monk');
  assert.equal(unsafe.customAvatar, null);
});

test('switchHomeAvatarDisplayMode toggles cleanly between monk and custom avatar when created', () => {
  const withoutCustom = getDefaultHomeAvatarState();
  assert.equal(switchHomeAvatarDisplayMode(withoutCustom, 'custom').displayMode, 'monk');

  const withCustom = sanitizeHomeAvatarState({
    displayMode: 'monk',
    customAvatar: {
      id: 'avatar-1',
      imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      gender: 'female',
      mood: 'binh_an',
      createdAt: 1000,
      updatedAt: 1000,
    },
  });
  assert.ok(withCustom.customAvatar);

  const switchedToCustom = switchHomeAvatarDisplayMode(withCustom, 'custom');
  assert.equal(switchedToCustom.displayMode, 'custom');

  const switchedBackToMonk = switchHomeAvatarDisplayMode(switchedToCustom, 'monk');
  assert.equal(switchedBackToMonk.displayMode, 'monk');
});

test('resolveActiveHomeVisual switches rendered asset between monk sequence and custom avatar', () => {
  const monk = {
    src: '/assets/monks/monk-morning.webp',
    alt: 'Chú tiểu quét lá buổi sáng',
  };
  const customState = sanitizeHomeAvatarState({
    displayMode: 'custom',
    customAvatar: {
      id: 'avatar-1',
      imageDataUrl: 'https://example.com/avatar.png',
      alt: 'Avatar bình yên',
      createdAt: 1000,
      updatedAt: 1000,
    },
  });

  const resolvedCustom = resolveActiveHomeVisual(customState, monk);
  assert.equal(resolvedCustom.kind, 'custom');
  assert.equal(resolvedCustom.src, 'https://example.com/avatar.png');

  const resolvedMonk = resolveActiveHomeVisual(
    switchHomeAvatarDisplayMode(customState, 'monk'),
    monk
  );
  assert.equal(resolvedMonk.kind, 'monk');
  assert.equal(resolvedMonk.src, monk.src);
});

test('readHomeAvatarState and writeHomeAvatarState round-trip safely through storage', () => {
  const storage = createMemoryStorage();
  const initial = readHomeAvatarState(storage);
  assert.equal(initial.displayMode, 'monk');

  const written = writeHomeAvatarState(
    {
      displayMode: 'custom',
      customAvatar: {
        id: 'a-1',
        imageDataUrl: 'data:image/png;base64,AAAA',
        gender: 'male',
        mood: 'vui_ve',
        createdAt: 2000,
        updatedAt: 2000,
      },
    },
    storage
  );

  assert.equal(written.displayMode, 'custom');
  assert.ok(storage.getItem(HOME_AVATAR_STORAGE_KEY));
  const reloaded = readHomeAvatarState(storage);
  assert.equal(reloaded.displayMode, 'custom');
  assert.equal(reloaded.customAvatar?.mood, 'vui_ve');
});
