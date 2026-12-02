export type SutraEmbedCheckState = 'idle' | 'checking' | 'ready' | 'blocked';

export interface SutraBridgeWindow extends Window {
  __antamSutraBridge?: {
    pause: () => void;
    resume: () => void;
  };
}

export const SUTRA_FRAME_PROXY_PREFIX = '/api/sutra-frame/nhuvaytoinghe';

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

export function shouldKeepIframeMounted(options: {
  embedCheckState: SutraEmbedCheckState;
  iframeError: boolean;
  isPaused: boolean;
  supportsLiveMediaPause: boolean;
}): boolean {
  if (options.embedCheckState !== 'ready' || options.iframeError) {
    return false;
  }
  if (options.supportsLiveMediaPause) {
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
  if (options.supportsLiveMediaPause && options.wasMountedWhenPaused && options.currentIframeLoaded) {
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

export function controlIframeMedia(
  iframeEl: HTMLIFrameElement | null,
  action: 'pause' | 'resume'
): boolean {
  if (!iframeEl) return false;
  let invoked = false;

  try {
    const win = iframeEl.contentWindow as SutraBridgeWindow | null;
    if (win?.__antamSutraBridge) {
      if (action === 'pause') {
        win.__antamSutraBridge.pause();
      } else {
        win.__antamSutraBridge.resume();
      }
      invoked = true;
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
          media.dataset.antamPausedByHost === '1' ||
          ((media.currentSrc || media.src) && media.paused && !media.ended)
        ) {
          delete media.dataset.antamPausedByHost;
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
