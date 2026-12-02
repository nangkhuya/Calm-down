import React, { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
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
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import {
  getOneSutraSourceUrl,
  ONE_SUTRA_PAGE_CONFIG,
  type OneSutraMode,
} from '../../config/oneSutraPageConfig.ts';
import { useOneSutraPage } from '../../hooks/useOneSutraPage.tsx';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { OneSutraAddSourceModal } from './OneSutraAddSourceModal.tsx';
import { SourceMenuDropdown } from './OneSutraSourceMenu.tsx';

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
  const location = useLocation();
  const {
    isActive,
    isMinimized,
    isMiniPlayerTucked,
    allSources,
    activeSource,
    selectedMode,
    currentUrl,
    embedCheckState,
    iframeLoaded,
    iframeError,
    retryNonce,
    inlineSlotEl,
    switchMode,
    selectSource,
    removeCustomSource,
    openSourceManager,
    minimizeSession,
    tuckMiniPlayer,
    untuckMiniPlayer,
    expandSession,
    closeSession,
    retryEmbed,
    markIframeLoaded,
    markIframeError,
  } = useOneSutraPage();

  const hostRef = useRef<HTMLDivElement | null>(null);
  const readRadioRef = useRef<HTMLButtonElement | null>(null);
  const listenRadioRef = useRef<HTMLButtonElement | null>(null);
  const [slotRect, setSlotRect] = useState<SlotRect | null>(null);

  const normalizedPathname =
    location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : location.pathname;
  const isHomePage = normalizedPathname === '/';

  const showInlineMode = isActive && !isMinimized && inlineSlotEl !== null;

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
  }, [showInlineMode, inlineSlotEl]);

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
  const shouldMountIframe = embedCheckState === 'ready' && !iframeError;

  const miniPositionClass = isHomePage
    ? 'bottom-[calc(8.35rem+max(0.5rem,env(safe-area-inset-bottom)))] left-3 right-3 z-[45] md:bottom-20 md:left-auto md:right-6 md:w-[min(420px,calc(100vw-3rem))]'
    : 'bottom-[calc(4.75rem+max(0.5rem,env(safe-area-inset-bottom)))] left-3 right-3 z-[45] md:bottom-6 md:left-auto md:right-6 md:w-[min(420px,calc(100vw-3rem))]';

  const peekBottomClass = isHomePage
    ? 'bottom-[calc(8.75rem+max(0.5rem,env(safe-area-inset-bottom)))] right-0 z-[45] md:bottom-22'
    : 'bottom-[calc(5.15rem+max(0.5rem,env(safe-area-inset-bottom)))] right-0 z-[45] md:bottom-8';

  const hostStyle: React.CSSProperties | undefined = showInlineMode
    ? {
        top: slotRect?.top ?? 0,
        left: slotRect?.left ?? 0,
        width: slotRect?.width ?? 0,
        height: slotRect?.height ?? 0,
        visibility: slotRect ? 'visible' : 'hidden',
      }
    : undefined;

  return (
    <>
      <OneSutraAddSourceModal />

      <div
        ref={hostRef}
        style={hostStyle}
        role={isRenderableMinimized ? 'region' : undefined}
        aria-label={isRenderableMinimized ? copy.controls.miniPlayerTitle : undefined}
        aria-hidden={isRenderableMinimized && isMiniPlayerTucked ? true : undefined}
        className={
          showInlineMode
            ? 'zen-card fixed z-[25] flex flex-col overflow-hidden'
            : `fixed transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${miniPositionClass} ${
                isMiniPlayerTucked
                  ? 'pointer-events-none translate-x-[calc(100%+2rem)] opacity-0'
                  : 'translate-x-0 opacity-100'
              }`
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

        {/* Minimized Floating Controls Bar above Pill */}
        {isRenderableMinimized && (
          <div
            key="sutra-mini-controls"
            className="mb-2 flex items-center justify-end gap-1.5"
          >
            <button
              type="button"
              onClick={tuckMiniPlayer}
              aria-label={copy.controls.tuckAria}
              title={copy.controls.tuckAria}
              className="zen-btn-glass inline-flex !min-h-[36px] !min-w-[36px] items-center justify-center !p-0 text-ink-soft shadow-sm hover:text-ink"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={expandSession}
              aria-label={copy.controls.expandAria}
              title={copy.controls.expandAria}
              className="zen-btn-glass inline-flex !min-h-[36px] items-center gap-1.5 px-3 py-1 text-xs font-medium text-ink shadow-sm hover:text-sage-deep"
            >
              <Maximize2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>{copy.controls.expand}</span>
            </button>

            <button
              type="button"
              onClick={closeSession}
              aria-label={copy.controls.close}
              title={copy.controls.close}
              className="zen-btn-glass inline-flex !min-h-[36px] !min-w-[36px] items-center justify-center !p-0 text-ink-soft shadow-sm hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Persistent Iframe Viewport Shell — NEVER unmounted between Inline <-> Thu */}
        <div
          key="sutra-persistent-viewport-shell"
          style={
            isRenderableMinimized
              ? { height: `${ONE_SUTRA_PAGE_CONFIG.miniPlayerHeightPx}px` }
              : { WebkitOverflowScrolling: 'touch' }
          }
          className={
            isRenderableMinimized
              ? 'relative w-full overflow-hidden rounded-full border border-hairline bg-paper/95 shadow-[0_14px_34px_-10px_rgba(43,42,38,0.28)] ring-1 ring-black/5 backdrop-blur-xl dark:border-white/15 dark:shadow-[0_16px_38px_-10px_rgba(0,0,0,0.68)]'
              : 'relative min-h-0 flex-1 overflow-hidden overscroll-contain bg-paper'
          }
        >
          {shouldMountIframe && (
            <iframe
              key={`${activeSource.id}-${selectedMode}-${retryNonce}`}
              src={currentUrl}
              title={`${copy.modes[selectedMode].iframeTitle} — ${activeSource.label}`}
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
              allow="autoplay; fullscreen; clipboard-write"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
              onLoad={markIframeLoaded}
              onError={markIframeError}
              style={
                isRenderableMinimized
                  ? {
                      position: 'absolute',
                      height: 'min(74dvh, 680px)',
                      left: `-${ONE_SUTRA_PAGE_CONFIG.miniPlayerSideInsetPx}px`,
                      bottom: `-${ONE_SUTRA_PAGE_CONFIG.miniPlayerBottomOffsetPx}px`,
                      width: `calc(100% + ${ONE_SUTRA_PAGE_CONFIG.miniPlayerSideInsetPx * 2}px)`,
                    }
                  : undefined
              }
              className="block h-full w-full border-0 bg-paper"
            />
          )}

          {showLoadingOverlay && (
            <div
              role="status"
              aria-live="polite"
              className={
                isRenderableMinimized
                  ? 'pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2.5 bg-paper/95 px-5 text-xs text-ink-soft'
                  : 'pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-paper/95 px-6 text-center'
              }
            >
              <Loader2
                className={`${isRenderableMinimized ? 'h-4 w-4' : 'h-6 w-6'} animate-spin text-sage-deep`}
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <p className={isRenderableMinimized ? 'truncate text-xs text-ink-soft' : 'text-sm text-ink-soft'}>
                {copy.iframe.loading}
              </p>
            </div>
          )}

          {showFallbackCard &&
            (isRenderableMinimized ? (
              <div className="absolute inset-0 z-10 flex items-center justify-between gap-3 bg-paper/96 px-5">
                <span className="truncate text-xs font-medium text-ink">
                  {copy.modes[selectedMode].label} · {activeSource.label}
                </span>
                <button
                  type="button"
                  onClick={() => openExternalSafely(currentUrl)}
                  className="zen-btn-primary !min-h-[34px] shrink-0 px-3 py-1 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.65} aria-hidden="true" />
                  <span>{copy.iframe.openExternal}</span>
                </button>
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
            ))}
        </div>
      </div>

      {/* Peek Handle when Mini-Player is tucked to right edge */}
      {isRenderableMinimized && isMiniPlayerTucked && (
        <button
          type="button"
          onClick={untuckMiniPlayer}
          aria-label={copy.controls.peekExpandAria}
          title={copy.controls.peekExpandAria}
          className={`fixed inline-flex h-11 w-10 cursor-pointer items-center justify-center rounded-l-full border border-r-0 border-hairline bg-surface/92 text-ink shadow-[0_10px_26px_-8px_rgba(43,42,38,0.28)] backdrop-blur-xl transition-transform hover:-translate-x-0.5 hover:text-sage-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] dark:border-white/15 dark:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.65)] ${peekBottomClass}`}
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
        </button>
      )}
    </>
  );
};
