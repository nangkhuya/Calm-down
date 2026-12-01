export type OneSutraMode = 'read' | 'listen';

export const ONE_SUTRA_PAGE_CONFIG = {
  domain: 'nhuvaytoinghe.vn',
  urls: {
    read: 'https://www.nhuvaytoinghe.vn/',
    listen: 'https://www.nhuvaytoinghe.vn/nghe',
  } as const satisfies Record<OneSutraMode, string>,
  embedCheckEndpoint: '/api/embed-check',
  embedCheckCacheTtlMs: 24 * 60 * 60 * 1000,
  embedCheckTimeoutMs: 4_500,
  embedLoadTimeoutMs: 10_000,
  mobileBreakpointPx: 600,
  miniPlayerHeightPx: 64,
  miniPlayerBottomOffsetPx: 16,
  miniPlayerSideInsetPx: 16,
  modalTransitionMs: 300,
  stepTransitionMs: 200,
  swipeCloseThresholdPx: 88,
  audio: {
    fadeOutMs: 600,
    fadeInMs: 600,
    restoreToastAutoHideMs: 6_000,
  },
  lastModeStorageKey: 'an_tam_one_sutra_last_mode_v1',
} as const;

export const ALLOWED_ONE_SUTRA_URLS: readonly string[] = [
  ONE_SUTRA_PAGE_CONFIG.urls.read,
  ONE_SUTRA_PAGE_CONFIG.urls.listen,
];
