import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Headphones,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import {
  getOneSutraSourceUrl,
  type OneSutraMode,
} from '../../config/oneSutraPageConfig.ts';
import { READING_FOCUS_OPTIONS } from '../../components/layout/readingFocusUtils.ts';
import { useFloatingEdgeDock } from '../../hooks/useFloatingEdgeDock.tsx';
import { useOneSutraPage } from '../../hooks/useOneSutraPage.tsx';
import { useDeepReadingSurface, useReadingFocus } from '../../hooks/useReadingFocus.tsx';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { OneSutraAddSourceModal } from './OneSutraAddSourceModal.tsx';
import { SourceMenuDropdown } from './OneSutraSourceMenu.tsx';
import {
  controlIframeMedia,
  isSameOriginProxyErrorDocument,
  shouldKeepIframeMounted,
} from './oneSutraPauseUtils.ts';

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

interface SlotRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const OneSutraSessionHost: React.FC = () => {
  const copy = VI_COPY.sanctuary.oneSutraPage;
  const { sutraBottomPx, isDesktop, registerSutraState } = useFloatingEdgeDock();
  const {
    isActive,
    isMinimized,
    isMiniPlayerTucked,
    isPaused,
    isResumingMedia,
    resumeNotice,
    allSources,
    activeSource,
    selectedMode,
    currentUrl,
    effectiveFrameUrl,
    supportsLiveMediaPause,
    embedCheckState,
    iframeLoaded,
    iframeError,
    retryNonce,
    inlineSlotEl,
    registerFrameMediaController,
    switchMode,
    selectSource,
    removeCustomSource,
    openSourceManager,
    minimizeSession,
    tuckMiniPlayer,
    untuckMiniPlayer,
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
  } = useOneSutraPage();

  const hostRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const readRadioRef = useRef<HTMLButtonElement | null>(null);
  const listenRadioRef = useRef<HTMLButtonElement | null>(null);
  const focusMenuRef = useRef<HTMLDivElement | null>(null);
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const pendingLoadResumeTimerRef = useRef<number | null>(null);
  const [slotRect, setSlotRect] = useState<SlotRect | null>(null);
  const [focusMenuOpen, setFocusMenuOpen] = useState(false);

  const showInlineMode = isActive && !isMinimized && inlineSlotEl !== null;

  const {
    mode: readingFocusMode,
    effectiveMode: effectiveReadingFocus,
    isNavHidden,
    setMode: setReadingFocusMode,
  } = useReadingFocus();
  useDeepReadingSurface('one-sutra-inline', showInlineMode, 'Một trang kinh');

  useEffect(() => {
    if (!showInlineMode) {
      setFocusMenuOpen(false);
    }
  }, [showInlineMode]);

