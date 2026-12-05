export type SutraEmbedCheckState = 'idle' | 'checking' | 'ready' | 'blocked';

export interface SutraBridgeWindow extends Window {
  __antamSutraBridge?: {
    pause: () => void | boolean;
    resume: () => void | boolean;
  };
}

export type SutraResumeOutcomeReason =
  | 'cross_origin_listen'
  | 'no_media'
  | 'NotAllowedError';

export interface SutraResumeOutcome {
  shouldAutoExpand: boolean;
  nextPausedState: boolean;
  awaitPlaybackConfirm: boolean;
  pendingResumeOnLoad: boolean;
  reason?: SutraResumeOutcomeReason;
}

export const SUTRA_FRAME_PROXY_PREFIX = '/api/sutra-frame/nhuvaytoinghe';
const PROXIED_UPSTREAM_HOSTS = new Set(['www.nhuvaytoinghe.vn', 'nhuvaytoinghe.vn']);

export function resolveClientSutraProxyUrl(rawUrl: string): string | null {
  if (typeof window !== 'undefined') {
    const protocol = window.location?.protocol ?? '';
    if (protocol !== 'http:' && protocol !== 'https:') {
      return null;
    }
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || !PROXIED_UPSTREAM_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    const cleanPath =
      parsed.pathname && parsed.pathname.startsWith('/') ? parsed.pathname : `/${parsed.pathname}`;
    return `${SUTRA_FRAME_PROXY_PREFIX}${cleanPath}${parsed.search}`;
  } catch {
    return null;
  }
}

export function resolveEffectiveIframeUrl(
  canonicalUrl: string,
  proxiedFrameUrl: string | null
): string {
  if (proxiedFrameUrl && proxiedFrameUrl.startsWith(SUTRA_FRAME_PROXY_PREFIX)) {
    return proxiedFrameUrl;
  }
  return canonicalUrl;
}

export function supportsSameOriginMediaBridge(effectiveIframeUrl: string): boolean {
  return effectiveIframeUrl.startsWith(SUTRA_FRAME_PROXY_PREFIX);
}

export function resolveVerifiedProxyFrameUrl(
  payload: { embeddable?: boolean | 'unknown'; frameUrl?: string } | null | undefined
): string | null {
  if (!payload || payload.embeddable === false) {
    return null;
  }
  if (
    typeof payload.frameUrl === 'string' &&
    payload.frameUrl.startsWith(SUTRA_FRAME_PROXY_PREFIX)
  ) {
    return payload.frameUrl;
  }
  return null;
}

export function isSameOriginProxyErrorDocument(doc: Document | null | undefined): boolean {
  if (!doc) return false;
  try {
    const title = (doc.title ?? '').trim();
    if (title.includes('AN TÂM') && doc.getElementById('root')) {
      return true;
    }
    const text = (doc.body?.innerText ?? doc.body?.textContent ?? '').slice(0, 1500);
    if (!text) return false;
    return (
      /404\s*NOT_FOUND/i.test(text) ||
      /UPSTREAM_UNAVAILABLE|UPSTREAM_REDIRECT_FAILED|METHOD_NOT_ALLOWED/.test(text) ||
      (/This page doesn['’]t exist/i.test(text) && /404|NOT_FOUND/i.test(text))
    );
  } catch {
    return false;
  }
}

export function shouldKeepIframeMounted(options: {
  embedCheckState: SutraEmbedCheckState;
  iframeError: boolean;
  isPaused: boolean;
  supportsLiveMediaPause: boolean;
  mode?: 'read' | 'listen';
}): boolean {
  if (options.embedCheckState !== 'ready' || options.iframeError) {
    return false;
  }
  if (options.supportsLiveMediaPause || options.mode === 'read') {
    return true;
  }
  return !options.isPaused;
}

export function computeResumeIframeState(options: {
  supportsLiveMediaPause: boolean;
  wasMountedWhenPaused: boolean;
  currentIframeLoaded: boolean;
}): {
  resetIframeLoaded: boolean;
  resetIframeError: boolean;
} {
  if (options.wasMountedWhenPaused && options.currentIframeLoaded) {
    return {
      resetIframeLoaded: false,
      resetIframeError: false,
    };
  }
  return {
    resetIframeLoaded: true,
    resetIframeError: true,
  };
}

export function computeResumeOutcome(options: {
  supportsLiveMediaPause: boolean;
  mode: 'read' | 'listen';
  isMinimized: boolean;
  bridgeInvoked: boolean;
  iframeLoaded: boolean;
}): SutraResumeOutcome {
  if (options.mode === 'read') {
    return {
      shouldAutoExpand: false,
      nextPausedState: false,
      awaitPlaybackConfirm: false,
      pendingResumeOnLoad: false,
    };
  }

  if (!options.supportsLiveMediaPause) {
    return {
      shouldAutoExpand: options.isMinimized,
      nextPausedState: false,
      awaitPlaybackConfirm: false,
      pendingResumeOnLoad: false,
      reason: options.isMinimized ? 'cross_origin_listen' : undefined,
    };
  }

  if (!options.iframeLoaded) {
    return {
      shouldAutoExpand: false,
      nextPausedState: false,
      awaitPlaybackConfirm: true,
      pendingResumeOnLoad: true,
    };
  }

  if (!options.bridgeInvoked) {
    return {
      shouldAutoExpand: options.isMinimized,
      nextPausedState: true,
      awaitPlaybackConfirm: false,
      pendingResumeOnLoad: false,
      reason: 'no_media',
    };
  }

  return {
    shouldAutoExpand: false,
    nextPausedState: false,
    awaitPlaybackConfirm: true,
    pendingResumeOnLoad: false,
  };
}

export function controlIframeMedia(
  iframeEl: HTMLIFrameElement | null,
  action: 'pause' | 'resume'
): boolean {
  if (!iframeEl) return false;
  let invoked = false;

  try {
    const win = iframeEl.contentWindow as SutraBridgeWindow | null;
    if (win?.__antamSutraBridge) {
      const bridgeResult =
        action === 'pause'
          ? win.__antamSutraBridge.pause()
          : win.__antamSutraBridge.resume();
      invoked = bridgeResult !== false;
    }

    if (!invoked && iframeEl.contentDocument) {
      const mediaNodes = iframeEl.contentDocument.querySelectorAll('audio, video');
      mediaNodes.forEach((node) => {
        const media = node as HTMLMediaElement;
        if (action === 'pause') {
          if (!media.paused && !media.ended) {
            media.dataset.antamPausedByHost = '1';
            media.pause();
            invoked = true;
          }
        } else if (
          (media.paused || media.ended) &&
          (media.dataset.antamPausedByHost === '1' || Boolean(media.currentSrc || media.src))
        ) {
          delete media.dataset.antamPausedByHost;
          if (media.ended) {
            try {
              media.currentTime = 0;
            } catch {
              // Ignore seek errors on unseekable streams
            }
          }
          media.muted = false;
          void media.play().catch(() => {});
          invoked = true;
        }
      });
    }
  } catch {
    // Cross-origin access throws SecurityError; fall through to postMessage
  }

  try {
    iframeEl.contentWindow?.postMessage(
      { type: action === 'pause' ? 'antam:sutra-pause' : 'antam:sutra-resume' },
      '*'
    );
  } catch {
    // Ignore postMessage errors
  }

  return invoked;
}
