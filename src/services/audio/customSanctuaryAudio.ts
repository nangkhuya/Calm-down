import type { SanctuaryTrackConfig } from '../../types/index.ts';

export type SanctuaryMediaKind = 'audio' | 'video' | 'youtube';

export interface ParsedMediaLinkResult {
  ok: boolean;
  kind?: SanctuaryMediaKind;
  url?: string;
  youtubeId?: string;
  embedUrl?: string;
  error?: string;
}

export interface ParsedImageLinkResult {
  ok: boolean;
  imageSrc: string;
  useDefaultIcon: boolean;
  error?: string;
}

export interface CustomSanctuaryTrack extends SanctuaryTrackConfig {
  isCustom: true;
  useDefaultIcon: boolean;
  mediaKind: SanctuaryMediaKind;
  youtubeId?: string;
  createdAt: number;
}

export interface CustomSanctuaryShade {
  id: string;
  trackId: string;
  label: string;
  description: string;
  audioSrc: string;
  mediaKind: SanctuaryMediaKind;
  youtubeId?: string;
  credit: string;
  createdAt: number;
  isCustom: true;
}

export interface UnifiedShadeOption {
  id: string;
  label: string;
  description: string;
  audioSrc: string;
  credit: string;
  mediaKind: SanctuaryMediaKind;
  youtubeId?: string;
  isCustom?: boolean;
}

export const SANCTUARY_CUSTOM_TRACKS_STORAGE_KEY = 'antam:sanctuary-custom-tracks:v1';
export const SANCTUARY_CUSTOM_SHADES_STORAGE_KEY = 'antam:sanctuary-custom-shades:v1';
export const SANCTUARY_SELECTED_SHADES_STORAGE_KEY = 'antam:sanctuary-selected-shades:v1';
export const DEFAULT_SANCTUARY_TRACK_ICON_SRC = '/assets/icons/tea.webp';

const VIDEO_EXTENSIONS = ['.mp4', '.m4v', '.webm', '.mov', '.ogv'];
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.opus', '.m3u8'];

function normalizeCandidateUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function extractYouTubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  let candidate: string | null = null;

  if (host === 'youtu.be') {
    candidate = url.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch' || url.searchParams.has('v')) {
      candidate = url.searchParams.get('v');
    } else if (
      parts.length >= 2 &&
      (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v')
    ) {
      candidate = parts[1];
    }
  }

  if (!candidate) return null;
  const cleaned = candidate.trim();
  return /^[A-Za-z0-9_-]{11}$/.test(cleaned) ? cleaned : null;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    autoplay: '1',
    loop: '1',
    playlist: videoId,
    controls: '0',
    rel: '0',
    playsinline: '1',
  });
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

export function parseSanctuaryMediaLink(rawUrl: string): ParsedMediaLinkResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Vui lòng dán đường dẫn âm thanh hoặc YouTube.' };
  }

  if (trimmed.startsWith('/audio/')) {
    return {
      ok: true,
      kind: 'audio',
      url: trimmed,
    };
  }

  const candidate = normalizeCandidateUrl(trimmed);
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Đường dẫn chưa hợp lệ. Hãy kiểm tra lại link (https://...).' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      error: 'Chỉ hỗ trợ đường dẫn online (http/https), không tải tệp từ thiết bị.',
    };
  }

  const youtubeId = extractYouTubeVideoId(parsed);
  if (youtubeId) {
    return {
      ok: true,
      kind: 'youtube',
      url: `https://www.youtube.com/watch?v=${youtubeId}`,
      youtubeId,
      embedUrl: buildYouTubeEmbedUrl(youtubeId),
    };
  }

  const pathname = parsed.pathname.toLowerCase();
  if (VIDEO_EXTENSIONS.some((ext) => pathname.endsWith(ext))) {
    return {
      ok: true,
      kind: 'video',
      url: parsed.toString(),
    };
  }

  if (AUDIO_EXTENSIONS.some((ext) => pathname.endsWith(ext))) {
    return {
      ok: true,
      kind: 'audio',
      url: parsed.toString(),
    };
  }

  return {
    ok: true,
    kind: 'audio',
    url: parsed.toString(),
  };
}

export function parseSanctuaryImageUrl(rawUrl: string): ParsedImageLinkResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      ok: true,
      imageSrc: DEFAULT_SANCTUARY_TRACK_ICON_SRC,
      useDefaultIcon: true,
    };
  }

  if (trimmed.startsWith('/')) {
    return {
      ok: true,
      imageSrc: trimmed,
      useDefaultIcon: false,
    };
  }

  const candidate = normalizeCandidateUrl(trimmed);
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      imageSrc: DEFAULT_SANCTUARY_TRACK_ICON_SRC,
      useDefaultIcon: true,
      error: 'Link hình ảnh chưa hợp lệ. Hãy dán link ảnh https:// hoặc để trống.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      imageSrc: DEFAULT_SANCTUARY_TRACK_ICON_SRC,
      useDefaultIcon: true,
      error: 'Chỉ hỗ trợ link hình ảnh online (http/https) hoặc để trống để dùng icon Bình yên.',
    };
  }

  return {
    ok: true,
    imageSrc: parsed.toString(),
    useDefaultIcon: false,
  };
}