  useEffect(() => {
    if (!focusMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (focusMenuRef.current?.contains(event.target as Node)) return;
      setFocusMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFocusMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [focusMenuOpen]);

  useEffect(() => {
    registerFrameMediaController({
      pause: () => controlIframeMedia(iframeRef.current, 'pause'),
      resume: () => controlIframeMedia(iframeRef.current, 'resume'),
    });
    return () => registerFrameMediaController(null);
  }, [registerFrameMediaController]);

  useEffect(() => {
    return () => {
      if (pendingLoadResumeTimerRef.current !== null) {
        window.clearTimeout(pendingLoadResumeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isActive || typeof window === 'undefined') return;
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (iframeRef.current?.contentWindow && event.source !== iframeRef.current.contentWindow) {
        return;
      }
      const data = event.data as
        | { type?: unknown; state?: unknown; ok?: unknown; reason?: unknown; ready?: unknown }
        | null
        | undefined;
      if (!data) return;
      if (data.type === 'antam:sutra-frame-health') {
        reportIframeHealth({
          ready: Boolean(data.ready),
          reason: typeof data.reason === 'string' ? data.reason : undefined,
        });
        return;
      }
      if (data.type !== 'antam:sutra-media-state') return;
      reportIframeMediaState({
        state: typeof data.state === 'string' ? data.state : undefined,
        ok: typeof data.ok === 'boolean' ? data.ok : undefined,
        reason: typeof data.reason === 'string' ? data.reason : undefined,
      });
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isActive, reportIframeHealth, reportIframeMediaState]);

  useEffect(() => {
    registerSutraState(isActive && !showInlineMode, isMiniPlayerTucked);
    return () => registerSutraState(false, false);
  }, [isActive, showInlineMode, isMiniPlayerTucked, registerSutraState]);

  // Synchronously measure inlineSlotEl and track scroll/resize without remounting or scroll jitter
  useLayoutEffect(() => {
    if (!showInlineMode || !inlineSlotEl) {
      setSlotRect(null);
      return;
    }

    const syncRectDirect = () => {
      const rect = inlineSlotEl.getBoundingClientRect();
      if (hostRef.current) {
        hostRef.current.style.top = `${rect.top}px`;
        hostRef.current.style.left = `${rect.left}px`;
        hostRef.current.style.width = `${rect.width}px`;
        hostRef.current.style.height = `${rect.height}px`;
      }
      return {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      };
    };

    const initial = syncRectDirect();
    setSlotRect(initial);

    let rafId: number | null = null;
    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncRectDirect();
      });
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleSync) : null;
    resizeObserver?.observe(inlineSlotEl);
    resizeObserver?.observe(document.documentElement);

    window.addEventListener('scroll', scheduleSync, { passive: true, capture: true });
    window.addEventListener('resize', scheduleSync, { passive: true });

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', scheduleSync, true);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [showInlineMode, inlineSlotEl, isNavHidden]);

  if (!isActive) {
    return <OneSutraAddSourceModal />;
  }

  const isRenderableMinimized = !showInlineMode;

  const handleRadioKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    current: OneSutraMode
  ) => {
    if (
      event.key === 'ArrowRight' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowUp'
    ) {
      event.preventDefault();
      const next: OneSutraMode = current === 'read' ? 'listen' : 'read';
      if (!getOneSutraSourceUrl(activeSource, next)) return;
      switchMode(next);
      window.requestAnimationFrame(() => {
        if (next === 'read') {
          readRadioRef.current?.focus();
        } else {
          listenRadioRef.current?.focus();
        }
      });
    }
  };

  const showLoadingOverlay =
    embedCheckState === 'checking' ||
    (embedCheckState === 'ready' && !iframeLoaded && !iframeError);

  const showFallbackCard = embedCheckState === 'blocked' || iframeError;
  const shouldMountIframe = shouldKeepIframeMounted({
    embedCheckState,
    iframeError,
    isPaused,
    supportsLiveMediaPause,
    mode: selectedMode,
  });

  const ActiveModeIcon = selectedMode === 'read' ? BookOpen : Headphones;

  const miniBottomCss = isDesktop
    ? `${sutraBottomPx}px`
    : `calc(${sutraBottomPx}px + env(safe-area-inset-bottom, 0px))`;

  const hostStyle: React.CSSProperties = showInlineMode
    ? {
        top: slotRect?.top ?? 0,
        left: slotRect?.left ?? 0,
        width: slotRect?.width ?? 0,
        height: slotRect?.height ?? 0,
        visibility: slotRect ? 'visible' : 'hidden',
      }
    : {
        top: 'auto',
        left: 'auto',
        right: 0,
        bottom: 0,
        width: '390px',
        height: '480px',
        clipPath: 'inset(50%)',
      };

  return (
    <>
      <OneSutraAddSourceModal />

      <div
        ref={hostRef}
        style={hostStyle}
        aria-hidden={isRenderableMinimized ? true : undefined}
        className={
          showInlineMode
            ? 'zen-card fixed z-[25] flex flex-col overflow-hidden'
            : 'pointer-events-none fixed right-0 bottom-0 z-[-1] flex flex-col overflow-hidden opacity-[0.001]'
        }
      >
        {/* Compact 2-Row Inline Reader Toolbar (Icon-only top row + Source & Add bar) */}
        {showInlineMode && (
          <div
            key="sutra-inline-toolbar"
            className="relative z-20 border-b border-hairline bg-paper/90 backdrop-blur-md"
          >
            {/* Row 1: Left [Back + Icon-only Đọc|Nghe], Right [Icon-only Thu + Icon-only OpenNewTab] */}
            <div className="flex items-center justify-between gap-2 border-b border-hairline/65 px-3 py-2 sm:px-4 sm:py-2.5">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={closeSession}
                  aria-label={copy.controls.back}
                  title={copy.controls.back}
                  className="zen-btn-glass !min-h-[38px] !min-w-[38px] shrink-0 !p-0 text-ink-soft hover:text-ink"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </button>

                {/* Icon-only Segmented Switch: Đọc | Nghe */}
                <div
                  role="radiogroup"
                  aria-label={copy.controls.modeSwitchLabel}
                  className="zen-btn-glass inline-flex min-h-[38px] items-center gap-0.5 p-1"
                >
                  {(['read', 'listen'] as const).map((modeKey) => {
                    const selected = selectedMode === modeKey;
                    const supported = Boolean(getOneSutraSourceUrl(activeSource, modeKey));
                    const ModeIcon = modeKey === 'read' ? BookOpen : Headphones;
                    const modeLabel = copy.modes[modeKey].label;
                    return (
                      <button
                        key={modeKey}
                        ref={modeKey === 'read' ? readRadioRef : listenRadioRef}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={modeLabel}
                        title={supported ? modeLabel : `${modeLabel} · ${copy.sourceUnavailableHint}`}
                        disabled={!supported}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => switchMode(modeKey)}
                        onKeyDown={(e) => handleRadioKeyDown(e, modeKey)}
                        className={`inline-flex min-h-[30px] min-w-[36px] cursor-pointer items-center justify-center rounded-full px-2.5 py-1 transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--sage-deep)] disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-[40px] ${
                          selected
                            ? 'zen-btn-glass-active'
                            : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
                        }`}
                      >
                        <ModeIcon className="h-4 w-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <div ref={focusMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setFocusMenuOpen((prev) => !prev)}
                    aria-haspopup="menu"
                    aria-expanded={focusMenuOpen}
                    aria-label="Chế độ đọc sách"
                    title="Chế độ đọc sách"
                    className={`inline-flex !min-h-[38px] !min-w-[38px] shrink-0 items-center justify-center !p-0 transition-colors ${
                      effectiveReadingFocus !== 'off'
                        ? 'zen-btn-glass-active'
                        : 'zen-btn-glass text-ink-soft hover:text-ink'
                    }`}
                  >
                    <BookOpenText className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                  </button>

                  {focusMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Chọn Chế độ đọc sách"
                      className="animate-view-enter zen-notification-surface absolute right-0 top-full z-40 mt-2 w-[236px] rounded-2xl border p-1.5 shadow-[0_18px_42px_-12px_rgba(43,42,38,0.26)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.68)]"
                    >
                      <div className="px-2.5 py-1 text-[11px] font-medium text-ink-faint">
                        Chế độ đọc sách
                      </div>
                      {READING_FOCUS_OPTIONS.map((option) => {
                        const selected = readingFocusMode === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            onClick={() => {
                              setReadingFocusMode(option.value);
                              setFocusMenuOpen(false);
                            }}
                            className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors ${
                              selected
                                ? 'bg-mist/75 font-medium text-sage-deep dark:bg-white/10'
                                : 'text-ink hover:bg-paper/80 dark:hover:bg-white/[0.06]'
                            }`}
                          >
                            <span className="min-w-0 truncate">{option.label}</span>
                            {selected && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={2} aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={minimizeSession}
                  aria-label={copy.controls.minimizeAria}
                  title={copy.controls.minimize}
                  className="zen-btn-glass inline-flex !min-h-[38px] !min-w-[38px] shrink-0 items-center justify-center !p-0 text-ink-soft hover:text-ink"
                >
                  <Minimize2
                    className="h-4 w-4 text-sage-deep"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => openExternalSafely(currentUrl)}
                  aria-label={copy.controls.openNewTab}
                  title={copy.controls.openNewTab}
                  className="zen-btn-glass inline-flex !min-h-[38px] !min-w-[38px] shrink-0 items-center justify-center !p-0 text-ink-soft hover:text-ink"
                >
                  <ExternalLink
                    className="h-4 w-4 text-sage-deep"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {/* Row 2: Left [Globe Icon + Active Source Menu], Right [Add/Manage Source +] */}
            <div className="flex items-center justify-between gap-2 px-3 py-1 sm:px-4 sm:py-1.5">
              <div className="min-w-0">
                <SourceMenuDropdown
                  sources={allSources}
                  activeSource={activeSource}
                  onSelectSource={selectSource}
                  onRemoveSource={removeCustomSource}
                  onOpenAddSource={openSourceManager}
                  compact
                  align="left"
                />
              </div>

              <button
                type="button"
                onClick={openSourceManager}
                aria-label="Thêm nguồn đọc hoặc nghe"
                title="Thêm nguồn đọc hoặc nghe"
                className="zen-btn-glass inline-flex !min-h-[34px] !min-w-[34px] shrink-0 items-center justify-center !p-0 text-ink-soft hover:text-sage-deep"
              >
                <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {showInlineMode && resumeNotice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-2 border-b border-sage/25 bg-mist/60 px-3 py-1.5 text-xs text-ink sm:px-4 dark:bg-white/8"
          >
            <span className="min-w-0 truncate">{resumeNotice}</span>
            <button
              type="button"
              onClick={dismissResumeNotice}
              aria-label={copy.controls.close}
              className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-soft hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Persistent Iframe Viewport Shell — NEVER unmounted between Inline <-> Thu */}
        <div
          key="sutra-persistent-viewport-shell"
          style={{ WebkitOverflowScrolling: 'touch' }}
          className="relative min-h-0 flex-1 overflow-hidden overscroll-contain bg-paper"
        >
          {shouldMountIframe && (
            <iframe
              ref={iframeRef}
              key={`${activeSource.id}-${selectedMode}-${retryNonce}`}
              src={effectiveFrameUrl}
              title={`${copy.modes[selectedMode].iframeTitle} — ${activeSource.label}`}
              tabIndex={isRenderableMinimized ? -1 : 0}
              referrerPolicy="strict-origin-when-cross-origin"
              loading="eager"
              allow="autoplay; fullscreen; clipboard-write"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
              onLoad={() => {
                if (
                  supportsLiveMediaPause &&
                  isSameOriginProxyErrorDocument(iframeRef.current?.contentDocument)
                ) {
                  fallbackToDirectUrl();
                  return;
                }
                markIframeLoaded();
                if (isPausedRef.current) {
                  controlIframeMedia(iframeRef.current, 'pause');
                  return;
                }
                if (consumePendingResumeOnLoad()) {
                  if (pendingLoadResumeTimerRef.current !== null) {
                    window.clearTimeout(pendingLoadResumeTimerRef.current);
                  }
                  pendingLoadResumeTimerRef.current = window.setTimeout(() => {
                    pendingLoadResumeTimerRef.current = null;
                    if (!isPausedRef.current) {
                      controlIframeMedia(iframeRef.current, 'resume');
                    }
                  }, 280);
                }
              }}
              onError={markIframeError}
              className="block h-full w-full border-0 bg-paper"
            />
          )}

          {showLoadingOverlay && showInlineMode && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-paper/95 px-6 text-center"
            >
              <Loader2
                className="h-6 w-6 animate-spin text-sage-deep"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <p className="text-sm text-ink-soft">
                {copy.iframe.loading}
              </p>
            </div>
          )}

          {showFallbackCard && showInlineMode && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-paper p-5 sm:p-8">
              <div className="zen-card zen-notification-surface w-full max-w-md space-y-5 p-6 text-center sm:p-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-sage/30 bg-surface/85 text-sage-deep">
                  <ActiveModeIcon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                </div>

                <p className="text-sm leading-relaxed text-ink sm:text-[15px]">
                  {copy.iframe.fallbackMessage}
                </p>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                  <button
                    type="button"
                    onClick={() => openExternalSafely(currentUrl)}
                    className="zen-btn-primary min-h-[44px] px-5 text-sm"
                  >
                    <ExternalLink className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
                    <span>{copy.iframe.openExternal}</span>
                  </button>

                  <button
                    type="button"
                    onClick={retryEmbed}
                    className="zen-btn-secondary min-h-[44px] px-5 text-sm"
                  >
                    <RotateCw className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
                    <span>{copy.iframe.retry}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Screen-edge dock controls when minimized */}
      {isRenderableMinimized && isMiniPlayerTucked && (
        <button
          type="button"
          onClick={untuckMiniPlayer}
          style={{ bottom: miniBottomCss }}
          aria-label={copy.controls.peekExpandAria}
          title={
            isPaused
              ? `${copy.modalTitle} · ${copy.modes[selectedMode].label} (${copy.controls.pausedHint})`
              : `${copy.modalTitle} · ${copy.modes[selectedMode].label}`
          }
          className="fixed right-0 z-[45] inline-flex h-11 cursor-pointer items-center gap-1 rounded-l-full border border-r-0 border-sage/35 bg-surface/94 pl-2 pr-1.5 text-ink shadow-[0_10px_26px_-8px_rgba(43,42,38,0.28)] backdrop-blur-xl transition-transform duration-200 hover:-translate-x-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] dark:border-white/15 dark:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.65)]"
        >
          <ChevronLeft className="h-3.5 w-3.5 text-ink-soft" strokeWidth={1.8} aria-hidden="true" />
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full border border-sage/30 bg-mist/70 text-sage-deep dark:bg-white/10 ${
              isPaused ? 'opacity-65' : ''
            }`}
          >
            <ActiveModeIcon className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
          </span>
        </button>
      )}

      {isRenderableMinimized && !isMiniPlayerTucked && (
        <div
          role="region"
          aria-label={copy.controls.miniPlayerTitle}
          style={{ bottom: miniBottomCss }}
          className="fixed right-3 z-[45] flex max-w-[calc(100vw-1.5rem)] items-center sm:right-4 md:right-6"
        >
          <div
            className="flex items-center gap-1 rounded-full border border-sage/30 bg-surface/94 p-1 backdrop-blur-md dark:border-white/15"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <button
              type="button"
              onClick={expandSession}
              aria-label={copy.controls.expandAria}
              title={copy.controls.expandAria}
              className="zen-btn-glass inline-flex !min-h-[38px] items-center gap-1.5 px-3 py-1 text-xs font-medium text-ink hover:text-sage-deep sm:!min-h-[40px] sm:px-3.5"
            >
              <Maximize2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span className="whitespace-nowrap">
                {copy.controls.expand} · {copy.modes[selectedMode].label}
              </span>
            </button>

            <button
              type="button"
              onClick={togglePauseSession}
              aria-pressed={isPaused}
              aria-busy={isResumingMedia || undefined}
              aria-label={
                isResumingMedia
                  ? copy.controls.resuming
                  : isPaused
                    ? copy.controls.resume
                    : copy.controls.pause
              }
              title={
                isResumingMedia
                  ? copy.controls.resuming
                  : isPaused
                    ? copy.controls.resume
                    : copy.controls.pause
              }
              className={`inline-flex min-h-[38px] min-w-[40px] cursor-pointer items-center justify-center rounded-full transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--sage-deep)] sm:min-h-[40px] sm:min-w-[40px] ${
                isResumingMedia
                  ? 'bg-sage/12 text-sage-deep dark:bg-white/12'
                  : isPaused
                    ? 'bg-sage/18 text-sage-deep ring-1 ring-sage/30 hover:bg-sage/28 dark:bg-white/15 dark:ring-white/20'
                    : 'text-ink-soft hover:bg-black/5 hover:text-ink dark:hover:bg-white/10'
              }`}
            >
              {isResumingMedia ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.85} aria-hidden="true" />
              ) : isPaused ? (
                <Play className="h-4 w-4 translate-x-[0.5px]" strokeWidth={1.85} aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={closeSession}
              aria-label={copy.controls.close}
              title={copy.controls.close}
              className="inline-flex min-h-[38px] min-w-[36px] cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-black/5 hover:text-ink dark:hover:bg-white/10 sm:min-h-[40px] sm:min-w-[38px]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={tuckMiniPlayer}
              aria-label={copy.controls.tuckAria}
              title={copy.controls.tuckAria}
              className="inline-flex min-h-[38px] min-w-[34px] cursor-pointer items-center justify-center rounded-full text-ink-faint transition-colors hover:text-ink sm:min-h-[40px] sm:min-w-[38px]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
