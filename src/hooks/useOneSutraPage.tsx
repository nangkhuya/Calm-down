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
  resolveClientSutraProxyUrl,
  resolveEffectiveIframeUrl,
  resolveVerifiedProxyFrameUrl,
  supportsSameOriginMediaBridge,
} from '../modules/sanctuary/oneSutraPauseUtils.ts';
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

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, ONE_SUTRA_PAGE_CONFIG.embedCheckTimeoutMs);

    setProxiedFrameUrl(null);
    setEmbedCheckState('checking');
    setIframeLoaded(false);
    setIframeError(false);

    const probeTargetUrl = isAllowlisted ? currentUrl : ONE_SUTRA_PAGE_CONFIG.urls.read;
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
  }, [isActive]);

  // Close session on screen lock
  useEffect(() => {
    const handleLock = () => closeSession();
    window.addEventListener('antam:lock-screen', handleLock);
    return () => window.removeEventListener('antam:lock-screen', handleLock);
  }, [closeSession]);

  const startSession = useCallback(
    (mode: OneSutraMode) => {
      if (!getOneSutraSourceUrl(activeSource, mode)) return;

      if (isActive && selectedMode === mode) {
        setIsMinimized(false);
        setIsMiniPlayerTucked(false);
        if (isPaused) {
          frameMediaControllerRef.current?.resume();
          const resumeState = computeResumeIframeState({
            supportsLiveMediaPause,
            wasMountedWhenPaused: supportsLiveMediaPause || selectedMode === 'read',
            currentIframeLoaded: iframeLoaded,
          });
          setIsPaused(false);
          if (resumeState.resetIframeLoaded) setIframeLoaded(false);
          if (resumeState.resetIframeError) setIframeError(false);
        }
        return;
      }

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
    [activeSource, iframeLoaded, isActive, isPaused, selectedMode, supportsLiveMediaPause]
  );

  const switchMode = useCallback(
    (nextMode: OneSutraMode) => {
      if (nextMode === selectedMode && isActive) return;
      if (!getOneSutraSourceUrl(activeSource, nextMode)) return;
      setSelectedMode(nextMode);
      setRememberedMode(nextMode);
      writeStoredMode(nextMode);
      setIsPaused(false);
      setRetryNonce((prev) => prev + 1);
      audioBridgeRef.current?.onModeSelected?.(nextMode);
    },
    [activeSource, isActive, selectedMode]
  );

  const selectSource = useCallback(
    (source: OneSutraSource) => {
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
    [isActive, selectedMode]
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
    [customSources, isActive, selectedMode]
  );

  const removeCustomSource = useCallback(
    (sourceId: string) => {
      const nextCustom = customSources.filter((src) => src.id !== sourceId);
      setCustomSources(nextCustom);
      writeStoredCustomSources(nextCustom);

      if (selectedSourceId === sourceId) {
        const fallbackSource = ONE_SUTRA_SOURCES[0];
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
    [customSources, isActive, selectedMode, selectedSourceId]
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
    frameMediaControllerRef.current?.pause();
    setIsPaused(true);
  }, [isActive]);

  const resumeSession = useCallback(() => {
    if (!isActive) return;
    frameMediaControllerRef.current?.resume();
    const resumeState = computeResumeIframeState({
      supportsLiveMediaPause,
      wasMountedWhenPaused: supportsLiveMediaPause || selectedMode === 'read',
      currentIframeLoaded: iframeLoaded,
    });
    setIsPaused(false);
    if (resumeState.resetIframeLoaded) setIframeLoaded(false);
    if (resumeState.resetIframeError) setIframeError(false);
  }, [iframeLoaded, isActive, selectedMode, supportsLiveMediaPause]);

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
      frameMediaControllerRef.current?.resume();
      const resumeState = computeResumeIframeState({
        supportsLiveMediaPause,
        wasMountedWhenPaused: supportsLiveMediaPause || selectedMode === 'read',
        currentIframeLoaded: iframeLoaded,
      });
      setIsPaused(false);
      if (resumeState.resetIframeLoaded) setIframeLoaded(false);
      if (resumeState.resetIframeError) setIframeError(false);
    }
    if (!isOnSutraTab) {
      navigate('/sanctuary?tab=sutra');
    }
  }, [iframeLoaded, isActive, isOnSutraTab, isPaused, navigate, selectedMode, supportsLiveMediaPause]);

  const retryEmbed = useCallback(() => {
    setIsPaused(false);
    setRetryNonce((prev) => prev + 1);
  }, []);

  const fallbackToDirectUrl = useCallback(() => {
    setProxiedFrameUrl(null);
    setIframeLoaded(false);
    setIframeError(false);
  }, []);

  const markIframeLoaded = useCallback(() => {
    setIframeLoaded(true);
  }, []);

  const markIframeError = useCallback(() => {
    setIframeError(true);
  }, []);

  const value = useMemo<OneSutraPageContextValue>(
    () => ({
      isActive,
      isMinimized,
      isMiniPlayerTucked,
      isPaused,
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
    }),
    [
      isActive,
      isMinimized,
      isMiniPlayerTucked,
      isPaused,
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
