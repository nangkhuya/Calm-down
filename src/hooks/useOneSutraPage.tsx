import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ALLOWED_ONE_SUTRA_URLS,
  buildCustomOneSutraSource,
  getOneSutraSourceById,
  getOneSutraSourceUrl,
  ONE_SUTRA_PAGE_CONFIG,
  ONE_SUTRA_SOURCES,
  sanitizeStoredCustomSources,
  type OneSutraMode,
  type OneSutraSource,
  type OneSutraSourceCapability,
} from '../config/oneSutraPageConfig.ts';
import {
  consumeContinuitySection,
  useSaveContinuitySnapshot,
  useSystemRefreshPause,
  writeContinuitySection,
} from '../services/app/activityContinuityService.ts';
import {
  computeResumeIframeState,
  computeResumeOutcome,
  resolveClientSutraProxyUrl,
  resolveEffectiveIframeUrl,
  resolveVerifiedProxyFrameUrl,
  supportsSameOriginMediaBridge,
} from '../modules/sanctuary/oneSutraPauseUtils.ts';
import { VI_COPY } from '../i18n/vi-VN.ts';
import { useMindfulnessBellDeferral } from './useMindfulnessBell.tsx';

export type EmbedCheckState = 'idle' | 'checking' | 'ready' | 'blocked';

export interface OneSutraAudioBridge {
  onModeSelected?: (mode: OneSutraMode) => void;
  onCloseAfterSession?: () => void;
}

export interface OneSutraFrameMediaController {
  pause: () => boolean;
  resume: () => boolean;
}

export interface AddCustomSourcePayload {
  capability: OneSutraSourceCapability;
  readUrl?: string;
  listenUrl?: string;
  label?: string;
}

interface OneSutraPageContextValue {
  isActive: boolean;
  isMinimized: boolean;
  isMiniPlayerTucked: boolean;
  isPaused: boolean;
  isResumingMedia: boolean;
  resumeNotice: string | null;
  selectedSourceId: string;
  allSources: readonly OneSutraSource[];
  customSources: readonly OneSutraSource[];
  activeSource: OneSutraSource;
  selectedMode: OneSutraMode;
  rememberedMode: OneSutraMode | null;
  currentUrl: string;
  effectiveFrameUrl: string;
  supportsLiveMediaPause: boolean;
  embedCheckState: EmbedCheckState;
  iframeLoaded: boolean;
  iframeError: boolean;
  retryNonce: number;
  inlineSlotEl: HTMLElement | null;
  isSourceManagerOpen: boolean;
  openSourceManager: () => void;
  closeSourceManager: () => void;
  registerInlineSlot: (el: HTMLElement | null) => void;
  registerAudioBridge: (bridge: OneSutraAudioBridge | null) => void;
  registerFrameMediaController: (controller: OneSutraFrameMediaController | null) => void;
  startSession: (mode: OneSutraMode) => void;
  switchMode: (mode: OneSutraMode) => void;
  selectSource: (source: OneSutraSource) => void;
  addCustomSource: (payload: AddCustomSourcePayload) => { ok: boolean; error?: string };
  removeCustomSource: (sourceId: string) => void;
  minimizeSession: () => void;
  tuckMiniPlayer: () => void;
  untuckMiniPlayer: () => void;
  pauseSession: () => void;
  resumeSession: () => void;
  togglePauseSession: () => void;
  expandSession: () => void;
  closeSession: () => void;
  retryEmbed: () => void;
  fallbackToDirectUrl: () => void;
  markIframeLoaded: () => void;
  markIframeError: () => void;
  consumePendingResumeOnLoad: () => boolean;
  reportIframeMediaState: (payload: { state?: string; ok?: boolean; reason?: string }) => void;
  reportIframeHealth: (payload: { ready: boolean; reason?: string }) => void;
  dismissResumeNotice: () => void;
}

