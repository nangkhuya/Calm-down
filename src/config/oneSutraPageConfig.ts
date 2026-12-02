export type OneSutraMode = 'read' | 'listen';
export type OneSutraSourceCapability = 'read' | 'listen' | 'both';

export interface OneSutraSource {
  id: string;
  label: string;
  domain: string;
  description?: string;
  urls: Partial<Record<OneSutraMode, string>>;
  isCustom?: boolean;
}

export const ONE_SUTRA_SOURCES: readonly OneSutraSource[] = [
  {
    id: 'nhuvaytoinghe',
    label: 'nhuvaytoinghe.vn',
    domain: 'nhuvaytoinghe.vn',
    description: 'Thư viện kinh điển đọc & nghe',
    urls: {
      read: 'https://www.nhuvaytoinghe.vn/',
      listen: 'https://www.nhuvaytoinghe.vn/nghe',
    },
  },
] as const;

export const ONE_SUTRA_PAGE_CONFIG = {
  domain: ONE_SUTRA_SOURCES[0].domain,
  urls: {
    read: ONE_SUTRA_SOURCES[0].urls.read ?? 'https://www.nhuvaytoinghe.vn/',
    listen: ONE_SUTRA_SOURCES[0].urls.listen ?? 'https://www.nhuvaytoinghe.vn/nghe',
  } as const satisfies Record<OneSutraMode, string>,
  embedCheckEndpoint: '/api/embed-check',
  embedCheckCacheTtlMs: 24 * 60 * 60 * 1000,
  embedCheckTimeoutMs: 4_500,
  embedLoadTimeoutMs: 10_000,
  stepTransitionMs: 220,
  miniPlayerHeightPx: 64,
  miniPlayerBottomOffsetPx: 16,
  miniPlayerSideInsetPx: 16,
  audio: {
    fadeOutMs: 600,
    fadeInMs: 600,
    restoreToastAutoHideMs: 6_000,
  },
  lastModeStorageKey: 'an_tam_one_sutra_last_mode_v1',
  lastSourceStorageKey: 'an_tam_one_sutra_last_source_v1',
  customSourcesStorageKey: 'an_tam_one_sutra_custom_sources_v1',
} as const;

export const ALLOWED_ONE_SUTRA_URLS: readonly string[] = Array.from(
  new Set(
    ONE_SUTRA_SOURCES.flatMap((source) =>
      Object.values(source.urls).filter((url): url is string => typeof url === 'string' && url.length > 0)
    )
  )
);

export const ALLOWED_ONE_SUTRA_DOMAINS: readonly string[] = Array.from(
  new Set(ONE_SUTRA_SOURCES.map((source) => source.domain.toLowerCase()))
);

export function normalizeOneSutraUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject unsafe schemes immediately
  if (/^(javascript|data|vbscript|file|blob):/i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractDomainLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return url;
  }
}

export function describeSourceCapability(source: OneSutraSource): string {
  const hasRead = Boolean(source.urls.read);
  const hasListen = Boolean(source.urls.listen);
  if (hasRead && hasListen) return 'Đọc & Nghe';
  if (hasRead) return 'Chỉ Đọc';
  if (hasListen) return 'Chỉ Nghe';
  return '';
}

export function buildCustomOneSutraSource(input: {
  capability: OneSutraSourceCapability;
  readUrl?: string;
  listenUrl?: string;
  label?: string;
}): { source?: OneSutraSource; error?: string } {
  const urls: Partial<Record<OneSutraMode, string>> = {};

  if (input.capability === 'read' || input.capability === 'both') {
    const normalizedRead = normalizeOneSutraUrl(input.readUrl ?? '');
    if (!normalizedRead) {
      return { error: 'Vui lòng nhập đường dẫn hợp lệ cho mục Đọc (ví dụ: https://...)' };
    }
    urls.read = normalizedRead;
  }

  if (input.capability === 'listen' || input.capability === 'both') {
    const normalizedListen = normalizeOneSutraUrl(input.listenUrl ?? '');
    if (!normalizedListen) {
      return { error: 'Vui lòng nhập đường dẫn hợp lệ cho mục Nghe (ví dụ: https://...)' };
    }
    urls.listen = normalizedListen;
  }

  const primaryUrl = urls.read ?? urls.listen;
  if (!primaryUrl) {
    return { error: 'Vui lòng nhập ít nhất một đường dẫn hợp lệ.' };
  }

  const domain = extractDomainLabel(primaryUrl);
  const customLabel = input.label?.trim();
  const label = customLabel && customLabel.length > 0 ? customLabel : domain;

  return {
    source: {
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      domain,
      description: describeSourceCapability({
        id: '',
        label,
        domain,
        urls,
      }),
      urls,
      isCustom: true,
    },
  };
}

export function sanitizeStoredCustomSources(raw: unknown): OneSutraSource[] {
  if (!Array.isArray(raw)) return [];
  const valid: OneSutraSource[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === 'string' && record.id.trim() ? record.id.trim() : null;
    const rawUrls = record.urls && typeof record.urls === 'object' ? (record.urls as Record<string, unknown>) : null;
    if (!id || !rawUrls) continue;

    const read = typeof rawUrls.read === 'string' ? normalizeOneSutraUrl(rawUrls.read) : null;
    const listen = typeof rawUrls.listen === 'string' ? normalizeOneSutraUrl(rawUrls.listen) : null;
    if (!read && !listen) continue;

    const urls: Partial<Record<OneSutraMode, string>> = {};
    if (read) urls.read = read;
    if (listen) urls.listen = listen;

    const fallbackDomain = extractDomainLabel((read ?? listen)!);
    const domain =
      typeof record.domain === 'string' && record.domain.trim()
        ? record.domain.trim().toLowerCase()
        : fallbackDomain;
    const label =
      typeof record.label === 'string' && record.label.trim() ? record.label.trim() : domain;

    valid.push({
      id,
      label,
      domain,
      description: describeSourceCapability({ id, label, domain, urls }),
      urls,
      isCustom: true,
    });
  }

  return valid;
}

export function getOneSutraSourceById(
  id?: string | null,
  allSources: readonly OneSutraSource[] = ONE_SUTRA_SOURCES
): OneSutraSource {
  if (id) {
    const matched = allSources.find((source) => source.id === id);
    if (matched) return matched;
  }
  return allSources[0] ?? ONE_SUTRA_SOURCES[0];
}

export function getOneSutraSourceUrl(
  source: OneSutraSource,
  mode: OneSutraMode
): string | null {
  return source.urls[mode] ?? null;
}
