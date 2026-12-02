export type OneSutraMode = 'read' | 'listen';

export interface OneSutraSource {
  id: string;
  label: string;
  domain: string;
  description?: string;
  urls: Partial<Record<OneSutraMode, string>>;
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

export function getOneSutraSourceById(id?: string | null): OneSutraSource {
  if (id) {
    const matched = ONE_SUTRA_SOURCES.find((source) => source.id === id);
    if (matched) return matched;
  }
  return ONE_SUTRA_SOURCES[0];
}

export function getOneSutraSourceUrl(
  source: OneSutraSource,
  mode: OneSutraMode
): string | null {
  return source.urls[mode] ?? null;
}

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
  audio: {
    fadeOutMs: 600,
    fadeInMs: 600,
    restoreToastAutoHideMs: 6_000,
  },
  lastModeStorageKey: 'an_tam_one_sutra_last_mode_v1',
  lastSourceStorageKey: 'an_tam_one_sutra_last_source_v1',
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