function readStoredMode(): OneSutraMode | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ONE_SUTRA_PAGE_CONFIG.lastModeStorageKey);
    if (raw === 'read' || raw === 'listen') return raw;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeStoredMode(mode: OneSutraMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ONE_SUTRA_PAGE_CONFIG.lastModeStorageKey, mode);
  } catch {
    // Ignore storage errors
  }
}

function readStoredCustomSources(): OneSutraSource[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ONE_SUTRA_PAGE_CONFIG.customSourcesStorageKey);
    if (!raw) return [];
    return sanitizeStoredCustomSources(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeStoredCustomSources(sources: readonly OneSutraSource[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ONE_SUTRA_PAGE_CONFIG.customSourcesStorageKey,
      JSON.stringify(sources)
    );
  } catch {
    // Ignore storage errors
  }
}

function readStoredSourceId(allSources: readonly OneSutraSource[]): string {
  if (typeof window === 'undefined') return ONE_SUTRA_SOURCES[0].id;
  try {
    const raw = window.localStorage.getItem(ONE_SUTRA_PAGE_CONFIG.lastSourceStorageKey);
    return getOneSutraSourceById(raw, allSources).id;
  } catch {
    return ONE_SUTRA_SOURCES[0].id;
  }
}

function writeStoredSourceId(sourceId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ONE_SUTRA_PAGE_CONFIG.lastSourceStorageKey, sourceId);
  } catch {
    // Ignore storage errors
  }
}

const OneSutraPageContext = createContext<OneSutraPageContextValue | null>(null);