export function deriveLabelFromMediaLink(parsed: ParsedMediaLinkResult, fallback = 'Âm thanh tùy chỉnh'): string {
  if (!parsed.ok || !parsed.url) return fallback;
  if (parsed.kind === 'youtube') {
    return 'Âm thanh YouTube';
  }
  try {
    const u = new URL(parsed.url);
    const segments = u.pathname.split('/').filter(Boolean);
    const lastSeg = segments[segments.length - 1];
    if (lastSeg) {
      const withoutExt = decodeURIComponent(lastSeg).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[-_]+/g, ' ').trim();
      if (withoutExt.length >= 2) {
        return withoutExt.slice(0, 48);
      }
    }
    return u.hostname.replace(/^www\./, '');
  } catch {
    return fallback;
  }
}

export function describeMediaKind(kind: SanctuaryMediaKind): string {
  if (kind === 'youtube') return 'YouTube';
  if (kind === 'video') return 'Video MP4';
  return 'Âm thanh online';
}

function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function loadCustomSanctuaryTracks(storage?: Storage): CustomSanctuaryTrack[] {
  const store = getStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(SANCTUARY_CUSTOM_TRACKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomSanctuaryTrack =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CustomSanctuaryTrack).id === 'string' &&
        typeof (item as CustomSanctuaryTrack).audioSrc === 'string' &&
        typeof (item as CustomSanctuaryTrack).title === 'string'
    );
  } catch {
    return [];
  }
}

export function saveCustomSanctuaryTracks(
  tracks: CustomSanctuaryTrack[],
  storage?: Storage
): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(SANCTUARY_CUSTOM_TRACKS_STORAGE_KEY, JSON.stringify(tracks));
  } catch {
    // Ignore storage quota errors
  }
}

export function createCustomSanctuaryTrackRecord(input: {
  title?: string;
  mediaUrl: string;
  imageUrl?: string;
  now?: number;
}): { ok: boolean; track?: CustomSanctuaryTrack; error?: string } {
  const parsedMedia = parseSanctuaryMediaLink(input.mediaUrl);
  if (!parsedMedia.ok || !parsedMedia.url || !parsedMedia.kind) {
    return { ok: false, error: parsedMedia.error };
  }

  const parsedImage = parseSanctuaryImageUrl(input.imageUrl ?? '');
  if (!parsedImage.ok) {
    return { ok: false, error: parsedImage.error };
  }

  const createdAt = input.now ?? Date.now();
  const title =
    input.title?.trim() ||
    deriveLabelFromMediaLink(parsedMedia, 'Âm thanh của tôi');
  const kindLabel = describeMediaKind(parsedMedia.kind);
  const id = `custom-track-${createdAt}-${Math.random().toString(36).slice(2, 7)}`;

  const track: CustomSanctuaryTrack = {
    id,
    title,
    subtitle: `Nguồn ${kindLabel} do bạn thêm`,
    audioSrc: parsedMedia.url,
    imageSrc: parsedImage.imageSrc,
    imageAlt: title,
    credit: `${kindLabel} · Nguồn tự chọn`,
    isCustom: true,
    useDefaultIcon: parsedImage.useDefaultIcon,
    mediaKind: parsedMedia.kind,
    youtubeId: parsedMedia.youtubeId,
    createdAt,
  };

  return { ok: true, track };
}

export function mergeSanctuaryTracks(
  customTracks: readonly CustomSanctuaryTrack[],
  builtInTracks: readonly SanctuaryTrackConfig[]
): SanctuaryTrackConfig[] {
  // Custom sound cards always appear first in the carousel (newest at index 0)
  return [...customTracks, ...builtInTracks];
}

export function loadCustomSanctuaryShadesMap(
  storage?: Storage
): Record<string, CustomSanctuaryShade[]> {
  const store = getStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(SANCTUARY_CUSTOM_SHADES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, CustomSanctuaryShade[]> = {};
    for (const [trackId, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      const valid = list.filter(
        (item): item is CustomSanctuaryShade =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as CustomSanctuaryShade).id === 'string' &&
          typeof (item as CustomSanctuaryShade).audioSrc === 'string' &&
          typeof (item as CustomSanctuaryShade).label === 'string'
      );
      if (valid.length > 0) {
        out[trackId] = valid;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveCustomSanctuaryShadesMap(
  map: Record<string, CustomSanctuaryShade[]>,
  storage?: Storage
): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(SANCTUARY_CUSTOM_SHADES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function createCustomSanctuaryShadeRecord(input: {
  trackId: string;
  label?: string;
  mediaUrl: string;
  now?: number;
}): { ok: boolean; shade?: CustomSanctuaryShade; error?: string } {
  const parsedMedia = parseSanctuaryMediaLink(input.mediaUrl);
  if (!parsedMedia.ok || !parsedMedia.url || !parsedMedia.kind) {
    return { ok: false, error: parsedMedia.error };
  }

  const createdAt = input.now ?? Date.now();
  const label = input.label?.trim() || deriveLabelFromMediaLink(parsedMedia, 'Nguồn mới');
  const kindLabel = describeMediaKind(parsedMedia.kind);
  const id = `custom-shade-${createdAt}-${Math.random().toString(36).slice(2, 7)}`;

  const shade: CustomSanctuaryShade = {
    id,
    trackId: input.trackId,
    label,
    description: `Nguồn ${kindLabel} do bạn thêm`,
    audioSrc: parsedMedia.url,
    mediaKind: parsedMedia.kind,
    youtubeId: parsedMedia.youtubeId,
    credit: `${kindLabel} · Nguồn tự chọn`,
    createdAt,
    isCustom: true,
  };

  return { ok: true, shade };
}

export function loadSelectedShadesMap(storage?: Storage): Record<string, string> {
  const store = getStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(SANCTUARY_SELECTED_SHADES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string') {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveSelectedShadesMap(
  map: Record<string, string>,
  storage?: Storage
): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(SANCTUARY_SELECTED_SHADES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}
