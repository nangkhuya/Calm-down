import type { HomeMonkGalleryItem } from './homeHelpers.ts';

export type HomeAvatarDisplayMode = 'monk' | 'custom';
export type HomeAvatarGender = 'female' | 'male' | 'neutral';
export type HomeAvatarMood = 'binh_an' | 'vui_ve' | 'tram_lang' | 'tu_bi';

export interface CustomUserAvatar {
  id: string;
  imageDataUrl: string;
  alt?: string;
  gender?: HomeAvatarGender;
  mood?: HomeAvatarMood;
  createdAt: number;
  updatedAt: number;
}

export interface HomeAvatarPreferenceState {
  displayMode: HomeAvatarDisplayMode;
  customAvatar: CustomUserAvatar | null;
}

export interface ResolvedHomeVisual extends HomeMonkGalleryItem {
  kind: HomeAvatarDisplayMode;
}

export const HOME_AVATAR_STORAGE_KEY = 'an_tam_home_avatar_state_v1';
export const HOME_AVATAR_UPDATED_EVENT = 'antam:home-avatar-updated';

export function getDefaultHomeAvatarState(): HomeAvatarPreferenceState {
  return {
    displayMode: 'monk',
    customAvatar: null,
  };
}

function isSafeAvatarSrc(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^(javascript|vbscript):/i.test(trimmed)) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  );
}

function sanitizeCustomAvatar(raw: unknown): CustomUserAvatar | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (!isSafeAvatarSrc(record.imageDataUrl)) return null;

  const id =
    typeof record.id === 'string' && record.id.trim()
      ? record.id.trim()
      : 'user-avatar-1';

  const gender =
    record.gender === 'female' || record.gender === 'male' || record.gender === 'neutral'
      ? record.gender
      : undefined;

  const mood =
    record.mood === 'binh_an' ||
    record.mood === 'vui_ve' ||
    record.mood === 'tram_lang' ||
    record.mood === 'tu_bi'
      ? record.mood
      : undefined;

  const alt =
    typeof record.alt === 'string' && record.alt.trim()
      ? record.alt.trim()
      : undefined;

  const createdAt =
    typeof record.createdAt === 'number' && Number.isFinite(record.createdAt)
      ? record.createdAt
      : Date.now();

  const updatedAt =
    typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
      ? record.updatedAt
      : createdAt;

  return {
    id,
    imageDataUrl: record.imageDataUrl.trim(),
    ...(alt ? { alt } : {}),
    ...(gender ? { gender } : {}),
    ...(mood ? { mood } : {}),
    createdAt,
    updatedAt,
  };
}

export function sanitizeHomeAvatarState(raw: unknown): HomeAvatarPreferenceState {
  if (!raw || typeof raw !== 'object') {
    return getDefaultHomeAvatarState();
  }
  const record = raw as Record<string, unknown>;
  const customAvatar = sanitizeCustomAvatar(record.customAvatar);
  const requestedMode: HomeAvatarDisplayMode =
    record.displayMode === 'custom' ? 'custom' : 'monk';

  return {
    displayMode: requestedMode === 'custom' && customAvatar ? 'custom' : 'monk',
    customAvatar,
  };
}

export function readHomeAvatarState(storage?: Storage): HomeAvatarPreferenceState {
  const target =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (!target) return getDefaultHomeAvatarState();
  try {
    const raw = target.getItem(HOME_AVATAR_STORAGE_KEY);
    if (!raw) return getDefaultHomeAvatarState();
    return sanitizeHomeAvatarState(JSON.parse(raw));
  } catch {
    return getDefaultHomeAvatarState();
  }
}

export function writeHomeAvatarState(
  state: HomeAvatarPreferenceState,
  storage?: Storage
): HomeAvatarPreferenceState {
  const sanitized = sanitizeHomeAvatarState(state);
  const target =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (target) {
    try {
      target.setItem(HOME_AVATAR_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota errors
    }
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(HOME_AVATAR_UPDATED_EVENT, { detail: sanitized }));
  }
  return sanitized;
}

export function switchHomeAvatarDisplayMode(
  state: HomeAvatarPreferenceState,
  nextMode: HomeAvatarDisplayMode
): HomeAvatarPreferenceState {
  if (nextMode === 'custom' && state.customAvatar) {
    return {
      ...state,
      displayMode: 'custom',
    };
  }
  return {
    ...state,
    displayMode: 'monk',
  };
}

export function resolveActiveHomeVisual(
  state: HomeAvatarPreferenceState,
  monkVisual: HomeMonkGalleryItem
): ResolvedHomeVisual {
  if (state.displayMode === 'custom' && state.customAvatar) {
    return {
      kind: 'custom',
      src: state.customAvatar.imageDataUrl,
      alt: state.customAvatar.alt ?? 'Avatar cá nhân của bạn',
      darkInvert: false,
    };
  }
  return {
    kind: 'monk',
    src: monkVisual.src,
    alt: monkVisual.alt,
    darkInvert: monkVisual.darkInvert,
  };
}