export const OneSutraPageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [customSources, setCustomSources] = useState<OneSutraSource[]>(() =>
    readStoredCustomSources()
  );
  const allSources = useMemo<readonly OneSutraSource[]>(
    () => [...ONE_SUTRA_SOURCES, ...customSources],
    [customSources]
  );

  const restoredOneSutraRef = useRef(consumeContinuitySection('oneSutra'));
  const restoredOneSutra = restoredOneSutraRef.current;

  const [isActive, setIsActive] = useState(() => restoredOneSutra?.isActive ?? false);
  const [isMinimized, setIsMinimized] = useState(() => restoredOneSutra?.isMinimized ?? false);
  const [isMiniPlayerTucked, setIsMiniPlayerTucked] = useState(
    () => restoredOneSutra?.isMiniPlayerTucked ?? false
  );
  const [isPaused, setIsPaused] = useState(() => restoredOneSutra?.isPaused ?? false);
  const [selectedSourceId, setSelectedSourceId] = useState<string>(() => {
    if (restoredOneSutra?.selectedSourceId) {
      return getOneSutraSourceById(restoredOneSutra.selectedSourceId, [
        ...ONE_SUTRA_SOURCES,
        ...readStoredCustomSources(),
      ]).id;
    }
    return readStoredSourceId([...ONE_SUTRA_SOURCES, ...readStoredCustomSources()]);
  });
  const [selectedMode, setSelectedMode] = useState<OneSutraMode>(
    () => restoredOneSutra?.selectedMode ?? 'read'
  );
  const [rememberedMode, setRememberedMode] = useState<OneSutraMode | null>(() => readStoredMode());
  const [embedCheckState, setEmbedCheckState] = useState<EmbedCheckState>('idle');
  const [proxiedFrameUrl, setProxiedFrameUrl] = useState<string | null>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeError, setIframeError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [inlineSlotEl, setInlineSlotEl] = useState<HTMLElement | null>(null);
  const [isSourceManagerOpen, setIsSourceManagerOpen] = useState(false);
  const [isResumingMedia, setIsResumingMedia] = useState(false);
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);

  useSaveContinuitySnapshot(() => {
    if (!isActive) return;
    writeContinuitySection('oneSutra', {
      isActive,
      isMinimized,
      isMiniPlayerTucked,
      isPaused,
      selectedSourceId,
      selectedMode,
    });
  });

  const audioBridgeRef = useRef<OneSutraAudioBridge | null>(null);
  const frameMediaControllerRef = useRef<OneSutraFrameMediaController | null>(null);
  const pendingResumeOnLoadRef = useRef(false);
  const isResumingMediaRef = useRef(false);
  const resumingTimeoutRef = useRef<number | null>(null);
  const embedCheckCacheRef = useRef(
    new Map<
      string,
      { embeddable?: boolean | 'unknown'; frameUrl?: string; expiresAt: number }
    >()
  );
  const bypassEmbedCacheRef = useRef(false);
  const autoHealthFallbackUsedRef = useRef(false);

  const clearResumingTimeout = useCallback(() => {
    if (resumingTimeoutRef.current !== null) {
      window.clearTimeout(resumingTimeoutRef.current);
      resumingTimeoutRef.current = null;
    }
  }, []);

  const setResumingState = useCallback(
    (next: boolean) => {
      isResumingMediaRef.current = next;
      setIsResumingMedia(next);
      clearResumingTimeout();
      if (next && typeof window !== 'undefined') {
        resumingTimeoutRef.current = window.setTimeout(() => {
          resumingTimeoutRef.current = null;
          isResumingMediaRef.current = false;
          setIsResumingMedia(false);
        }, 3200);
      }
    },
    [clearResumingTimeout]
  );

  useEffect(() => clearResumingTimeout, [clearResumingTimeout]);

  const activeSource = getOneSutraSourceById(selectedSourceId, allSources);
  const currentUrl =
    getOneSutraSourceUrl(activeSource, selectedMode) ??
    getOneSutraSourceUrl(activeSource, selectedMode === 'read' ? 'listen' : 'read') ??
    ONE_SUTRA_PAGE_CONFIG.urls[selectedMode];
  const effectiveFrameUrl = resolveEffectiveIframeUrl(currentUrl, proxiedFrameUrl);
  const supportsLiveMediaPause = supportsSameOriginMediaBridge(effectiveFrameUrl);

  useSystemRefreshPause({
    isActive: () => isActive && !isPaused,
    onPause: () => {
      frameMediaControllerRef.current?.pause();
    },
    onResume: () => {
      if (!isPaused) {
        frameMediaControllerRef.current?.resume();
      }
    },
  });

  const isOnSutraTab = useMemo(() => {
    const normalizedPath =
      location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : location.pathname;
    if (normalizedPath !== '/sanctuary') return false;
    return new URLSearchParams(location.search).get('tab') === 'sutra';
  }, [location.pathname, location.search]);

  useMindfulnessBellDeferral('one-sutra-page', isActive && selectedMode === 'listen');

  const prevIsOnSutraTabRef = useRef(isOnSutraTab);
  const prevRouteRef = useRef(`${location.pathname}${location.search}`);

  // Auto-minimize directly to screen edge when leaving /sanctuary?tab=sutra while active,
  // and re-tuck expanded edge pill on other route changes.
  useEffect(() => {
    const wasOnSutraTab = prevIsOnSutraTabRef.current;
    prevIsOnSutraTabRef.current = isOnSutraTab;

    const nextRoute = `${location.pathname}${location.search}`;
    const routeChanged = prevRouteRef.current !== nextRoute;
    prevRouteRef.current = nextRoute;

    if (wasOnSutraTab && !isOnSutraTab && isActive && !isMinimized) {
      setIsMinimized(true);
      setIsMiniPlayerTucked(true);
      return;
    }

    if (routeChanged && isActive && isMinimized) {
      setIsMiniPlayerTucked(true);
    }
  }, [isActive, isMinimized, isOnSutraTab, location.pathname, location.search]);

  // Probe /api/embed-check for allowlisted URLs (and proxy availability for custom nhuvaytoinghe URLs).
  // Never assume /api/sutra-frame exists on static deployments (e.g., Vercel) unless backend confirms it.
  useEffect(() => {
    if (!isActive) return;

    const clientProxyPath = resolveClientSutraProxyUrl(currentUrl);
    const isAllowlisted = ALLOWED_ONE_SUTRA_URLS.includes(currentUrl);

    if (!isAllowlisted && !clientProxyPath) {
      setProxiedFrameUrl(null);
      setIframeLoaded(false);
      setIframeError(false);
      setEmbedCheckState('ready');
      return;
    }

    const probeTargetUrl = isAllowlisted ? currentUrl : ONE_SUTRA_PAGE_CONFIG.urls.read;
    const forceBypass = bypassEmbedCacheRef.current;
    bypassEmbedCacheRef.current = false;

    if (!forceBypass) {
      const cached = embedCheckCacheRef.current.get(probeTargetUrl);
      if (cached && Date.now() < cached.expiresAt) {
        if (isAllowlisted && cached.embeddable === false) {
          setProxiedFrameUrl(null);
          setEmbedCheckState('blocked');
          return;
        }
        const verifiedProxy = resolveVerifiedProxyFrameUrl(cached);
        setProxiedFrameUrl(
          verifiedProxy ? (isAllowlisted ? verifiedProxy : clientProxyPath) : null
        );
        setIframeLoaded(false);
        setIframeError(false);
        setEmbedCheckState('ready');
        return;
      }
    }

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, ONE_SUTRA_PAGE_CONFIG.embedCheckTimeoutMs);

    setProxiedFrameUrl(null);
    setEmbedCheckState('checking');
    setIframeLoaded(false);
    setIframeError(false);

    const checkUrl = `${ONE_SUTRA_PAGE_CONFIG.embedCheckEndpoint}?url=${encodeURIComponent(probeTargetUrl)}&frame=1`;

    fetch(checkUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (resp) => {
        if (!resp.ok) return null;
        const contentType = (resp.headers.get('content-type') ?? '').toLowerCase();
        if (!contentType.includes('application/json')) return null;
        return (await resp.json()) as { embeddable?: boolean | 'unknown'; frameUrl?: string };
      })
      .then((data) => {
        if (cancelled) return;
        if (data) {
          embedCheckCacheRef.current.set(probeTargetUrl, {
            ...data,
            expiresAt: Date.now() + 30 * 60 * 1000,
          });
        }
        if (isAllowlisted && data?.embeddable === false) {
          setProxiedFrameUrl(null);
          setEmbedCheckState('blocked');
          return;
        }
        const verifiedProxy = resolveVerifiedProxyFrameUrl(data);
        setProxiedFrameUrl(
          verifiedProxy ? (isAllowlisted ? verifiedProxy : clientProxyPath) : null
        );
        setEmbedCheckState('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setProxiedFrameUrl(null);
        setEmbedCheckState('ready');
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [isActive, currentUrl, retryNonce]);

  // 10s iframe load timeout fallback
  useEffect(() => {
    if (
      !isActive ||
      (!supportsLiveMediaPause && selectedMode !== 'read' && isPaused) ||
      embedCheckState !== 'ready' ||
      iframeLoaded ||
      iframeError
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setIframeError(true);
    }, ONE_SUTRA_PAGE_CONFIG.embedLoadTimeoutMs);

    return () => window.clearTimeout(timer);
  }, [
    isActive,
    isPaused,
    selectedMode,
    supportsLiveMediaPause,
    embedCheckState,
    iframeLoaded,
    iframeError,
  ]);

  const registerInlineSlot = useCallback((el: HTMLElement | null) => {
    setInlineSlotEl((prev) => (prev === el ? prev : el));
  }, []);

  const registerAudioBridge = useCallback((bridge: OneSutraAudioBridge | null) => {
    audioBridgeRef.current = bridge;
  }, []);

  const registerFrameMediaController = useCallback(
    (controller: OneSutraFrameMediaController | null) => {
      frameMediaControllerRef.current = controller;
    },
    []
  );

  const openSourceManager = useCallback(() => {
    setIsSourceManagerOpen(true);
  }, []);

  const closeSourceManager = useCallback(() => {
    setIsSourceManagerOpen(false);
  }, []);

  const closeSession = useCallback(() => {
    const hadSession = isActive;
    pendingResumeOnLoadRef.current = false;
    setResumingState(false);
    setResumeNotice(null);
    frameMediaControllerRef.current?.pause();
    setIsActive(false);
    setIsMinimized(false);
    setIsMiniPlayerTucked(false);
    setIsPaused(false);
    setEmbedCheckState('idle');
    setProxiedFrameUrl(null);
    setIframeLoaded(false);
    setIframeError(false);
    if (hadSession) {
      audioBridgeRef.current?.onCloseAfterSession?.();
    }
  }, [isActive, setResumingState]);

  // Close session on screen lock
  useEffect(() => {
    const handleLock = () => closeSession();
    window.addEventListener('antam:lock-screen', handleLock);
    return () => window.removeEventListener('antam:lock-screen', handleLock);
  }, [closeSession]);

  const resumeSessionInternal = useCallback(
    (options?: { keepInline?: boolean }) => {
      if (!isActive) return;
      const keepInline = options?.keepInline ?? false;
      const effectiveMinimized = keepInline ? false : isMinimized;
      const invoked = iframeLoaded ? (frameMediaControllerRef.current?.resume() ?? false) : false;
      const outcome = computeResumeOutcome({
        supportsLiveMediaPause,
        mode: selectedMode,
        isMinimized: effectiveMinimized,
        bridgeInvoked: invoked,
        iframeLoaded,
      });
      const resumeState = computeResumeIframeState({
        supportsLiveMediaPause,
        wasMountedWhenPaused: supportsLiveMediaPause || selectedMode === 'read',
        currentIframeLoaded: iframeLoaded,
      });

      pendingResumeOnLoadRef.current = outcome.pendingResumeOnLoad;
      setIsPaused(outcome.nextPausedState);
      if (resumeState.resetIframeLoaded) setIframeLoaded(false);
      if (resumeState.resetIframeError) setIframeError(false);

      if (outcome.awaitPlaybackConfirm) {
        setResumingState(true);
      } else {
        setResumingState(false);
      }

      if (outcome.reason === 'no_media') {
        setResumeNotice(VI_COPY.sanctuary.oneSutraPage.controls.resumePickTrackPrompt);
      } else if (outcome.reason === 'cross_origin_listen') {
        setResumeNotice(VI_COPY.sanctuary.oneSutraPage.controls.resumeTapPrompt);
      } else {
        setResumeNotice(null);
      }

      if (outcome.shouldAutoExpand) {
        setIsMinimized(false);
        setIsMiniPlayerTucked(false);
        if (!isOnSutraTab) {
          navigate('/sanctuary?tab=sutra');
        }
      }
    },
    [
      iframeLoaded,
      isActive,
      isMinimized,
      isOnSutraTab,
      navigate,
      selectedMode,
      setResumingState,
      supportsLiveMediaPause,
    ]
  );

  const startSession = useCallback(
    (mode: OneSutraMode) => {
      if (!getOneSutraSourceUrl(activeSource, mode)) return;

      if (isActive && selectedMode === mode) {
        setIsMinimized(false);
        setIsMiniPlayerTucked(false);
        if (isPaused) {
          resumeSessionInternal({ keepInline: true });
        }
        return;
      }

      autoHealthFallbackUsedRef.current = false;
      pendingResumeOnLoadRef.current = false;
      setResumingState(false);
      setResumeNotice(null);
      setSelectedMode(mode);
      setRememberedMode(mode);
      writeStoredMode(mode);
      setRetryNonce((prev) => prev + 1);
      setIsActive(true);
      setIsMinimized(false);
      setIsMiniPlayerTucked(false);
      setIsPaused(false);
      audioBridgeRef.current?.onModeSelected?.(mode);
    },
    [activeSource, isActive, isPaused, resumeSessionInternal, selectedMode, setResumingState]
  );

  const switchMode = useCallback(
    (nextMode: OneSutraMode) => {
      if (nextMode === selectedMode && isActive) return;
      if (!getOneSutraSourceUrl(activeSource, nextMode)) return;
      autoHealthFallbackUsedRef.current = false;
      pendingResumeOnLoadRef.current = false;
      setResumingState(false);
      setResumeNotice(null);
      setSelectedMode(nextMode);
      setRememberedMode(nextMode);
      writeStoredMode(nextMode);
      setIsPaused(false);
      setRetryNonce((prev) => prev + 1);
      audioBridgeRef.current?.onModeSelected?.(nextMode);
    },
    [activeSource, isActive, selectedMode, setResumingState]
  );

  const selectSource = useCallback(
    (source: OneSutraSource) => {
      autoHealthFallbackUsedRef.current = false;
      pendingResumeOnLoadRef.current = false;
      setResumingState(false);
      setResumeNotice(null);
      setSelectedSourceId(source.id);
      writeStoredSourceId(source.id);
      setIsPaused(false);

      if (!getOneSutraSourceUrl(source, selectedMode)) {
        const fallbackMode: OneSutraMode = selectedMode === 'read' ? 'listen' : 'read';
        if (getOneSutraSourceUrl(source, fallbackMode)) {
          setSelectedMode(fallbackMode);
          setRememberedMode(fallbackMode);
          writeStoredMode(fallbackMode);
        }
      }

      if (isActive) {
        setRetryNonce((prev) => prev + 1);
      }
    },
    [isActive, selectedMode, setResumingState]
  );

  const addCustomSource = useCallback(
    (payload: AddCustomSourcePayload): { ok: boolean; error?: string } => {
      const built = buildCustomOneSutraSource(payload);
      if (!built.source) {
        return { ok: false, error: built.error ?? 'Không thể thêm nguồn này.' };
      }

      const nextCustom = [...customSources, built.source];
      setCustomSources(nextCustom);
      writeStoredCustomSources(nextCustom);

      autoHealthFallbackUsedRef.current = false;
      pendingResumeOnLoadRef.current = false;
      setResumingState(false);
      setResumeNotice(null);
      setSelectedSourceId(built.source.id);
      writeStoredSourceId(built.source.id);
      setIsPaused(false);

      if (!getOneSutraSourceUrl(built.source, selectedMode)) {
        const fallbackMode: OneSutraMode = selectedMode === 'read' ? 'listen' : 'read';
        if (getOneSutraSourceUrl(built.source, fallbackMode)) {
          setSelectedMode(fallbackMode);
          setRememberedMode(fallbackMode);
          writeStoredMode(fallbackMode);
        }
      }

      if (isActive) {
        setRetryNonce((prev) => prev + 1);
      }

      return { ok: true };
    },
    [customSources, isActive, selectedMode, setResumingState]
  );

  const removeCustomSource = useCallback(
    (sourceId: string) => {
      const nextCustom = customSources.filter((src) => src.id !== sourceId);
      setCustomSources(nextCustom);
      writeStoredCustomSources(nextCustom);

      if (selectedSourceId === sourceId) {
        const fallbackSource = ONE_SUTRA_SOURCES[0];
        autoHealthFallbackUsedRef.current = false;
        pendingResumeOnLoadRef.current = false;
        setResumingState(false);
        setResumeNotice(null);
        setSelectedSourceId(fallbackSource.id);
        writeStoredSourceId(fallbackSource.id);
        setIsPaused(false);

        if (!getOneSutraSourceUrl(fallbackSource, selectedMode)) {
          const fallbackMode: OneSutraMode = selectedMode === 'read' ? 'listen' : 'read';
          if (getOneSutraSourceUrl(fallbackSource, fallbackMode)) {
            setSelectedMode(fallbackMode);
            setRememberedMode(fallbackMode);
            writeStoredMode(fallbackMode);
          }
        }

        if (isActive) {
          setRetryNonce((prev) => prev + 1);
        }
      }
    },
    [customSources, isActive, selectedMode, selectedSourceId, setResumingState]
  );

  const minimizeSession = useCallback(() => {
    if (!isActive) return;
    setIsMinimized(true);
    setIsMiniPlayerTucked(true);
  }, [isActive]);

  const tuckMiniPlayer = useCallback(() => {
    setIsMiniPlayerTucked(true);
  }, []);

  const untuckMiniPlayer = useCallback(() => {
    setIsMiniPlayerTucked(false);
  }, []);

  const pauseSession = useCallback(() => {
    if (!isActive) return;
    pendingResumeOnLoadRef.current = false;
    setResumingState(false);
    setResumeNotice(null);
    frameMediaControllerRef.current?.pause();
    setIsPaused(true);
  }, [isActive, setResumingState]);

  const resumeSession = useCallback(() => {
    resumeSessionInternal();
  }, [resumeSessionInternal]);

  const togglePauseSession = useCallback(() => {
    if (!isActive) return;
    if (isPaused) {
      resumeSession();
    } else {
      pauseSession();
    }
  }, [isActive, isPaused, pauseSession, resumeSession]);

  const expandSession = useCallback(() => {
    if (!isActive) return;
    setIsMinimized(false);
    setIsMiniPlayerTucked(false);
    if (isPaused) {
      resumeSessionInternal({ keepInline: true });
    }
    if (!isOnSutraTab) {
      navigate('/sanctuary?tab=sutra');
    }
  }, [isActive, isOnSutraTab, isPaused, navigate, resumeSessionInternal]);

  const retryEmbed = useCallback(() => {
    bypassEmbedCacheRef.current = true;
    autoHealthFallbackUsedRef.current = false;
    embedCheckCacheRef.current.clear();
    pendingResumeOnLoadRef.current = false;
    setResumingState(false);
    setResumeNotice(null);
    setIsPaused(false);
    setRetryNonce((prev) => prev + 1);
  }, [setResumingState]);

  const fallbackToDirectUrl = useCallback(() => {
    pendingResumeOnLoadRef.current = false;
    setResumingState(false);
    setProxiedFrameUrl(null);
    setIframeLoaded(false);
    setIframeError(false);
  }, [setResumingState]);

  const markIframeLoaded = useCallback(() => {
    setIframeLoaded(true);
  }, []);

  const markIframeError = useCallback(() => {
    pendingResumeOnLoadRef.current = false;
    setResumingState(false);
    setIframeError(true);
  }, [setResumingState]);

  const consumePendingResumeOnLoad = useCallback(() => {
    if (!pendingResumeOnLoadRef.current) return false;
    pendingResumeOnLoadRef.current = false;
    return true;
  }, []);

  const dismissResumeNotice = useCallback(() => {
    setResumeNotice(null);
  }, []);

  const reportIframeHealth = useCallback(
    (payload: { ready: boolean; reason?: string }) => {
      if (payload.ready) return;
      if (supportsLiveMediaPause && !autoHealthFallbackUsedRef.current) {
        autoHealthFallbackUsedRef.current = true;
        fallbackToDirectUrl();
        return;
      }
      pendingResumeOnLoadRef.current = false;
      setResumingState(false);
      setIframeError(true);
    },
    [fallbackToDirectUrl, setResumingState, supportsLiveMediaPause]
  );

  const reportIframeMediaState = useCallback(
    (payload: { state?: string; ok?: boolean; reason?: string }) => {
      if (payload.state === 'playing' && payload.ok !== false) {
        pendingResumeOnLoadRef.current = false;
        setResumingState(false);
        setIsPaused(false);
        setResumeNotice(null);
        return;
      }

      if (payload.ok === false) {
        pendingResumeOnLoadRef.current = false;
        setResumingState(false);
        setIsPaused(true);
        setResumeNotice(
          payload.reason === 'no_media'
            ? VI_COPY.sanctuary.oneSutraPage.controls.resumePickTrackPrompt
            : VI_COPY.sanctuary.oneSutraPage.controls.resumeTapPrompt
        );
        if (isMinimized) {
          setIsMinimized(false);
          setIsMiniPlayerTucked(false);
          if (!isOnSutraTab) {
            navigate('/sanctuary?tab=sutra');
          }
        }
        return;
      }

      if (payload.state === 'ended' && payload.ok === true) {
        setResumingState(false);
        setIsPaused(true);
        return;
      }

      if (payload.state === 'paused' && payload.ok === true && !isResumingMediaRef.current) {
        setIsPaused(true);
      }
    },
    [isMinimized, isOnSutraTab, navigate, setResumingState]
  );

  const value = useMemo<OneSutraPageContextValue>(
    () => ({
      isActive,
      isMinimized,
      isMiniPlayerTucked,
      isPaused,
      isResumingMedia,
      resumeNotice,
      selectedSourceId,
      allSources,
      customSources,
      activeSource,
      selectedMode,
      rememberedMode,
      currentUrl,
      effectiveFrameUrl,
      supportsLiveMediaPause,
      embedCheckState,
      iframeLoaded,
      iframeError,
      retryNonce,
      inlineSlotEl,
      isSourceManagerOpen,
      openSourceManager,
      closeSourceManager,
      registerInlineSlot,
      registerAudioBridge,
      registerFrameMediaController,
      startSession,
      switchMode,
      selectSource,
      addCustomSource,
      removeCustomSource,
      minimizeSession,
      tuckMiniPlayer,
      untuckMiniPlayer,
      pauseSession,
      resumeSession,
      togglePauseSession,
      expandSession,
      closeSession,
      retryEmbed,
      fallbackToDirectUrl,
      markIframeLoaded,
      markIframeError,
      consumePendingResumeOnLoad,
      reportIframeMediaState,
      reportIframeHealth,
      dismissResumeNotice,
    }),
    [
      isActive,
      isMinimized,
      isMiniPlayerTucked,
      isPaused,
      isResumingMedia,
      resumeNotice,
      selectedSourceId,
      allSources,
      customSources,
      activeSource,
      selectedMode,
      rememberedMode,
      currentUrl,
      effectiveFrameUrl,
      supportsLiveMediaPause,
      embedCheckState,
      iframeLoaded,
      iframeError,
      retryNonce,
      inlineSlotEl,
      isSourceManagerOpen,
      openSourceManager,
      closeSourceManager,
      registerInlineSlot,
      registerAudioBridge,
      registerFrameMediaController,
      startSession,
      switchMode,
      selectSource,
      addCustomSource,
      removeCustomSource,
      minimizeSession,
      tuckMiniPlayer,
      untuckMiniPlayer,
      pauseSession,
      resumeSession,
      togglePauseSession,
      expandSession,
      closeSession,
      retryEmbed,
      fallbackToDirectUrl,
      markIframeLoaded,
      markIframeError,
      consumePendingResumeOnLoad,
      reportIframeMediaState,
      reportIframeHealth,
      dismissResumeNotice,
    ]
  );

  return <OneSutraPageContext.Provider value={value}>{children}</OneSutraPageContext.Provider>;
};

export function useOneSutraPage(): OneSutraPageContextValue {
  const ctx = useContext(OneSutraPageContext);
  if (!ctx) {
    throw new Error('useOneSutraPage must be used inside OneSutraPageProvider');
  }
  return ctx;
}
