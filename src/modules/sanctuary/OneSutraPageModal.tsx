import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Headphones,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
} from 'lucide-react';
import {
  ONE_SUTRA_PAGE_CONFIG,
  type OneSutraMode,
} from '../../config/oneSutraPageConfig.ts';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useOneSutraPage } from '../../hooks/useOneSutraPage.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';

type ModalStep = 'choose' | 'view';
type EmbedCheckState = 'idle' | 'checking' | 'ready' | 'blocked';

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

function openExternalSafely(url: string): void {
  if (typeof window === 'undefined') return;
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (!opened) {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
    'iframe',
  ].join(',');

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((el) => {
    if (el.hasAttribute('disabled')) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });
}

export const OneSutraPageModal: React.FC = () => {
  const {
    isOpen,
    isMinimized,
    isMiniPlayerTucked,
    triggerRef,
    minimizeModal,
    tuckMiniPlayer,
    untuckMiniPlayer,
    expandModal,
    closeModal,
    notifyModeSelected,
  } = useOneSutraPage();
  const { preferences } = usePreferences();
  const location = useLocation();
  const copy = VI_COPY.sanctuary.oneSutraPage;
  const titleId = useId();

  const normalizedPathname =
    location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : location.pathname;
  const isHomePage = normalizedPathname === '/';
  const isModalBlocking = isOpen && !isMinimized;

  useMindfulnessBellDeferral('one-sutra-page-modal', isModalBlocking);

  const [step, setStep] = useState<ModalStep>('choose');
  const [selectedMode, setSelectedMode] = useState<OneSutraMode>('read');
  const [rememberedMode, setRememberedMode] = useState<OneSutraMode | null>(() => readStoredMode());
  const [embedCheckState, setEmbedCheckState] = useState<EmbedCheckState>('idle');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeError, setIframeError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(`(max-width: ${ONE_SUTRA_PAGE_CONFIG.mobileBreakpointPx - 0.02}px)`).matches
      : false
  );

  const [osReducedMotion, setOsReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const prefersReduced = preferences.reducedMotion || osReducedMotion;

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const readCardRef = useRef<HTMLButtonElement | null>(null);
  const listenCardRef = useRef<HTMLButtonElement | null>(null);
  const readRadioRef = useRef<HTMLButtonElement | null>(null);
  const listenRadioRef = useRef<HTMLButtonElement | null>(null);
  const viewBackBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  // Mobile sheet swipe-down gesture state (handle/header only)
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);

  // History state guard for mobile/Android Back button (only while modal is expanded)
  const pushedHistoryRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mobileQuery = window.matchMedia(
      `(max-width: ${ONE_SUTRA_PAGE_CONFIG.mobileBreakpointPx - 0.02}px)`
    );
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const onMobileChange = () => setIsMobileViewport(mobileQuery.matches);
    const onMotionChange = () => setOsReducedMotion(motionQuery.matches);

    onMobileChange();
    onMotionChange();
    mobileQuery.addEventListener('change', onMobileChange);
    motionQuery.addEventListener('change', onMotionChange);
    return () => {
      mobileQuery.removeEventListener('change', onMobileChange);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  const requestClose = useCallback(() => {
    setDragOffsetY(0);
    setIsDraggingSheet(false);
    closeModal();
  }, [closeModal]);

  const requestMinimize = useCallback(() => {
    setDragOffsetY(0);
    setIsDraggingSheet(false);
    minimizeModal();
  }, [minimizeModal]);

  // Reset modal step & remembered mode whenever opened/closed (NOT when toggling minimized)
  useEffect(() => {
    if (isOpen) {
      setStep('choose');
      setRememberedMode(readStoredMode());
      setEmbedCheckState('idle');
      setIframeLoaded(false);
      setIframeError(false);
      setDragOffsetY(0);
      setIsDraggingSheet(false);
    } else {
      setStep('choose');
      setEmbedCheckState('idle');
      setIframeLoaded(false);
      setIframeError(false);
      setDragOffsetY(0);
      setIsDraggingSheet(false);
    }
  }, [isOpen]);

  // Capture focus when opening & restore focus only when fully closing
  useEffect(() => {
    if (isOpen && !wasOpenRef.current && typeof document !== 'undefined') {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      wasOpenRef.current = true;
      return;
    }

    if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const connectedTrigger =
        triggerRef.current && triggerRef.current.isConnected ? triggerRef.current : null;
      const connectedPrev =
        previousFocusRef.current && previousFocusRef.current.isConnected
          ? previousFocusRef.current
          : null;
      const returnTarget = connectedTrigger ?? connectedPrev;
      if (returnTarget && typeof returnTarget.focus === 'function') {
        window.requestAnimationFrame(() => {
          returnTarget.focus();
        });
      }
    }
  }, [isOpen, triggerRef]);

  // Safe iOS-friendly background scroll lock + #root inert/aria-hidden ONLY while expanded
  useEffect(() => {
    if (!isModalBlocking || typeof document === 'undefined') return;

    const scrollY = window.scrollY;
    const body = document.body;
    const html = document.documentElement;
    const rootEl = document.getElementById('root');

    const prevBodyStyle = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    const prevHtmlOverflow = html.style.overflow;
    const prevRootAriaHidden = rootEl?.getAttribute('aria-hidden') ?? null;
    const prevRootInert = rootEl?.hasAttribute('inert') ?? false;

    html.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';

    if (rootEl) {
      rootEl.setAttribute('aria-hidden', 'true');
      rootEl.setAttribute('inert', '');
    }

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.position = prevBodyStyle.position;
      body.style.top = prevBodyStyle.top;
      body.style.left = prevBodyStyle.left;
      body.style.right = prevBodyStyle.right;
      body.style.width = prevBodyStyle.width;
      body.style.overflow = prevBodyStyle.overflow;
      window.scrollTo(0, scrollY);

      if (rootEl) {
        if (prevRootAriaHidden === null) {
          rootEl.removeAttribute('aria-hidden');
        } else {
          rootEl.setAttribute('aria-hidden', prevRootAriaHidden);
        }
        if (!prevRootInert) {
          rootEl.removeAttribute('inert');
        }
      }
    };
  }, [isModalBlocking]);

  // Browser / Android hardware Back button handling ONLY while expanded (never intercept while minimized)
  useEffect(() => {
    if (!isModalBlocking || typeof window === 'undefined') return;

    closedByPopstateRef.current = false;
    const currentState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};

    if (!currentState.antamOneSutraModal) {
      window.history.pushState(
        { ...currentState, antamOneSutraModal: true },
        '',
        window.location.href
      );
      pushedHistoryRef.current = true;
    }

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        closedByPopstateRef.current = true;
        requestClose();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (
        pushedHistoryRef.current &&
        !closedByPopstateRef.current &&
        window.history.state &&
        typeof window.history.state === 'object' &&
        window.history.state.antamOneSutraModal
      ) {
        pushedHistoryRef.current = false;
        window.history.back();
      }
    };
  }, [isModalBlocking, requestClose]);

  // Escape key & focus trap ONLY while expanded
  useEffect(() => {
    if (!isModalBlocking) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
        return;
      }

      if (event.key === 'Tab') {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !dialogRef.current?.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !dialogRef.current?.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalBlocking, requestClose]);

  // Set sensible initial focus on open, expand, or step transitions
  useEffect(() => {
    if (!isModalBlocking) return;
    const timer = window.setTimeout(() => {
      if (step === 'choose') {
        if (rememberedMode === 'listen') {
          listenCardRef.current?.focus();
        } else {
          readCardRef.current?.focus();
        }
      } else {
        viewBackBtnRef.current?.focus();
      }
    }, 40);
    return () => window.clearTimeout(timer);
  }, [isModalBlocking, step, rememberedMode]);

  const currentUrl = ONE_SUTRA_PAGE_CONFIG.urls[selectedMode];

  // Probe /api/embed-check when entering Step 2 or switching Đọc <-> Nghe
  useEffect(() => {
    if (!isOpen || step !== 'view') return;

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, ONE_SUTRA_PAGE_CONFIG.embedCheckTimeoutMs);

    setEmbedCheckState('checking');
    setIframeLoaded(false);
    setIframeError(false);

    const checkUrl = `${ONE_SUTRA_PAGE_CONFIG.embedCheckEndpoint}?url=${encodeURIComponent(currentUrl)}`;

    fetch(checkUrl, {
      method: 'GET',
      signal: controller.signal,
    })
      .then(async (resp) => {
        if (!resp.ok) return { embeddable: 'unknown' as const };
        return (await resp.json()) as { embeddable?: boolean | 'unknown' };
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.embeddable === false) {
          setEmbedCheckState('blocked');
        } else {
          setEmbedCheckState('ready');
        }
      })
      .catch(() => {
        if (cancelled) return;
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
  }, [isOpen, step, currentUrl, retryNonce]);

  // 10s iframe load timeout fallback
  useEffect(() => {
    if (!isOpen || step !== 'view' || embedCheckState !== 'ready' || iframeLoaded || iframeError) {
      return;
    }

    const timer = window.setTimeout(() => {
      setIframeError(true);
    }, ONE_SUTRA_PAGE_CONFIG.embedLoadTimeoutMs);

    return () => window.clearTimeout(timer);
  }, [isOpen, step, embedCheckState, iframeLoaded, iframeError]);

  const handleChooseMode = (mode: OneSutraMode) => {
    setSelectedMode(mode);
    setRememberedMode(mode);
    writeStoredMode(mode);
    setRetryNonce((prev) => prev + 1);
    setStep('view');
    notifyModeSelected(mode);
  };

  const handleSwitchMode = (nextMode: OneSutraMode) => {
    if (nextMode === selectedMode) return;
    setSelectedMode(nextMode);
    setRememberedMode(nextMode);
    writeStoredMode(nextMode);
    setRetryNonce((prev) => prev + 1);
    notifyModeSelected(nextMode);
  };

  const handleBackToChoose = () => {
    setStep('choose');
    setEmbedCheckState('idle');
    setIframeLoaded(false);
    setIframeError(false);
  };

  const handleRadioKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, current: OneSutraMode) => {
    if (
      event.key === 'ArrowRight' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowUp'
    ) {
      event.preventDefault();
      const next: OneSutraMode = current === 'read' ? 'listen' : 'read';
      handleSwitchMode(next);
      window.requestAnimationFrame(() => {
        if (next === 'read') {
          readRadioRef.current?.focus();
        } else {
          listenRadioRef.current?.focus();
        }
      });
    }
  };

  // Swipe-down gesture handlers strictly bound to drag handle & top bar header (never iframe)
  const handleSheetHeaderPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobileViewport || isMinimized) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, [role="radio"]')) return;

    dragStartYRef.current = event.clientY;
    dragStartTimeRef.current = Date.now();
    setIsDraggingSheet(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleSheetHeaderPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobileViewport || isMinimized || !isDraggingSheet || dragStartYRef.current === null) return;
    const delta = Math.max(0, event.clientY - dragStartYRef.current);
    setDragOffsetY(delta);
  };

  const handleSheetHeaderPointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobileViewport || isMinimized || !isDraggingSheet) return;
    const delta = dragStartYRef.current !== null ? Math.max(0, event.clientY - dragStartYRef.current) : 0;
    const elapsed = Math.max(1, Date.now() - dragStartTimeRef.current);
    const velocity = delta / elapsed;

    dragStartYRef.current = null;
    setIsDraggingSheet(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (delta >= ONE_SUTRA_PAGE_CONFIG.swipeCloseThresholdPx || (delta > 36 && velocity > 0.45)) {
      requestClose();
    } else {
      setDragOffsetY(0);
    }
  };

  if (typeof document === 'undefined') return null;

  const modalDurationSec = ONE_SUTRA_PAGE_CONFIG.modalTransitionMs / 1000;
  const stepDurationSec = ONE_SUTRA_PAGE_CONFIG.stepTransitionMs / 1000;
  const easeOutCurve: [number, number, number, number] = [0.22, 1, 0.36, 1];

  const sheetInitial = prefersReduced
    ? { opacity: 0 }
    : isMobileViewport
      ? { opacity: 0, y: '100%' }
      : { opacity: 0, scale: 0.98 };

  const sheetAnimate = prefersReduced
    ? { opacity: 1, ...(isMobileViewport && !isMinimized && dragOffsetY > 0 ? { y: dragOffsetY } : {}) }
    : isMobileViewport
      ? { opacity: 1, y: isMinimized ? 0 : dragOffsetY }
      : { opacity: 1, scale: 1 };

  const sheetExit = prefersReduced
    ? { opacity: 0 }
    : isMobileViewport
      ? { opacity: 0, y: '100%' }
      : { opacity: 0, scale: 0.98 };

  const showLoadingOverlay =
    step === 'view' &&
    (embedCheckState === 'checking' ||
      (embedCheckState === 'ready' && !iframeLoaded && !iframeError));

  const showFallbackCard =
    step === 'view' && (embedCheckState === 'blocked' || iframeError);

  const shouldMountIframe =
    isOpen && step === 'view' && embedCheckState === 'ready' && !iframeError;

  const minimizedPositionClass = isHomePage
    ? 'pointer-events-none fixed bottom-[calc(8.35rem+max(0.5rem,env(safe-area-inset-bottom)))] left-3 right-3 z-[45] md:bottom-20 md:left-auto md:right-6 md:w-[min(420px,calc(100vw-3rem))]'
    : 'pointer-events-none fixed bottom-[calc(4.75rem+max(0.5rem,env(safe-area-inset-bottom)))] left-3 right-3 z-[45] md:bottom-6 md:left-auto md:right-6 md:w-[min(420px,calc(100vw-3rem))]';

  const modalNode = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="one-sutra-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: modalDurationSec, ease: easeOutCurve }}
          onClick={(event) => {
            if (!isMinimized && event.target === event.currentTarget && step === 'choose') {
              requestClose();
            }
          }}
          className={
            isMinimized
              ? minimizedPositionClass
              : `fixed inset-0 z-[105] flex bg-[var(--backdrop-scrim)] backdrop-blur-[8px] ${
                  isMobileViewport
                    ? 'items-end justify-center pt-[max(12px,env(safe-area-inset-top))]'
                    : 'items-center justify-center p-4 sm:p-6'
                }`
          }
        >
          <motion.div
            ref={dialogRef}
            role={isMinimized ? 'region' : 'dialog'}
            aria-modal={isMinimized ? undefined : true}
            aria-label={isMinimized ? copy.controls.miniPlayerTitle : undefined}
            aria-labelledby={isMinimized ? undefined : titleId}
            initial={sheetInitial}
            animate={sheetAnimate}
            exit={sheetExit}
            transition={
              isDraggingSheet
                ? { duration: 0 }
                : { duration: modalDurationSec, ease: easeOutCurve }
            }
            onClick={(event) => event.stopPropagation()}
            className={
              isMinimized
                ? `pointer-events-none flex w-full flex-col overflow-visible bg-transparent text-ink transition-transform ${
                    prefersReduced ? 'duration-0' : 'duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                  } ${
                    isMiniPlayerTucked
                      ? 'translate-x-[calc(100%-6px)] md:translate-x-[calc(100%+6px)]'
                      : 'translate-x-0'
                  }`
                : isMobileViewport
                  ? 'flex h-[calc(100dvh-max(12px,env(safe-area-inset-top)))] max-h-[calc(100dvh-12px)] w-full flex-col overflow-hidden rounded-t-[24px] border border-b-0 border-hairline bg-surface/95 pb-[env(safe-area-inset-bottom)] text-ink shadow-[var(--card-shadow)] backdrop-blur-2xl'
                  : 'flex h-[min(86dvh,820px)] w-[min(960px,92vw)] flex-col overflow-hidden rounded-[24px] border border-hairline bg-surface/95 text-ink shadow-[var(--card-shadow)] backdrop-blur-2xl'
            }
          >
            {/* Mobile Drag Handle + Safe Swipe Region (hidden when minimized) */}
            {isMobileViewport && !isMinimized && (
              <div
                onPointerDown={handleSheetHeaderPointerDown}
                onPointerMove={handleSheetHeaderPointerMove}
                onPointerUp={handleSheetHeaderPointerEnd}
                onPointerCancel={handleSheetHeaderPointerEnd}
                aria-label={copy.controls.dragHandleLabel}
                className="flex shrink-0 cursor-grab touch-none justify-center bg-paper/75 pb-1 pt-2.5 active:cursor-grabbing"
              >
                <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-ink/20" />
              </div>
            )}

            <AnimatePresence mode="wait" initial={false}>
              {step === 'choose' ? (
                <motion.div
                  key="step-choose"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: stepDurationSec, ease: easeOutCurve }}
                  className="flex min-h-0 flex-1 flex-col"
                >
                  {/* Step 1 Header (swipeable on mobile) */}
                  <div
                    onPointerDown={handleSheetHeaderPointerDown}
                    onPointerMove={handleSheetHeaderPointerMove}
                    onPointerUp={handleSheetHeaderPointerEnd}
                    onPointerCancel={handleSheetHeaderPointerEnd}
                    className="flex shrink-0 items-start justify-between gap-3 border-b border-hairline bg-paper/75 px-5 py-4 min-[600px]:px-8 min-[600px]:py-6"
                  >
                    <div className="min-w-0">
                      <h2
                        id={titleId}
                        className="font-serif-zen text-[1.75rem] font-medium leading-tight text-ink min-[600px]:text-[2.125rem]"
                      >
                        {copy.modalTitle}
                      </h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-soft min-[600px]:text-[15px]">
                        {copy.modalSubtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={requestClose}
                      aria-label={copy.controls.close}
                      title={copy.controls.close}
                      className="zen-btn-glass !min-h-[44px] !min-w-[44px] shrink-0 !p-0 text-ink-soft hover:text-ink"
                    >
                      <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>

                  {/* Step 1 Body: Two large choice cards */}
                  <div className="zen-scrollbar flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-5 py-5 min-[600px]:px-8 min-[600px]:py-8">
                    <div className="my-auto grid grid-cols-1 gap-3 min-[600px]:grid-cols-2 min-[600px]:gap-5">
                      {(['read', 'listen'] as const).map((modeKey) => {
                        const modeInfo = copy.modes[modeKey];
                        const isRemembered = rememberedMode === modeKey;
                        const ModeIcon = modeKey === 'read' ? BookOpen : Headphones;

                        return (
                          <button
                            key={modeKey}
                            ref={modeKey === 'read' ? readCardRef : listenCardRef}
                            type="button"
                            onClick={() => handleChooseMode(modeKey)}
                            className={`group relative flex min-h-[124px] cursor-pointer flex-col items-start justify-between rounded-[22px] border p-5 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] active:scale-[0.99] min-[600px]:min-h-[210px] min-[600px]:p-7 ${
                              isRemembered
                                ? 'border-sage/55 bg-[color-mix(in_srgb,var(--mist)_52%,var(--paper))] shadow-[var(--card-shadow-active)] hover:border-sage-deep/65 hover:bg-[color-mix(in_srgb,var(--mist)_70%,var(--paper))]'
                                : 'border-hairline bg-paper/75 hover:border-sage/45 hover:bg-mist/40'
                            }`}
                          >
                            <div className="flex w-full items-start justify-between gap-3">
                              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-sage/25 bg-surface text-sage-deep transition-transform duration-200 group-hover:scale-[1.04]">
                                <ModeIcon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                              </span>
                              {isRemembered && (
                                <span className="text-xs font-medium text-sage-deep">
                                  {copy.lastChoiceHint}
                                </span>
                              )}
                            </div>

                            <div className="mt-5">
                              <span className="block font-serif-zen text-2xl font-medium text-ink min-[600px]:text-[1.75rem]">
                                {modeInfo.label}
                              </span>
                              <span className="mt-1 block text-sm leading-relaxed text-ink-soft">
                                {modeInfo.description}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <p className="mt-6 text-center text-xs text-ink-faint">
                      {copy.modalFootnotePrefix}
                      <span className="font-medium text-ink-soft">
                        {ONE_SUTRA_PAGE_CONFIG.domain}
                      </span>
                    </p>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="step-view"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: stepDurationSec, ease: easeOutCurve }}
                  className={isMinimized ? 'flex w-full flex-col overflow-visible' : 'flex min-h-0 flex-1 flex-col'}
                >
                  {/* Accessible heading preserved in Step 2 */}
                  {!isMinimized && (
                    <h2 id={titleId} className="sr-only">
                      {copy.modalTitle} — {copy.modes[selectedMode].label}
                    </h2>
                  )}

                  {/* Slot 1: Floating top-right controls above mini-player when minimized vs full Step 2 bar when expanded */}
                  {isMinimized ? (
                    <div
                      aria-hidden={isMiniPlayerTucked}
                      className={`pointer-events-none relative z-20 mb-1.5 flex items-center justify-end pr-1 transition-opacity ${
                        prefersReduced ? 'duration-0' : 'duration-200'
                      } ${isMiniPlayerTucked ? 'opacity-0' : 'opacity-100'}`}
                    >
                      <div
                        className={`inline-flex items-center gap-1.5 ${
                          isMiniPlayerTucked ? 'pointer-events-none' : 'pointer-events-auto'
                        }`}
                      >
                        <button
                          type="button"
                          tabIndex={isMiniPlayerTucked ? -1 : undefined}
                          onClick={tuckMiniPlayer}
                          aria-label={copy.controls.tuckAria}
                          title={copy.controls.tuckAria}
                          className="zen-btn-glass !min-h-[34px] !min-w-[34px] shrink-0 !p-0 text-ink shadow-[0_6px_18px_-6px_rgba(43,42,38,0.24)] backdrop-blur-md hover:text-ink"
                        >
                          <ChevronRight className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.85} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          tabIndex={isMiniPlayerTucked ? -1 : undefined}
                          onClick={expandModal}
                          aria-label={copy.controls.expandAria}
                          title={copy.controls.expandAria}
                          className="zen-btn-glass inline-flex !min-h-[34px] items-center gap-1 whitespace-nowrap px-2.5 py-1 text-[11.5px] font-medium text-ink shadow-[0_6px_18px_-6px_rgba(43,42,38,0.24)] backdrop-blur-md hover:text-ink"
                        >
                          <Maximize2 className="h-3 w-3 shrink-0 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
                          <span>{copy.controls.expand}</span>
                        </button>
                        <button
                          type="button"
                          tabIndex={isMiniPlayerTucked ? -1 : undefined}
                          onClick={requestClose}
                          aria-label={copy.controls.close}
                          title={copy.controls.close}
                          className="zen-btn-glass !min-h-[34px] !min-w-[34px] shrink-0 !p-0 text-ink shadow-[0_6px_18px_-6px_rgba(43,42,38,0.24)] backdrop-blur-md hover:text-ink"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onPointerDown={handleSheetHeaderPointerDown}
                      onPointerMove={handleSheetHeaderPointerMove}
                      onPointerUp={handleSheetHeaderPointerEnd}
                      onPointerCancel={handleSheetHeaderPointerEnd}
                      className="relative z-20 grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-hairline bg-paper/90 px-3 py-2.5 backdrop-blur-md min-[600px]:flex min-[600px]:flex-nowrap min-[600px]:justify-between min-[600px]:px-5 min-[600px]:py-3"
                    >
                      <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-1.5 min-[420px]:gap-2">
                        <button
                          ref={viewBackBtnRef}
                          type="button"
                          onClick={handleBackToChoose}
                          aria-label={copy.controls.back}
                          title={copy.controls.back}
                          className="zen-btn-glass !min-h-[44px] !min-w-[44px] shrink-0 !p-0 text-ink-soft hover:text-ink"
                        >
                          <ArrowLeft className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                        </button>

                        {/* Segmented Switch: Đọc | Nghe */}
                        <div
                          role="radiogroup"
                          aria-label={copy.controls.modeSwitchLabel}
                          className="zen-btn-glass inline-flex min-h-[44px] items-center gap-0.5 p-1 min-[420px]:gap-1"
                        >
                          {(['read', 'listen'] as const).map((modeKey) => {
                            const selected = selectedMode === modeKey;
                            const ModeIcon = modeKey === 'read' ? BookOpen : Headphones;
                            return (
                              <button
                                key={modeKey}
                                ref={modeKey === 'read' ? readRadioRef : listenRadioRef}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                tabIndex={selected ? 0 : -1}
                                onClick={() => handleSwitchMode(modeKey)}
                                onKeyDown={(e) => handleRadioKeyDown(e, modeKey)}
                                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--sage-deep)] min-[420px]:gap-1.5 min-[420px]:px-3 ${
                                  selected
                                    ? 'zen-btn-glass-active'
                                    : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
                                }`}
                              >
                                <ModeIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.65} aria-hidden="true" />
                                <span>{copy.modes[modeKey].label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Same row as Đọc | Nghe, right-aligned on mobile & grouped right on desktop */}
                      <button
                        type="button"
                        onClick={requestMinimize}
                        aria-label={copy.controls.minimizeAria}
                        title={copy.controls.minimizeAria}
                        className="zen-btn-glass col-start-2 row-start-1 inline-flex !min-h-[44px] shrink-0 items-center gap-1.5 justify-self-end whitespace-nowrap px-3 py-1.5 text-xs font-medium text-ink-soft hover:text-ink min-[600px]:ml-auto min-[600px]:px-3.5"
                      >
                        <Minimize2 className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                        <span>{copy.controls.minimize}</span>
                      </button>

                      <div className="col-span-2 row-start-2 flex items-center justify-between gap-2 min-[600px]:w-auto min-[600px]:shrink-0 min-[600px]:justify-end">
                        <button
                          type="button"
                          onClick={() => openExternalSafely(currentUrl)}
                          className="zen-btn-glass inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-[11.5px] font-medium text-ink-soft hover:text-ink min-[420px]:px-3.5 min-[420px]:text-xs"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.65} aria-hidden="true" />
                          <span>{copy.controls.openNewTab}</span>
                        </button>

                        <button
                          type="button"
                          onClick={requestClose}
                          aria-label={copy.controls.close}
                          title={copy.controls.close}
                          className="zen-btn-glass !min-h-[44px] !min-w-[44px] shrink-0 !p-0 text-ink-soft hover:text-ink"
                        >
                          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Slot 2: Embedded View / Loading / Fallback Container (NEVER unmounted when toggling isMinimized) */}
                  <div
                    style={
                      isMinimized
                        ? {
                            height: `${ONE_SUTRA_PAGE_CONFIG.miniPlayerHeightPx}px`,
                            WebkitOverflowScrolling: 'touch',
                          }
                        : { WebkitOverflowScrolling: 'touch' }
                    }
                    className={
                      isMinimized
                        ? 'pointer-events-auto relative w-full shrink-0 overflow-hidden rounded-full overscroll-contain bg-transparent shadow-[0_14px_34px_-10px_rgba(43,42,38,0.26)] ring-1 ring-black/6 dark:shadow-[0_16px_38px_-10px_rgba(0,0,0,0.65)] dark:ring-white/10'
                        : 'relative min-h-0 flex-1 overflow-hidden overscroll-contain bg-paper'
                    }
                  >
                    {isMinimized && isMiniPlayerTucked && (
                      <button
                        type="button"
                        onClick={untuckMiniPlayer}
                        aria-label={copy.controls.peekExpandAria}
                        title={copy.controls.peekExpandAria}
                        className="pointer-events-auto absolute inset-y-0 left-0 z-30 flex w-10 cursor-pointer items-center justify-start rounded-l-full bg-gradient-to-r from-surface/95 via-surface/80 to-transparent pl-0.5 text-sage-deep transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)]"
                      >
                        <ChevronLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                      </button>
                    )}

                    {shouldMountIframe && (
                      <iframe
                        key={`${selectedMode}-${retryNonce}`}
                        src={currentUrl}
                        title={copy.modes[selectedMode].iframeTitle}
                        referrerPolicy="strict-origin-when-cross-origin"
                        loading="lazy"
                        allow="autoplay; fullscreen; clipboard-write"
                        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
                        onLoad={() => setIframeLoaded(true)}
                        onError={() => setIframeError(true)}
                        style={
                          isMinimized
                            ? {
                                height: 'min(74dvh, 680px)',
                                left: `-${ONE_SUTRA_PAGE_CONFIG.miniPlayerSideInsetPx}px`,
                                bottom: `-${ONE_SUTRA_PAGE_CONFIG.miniPlayerBottomOffsetPx}px`,
                                width: `calc(100% + ${ONE_SUTRA_PAGE_CONFIG.miniPlayerSideInsetPx * 2}px)`,
                              }
                            : undefined
                        }
                        className={
                          isMinimized
                            ? `absolute block border-0 bg-transparent ${
                                isMiniPlayerTucked ? 'pointer-events-none' : ''
                              }`
                            : 'block h-full w-full border-0 bg-paper'
                        }
                      />
                    )}

                    {/* Loading Skeleton / Spinner */}
                    {showLoadingOverlay && (
                      <div
                        role="status"
                        aria-live="polite"
                        className={
                          isMinimized
                            ? 'pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2.5 bg-surface/95 px-5 text-center backdrop-blur-xl'
                            : 'pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-paper/95 px-6 text-center'
                        }
                      >
                        <Loader2
                          className={
                            isMinimized
                              ? 'h-4 w-4 animate-spin text-sage-deep'
                              : 'h-6 w-6 animate-spin text-sage-deep'
                          }
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <p className={isMinimized ? 'text-xs text-ink-soft' : 'text-sm text-ink-soft'}>
                          {copy.iframe.loading}
                        </p>
                      </div>
                    )}

                    {/* Fallback Card if iframe is blocked or timed out */}
                    {showFallbackCard &&
                      (isMinimized ? (
                        <div className="absolute inset-0 z-10 flex items-center justify-between gap-2 bg-surface/95 px-4 backdrop-blur-xl">
                          <span className="min-w-0 truncate text-xs text-ink-soft">
                            {copy.iframe.fallbackMessage}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openExternalSafely(currentUrl)}
                              className="zen-btn-primary !min-h-[34px] whitespace-nowrap px-3 text-xs"
                            >
                              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.65} aria-hidden="true" />
                              <span>{copy.iframe.openExternal}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setRetryNonce((prev) => prev + 1)}
                              aria-label={copy.iframe.retry}
                              title={copy.iframe.retry}
                              className="zen-btn-secondary !min-h-[34px] !min-w-[34px] !p-0 text-xs"
                            >
                              <RotateCw className="h-3.5 w-3.5" strokeWidth={1.65} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-paper p-5 sm:p-8">
                          <div className="zen-card zen-notification-surface w-full max-w-md space-y-5 p-6 text-center sm:p-8">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-sage/30 bg-surface/85 text-sage-deep">
                              {selectedMode === 'read' ? (
                                <BookOpen className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                              ) : (
                                <Headphones className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                              )}
                            </div>

                            <p className="text-sm leading-relaxed text-ink sm:text-[15px]">
                              {copy.iframe.fallbackMessage}
                            </p>

                            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                              <button
                                type="button"
                                onClick={() => openExternalSafely(currentUrl)}
                                className="zen-btn-primary min-h-[48px] px-5 text-sm"
                              >
                                <ExternalLink className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
                                <span>{copy.iframe.openExternal}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setRetryNonce((prev) => prev + 1)}
                                className="zen-btn-secondary min-h-[48px] px-5 text-sm"
                              >
                                <RotateCw className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
                                <span>{copy.iframe.retry}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalNode, document.body);
};
