import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ExternalLink,
  Headphones,
  Loader2,
  RotateCw,
} from 'lucide-react';
import {
  getOneSutraSourceById,
  getOneSutraSourceUrl,
  ONE_SUTRA_PAGE_CONFIG,
  ONE_SUTRA_SOURCES,
  type OneSutraMode,
  type OneSutraSource,
} from '../../config/oneSutraPageConfig.ts';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';

type InlineStep = 'choose' | 'view';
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

function readStoredSourceId(): string {
  if (typeof window === 'undefined') return ONE_SUTRA_SOURCES[0].id;
  try {
    const raw = window.localStorage.getItem(ONE_SUTRA_PAGE_CONFIG.lastSourceStorageKey);
    return getOneSutraSourceById(raw).id;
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

interface SourceMenuDropdownProps {
  activeSource: OneSutraSource;
  onSelectSource: (source: OneSutraSource) => void;
  compact?: boolean;
  align?: 'center' | 'left';
}

const SourceMenuDropdown: React.FC<SourceMenuDropdownProps> = ({
  activeSource,
  onSelectSource,
  compact = false,
  align = 'center',
}) => {
  const copy = VI_COPY.sanctuary.oneSutraPage;
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <div className="inline-flex flex-wrap items-center justify-center gap-1 text-xs text-ink-soft">
        <span>{copy.modalFootnotePrefix.trimEnd()}</span>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-label={`${copy.sourceMenuLabel}: ${activeSource.label}`}
          onClick={() => setOpen((prev) => !prev)}
          className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-transparent px-1.5 py-0.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] ${
            open
              ? 'text-sage-deep'
              : 'text-ink hover:text-sage-deep'
          } ${compact ? 'text-xs' : 'text-xs sm:text-[13px]'}`}
        >
          <span className="underline decoration-hairline underline-offset-4">
            {activeSource.label}
          </span>
          <ChevronDown
            strokeWidth={1.75}
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
              open ? 'rotate-180 text-sage-deep' : 'text-ink-soft'
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id={listboxId}
            role="listbox"
            aria-label={copy.sourceMenuLabel}
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute top-full z-40 mt-1.5 min-w-[236px] max-w-[min(320px,88vw)] rounded-2xl border border-hairline bg-surface/95 p-1.5 shadow-[0_16px_38px_-12px_rgba(43,42,38,0.24)] backdrop-blur-xl dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.68)] ${
              align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
            }`}
          >
            <p className="px-2.5 pb-1 pt-1 text-[11px] font-medium text-ink-faint">
              {copy.sourceMenuTitle}
            </p>
            <div className="space-y-0.5">
              {ONE_SUTRA_SOURCES.map((source) => {
                const selected = source.id === activeSource.id;
                return (
                  <button
                    key={source.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelectSource(source);
                      setOpen(false);
                    }}
                    className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-mist font-medium text-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--sage)_28%,transparent)]'
                        : 'text-ink-soft hover:bg-mist/55 hover:text-ink'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block truncate font-medium text-ink">
                        {source.label}
                      </span>
                      {source.description && (
                        <span className="mt-0.5 block truncate text-[11px] text-ink-faint">
                          {source.description}
                        </span>
                      )}
                    </div>
                    {selected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-sage-deep"
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export interface OneSutraInlineViewProps {
  prefersReduced: boolean;
  onModeSelected?: (mode: OneSutraMode) => void;
  onCloseAfterSession?: () => void;
}

export const OneSutraInlineView: React.FC<OneSutraInlineViewProps> = ({
  prefersReduced,
  onModeSelected,
  onCloseAfterSession,
}) => {
  const copy = VI_COPY.sanctuary.oneSutraPage;

  const [step, setStep] = useState<InlineStep>('choose');
  const [selectedSourceId, setSelectedSourceId] = useState<string>(() => readStoredSourceId());
  const [selectedMode, setSelectedMode] = useState<OneSutraMode>('read');
  const [rememberedMode, setRememberedMode] = useState<OneSutraMode | null>(() => readStoredMode());
  const [embedCheckState, setEmbedCheckState] = useState<EmbedCheckState>('idle');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeError, setIframeError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const readRadioRef = useRef<HTMLButtonElement | null>(null);
  const listenRadioRef = useRef<HTMLButtonElement | null>(null);

  const activeSource = getOneSutraSourceById(selectedSourceId);
  const currentUrl =
    getOneSutraSourceUrl(activeSource, selectedMode) ??
    getOneSutraSourceUrl(activeSource, selectedMode === 'read' ? 'listen' : 'read') ??
    ONE_SUTRA_PAGE_CONFIG.urls[selectedMode];

  useMindfulnessBellDeferral(
    'one-sutra-inline-listen',
    step === 'view' && selectedMode === 'listen'
  );

  // Probe /api/embed-check when viewing or switching Đọc <-> Nghe / source
  useEffect(() => {
    if (step !== 'view') return;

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
  }, [step, currentUrl, retryNonce]);

  // 10s iframe load timeout fallback
  useEffect(() => {
    if (step !== 'view' || embedCheckState !== 'ready' || iframeLoaded || iframeError) {
      return;
    }

    const timer = window.setTimeout(() => {
      setIframeError(true);
    }, ONE_SUTRA_PAGE_CONFIG.embedLoadTimeoutMs);

    return () => window.clearTimeout(timer);
  }, [step, embedCheckState, iframeLoaded, iframeError]);

  const handleSelectSource = (source: OneSutraSource) => {
    setSelectedSourceId(source.id);
    writeStoredSourceId(source.id);

    if (!getOneSutraSourceUrl(source, selectedMode)) {
      const fallbackMode: OneSutraMode = selectedMode === 'read' ? 'listen' : 'read';
      if (getOneSutraSourceUrl(source, fallbackMode)) {
        setSelectedMode(fallbackMode);
        setRememberedMode(fallbackMode);
        writeStoredMode(fallbackMode);
      }
    }

    if (step === 'view') {
      setRetryNonce((prev) => prev + 1);
    }
  };

  const handleChooseMode = (mode: OneSutraMode) => {
    if (!getOneSutraSourceUrl(activeSource, mode)) return;
    setSelectedMode(mode);
    setRememberedMode(mode);
    writeStoredMode(mode);
    setRetryNonce((prev) => prev + 1);
    setStep('view');
    onModeSelected?.(mode);
  };

  const handleSwitchMode = (nextMode: OneSutraMode) => {
    if (nextMode === selectedMode) return;
    if (!getOneSutraSourceUrl(activeSource, nextMode)) return;
    setSelectedMode(nextMode);
    setRememberedMode(nextMode);
    writeStoredMode(nextMode);
    setRetryNonce((prev) => prev + 1);
    onModeSelected?.(nextMode);
  };

  const handleBackToChoose = () => {
    setStep('choose');
    setEmbedCheckState('idle');
    setIframeLoaded(false);
    setIframeError(false);
    onCloseAfterSession?.();
  };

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

  const stepDurationSec = prefersReduced ? 0 : ONE_SUTRA_PAGE_CONFIG.stepTransitionMs / 1000;
  const easeOutCurve: [number, number, number, number] = [0.22, 1, 0.36, 1];

  const showLoadingOverlay =
    step === 'view' &&
    (embedCheckState === 'checking' ||
      (embedCheckState === 'ready' && !iframeLoaded && !iframeError));

  const showFallbackCard =
    step === 'view' && (embedCheckState === 'blocked' || iframeError);

  const shouldMountIframe =
    step === 'view' && embedCheckState === 'ready' && !iframeError;

  return (
    <section aria-label={copy.modalTitle} className="space-y-4 sm:space-y-5">
      <AnimatePresence mode="wait" initial={false}>
        {step === 'choose' ? (
          <motion.div
            key="inline-sutra-choose"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: stepDurationSec, ease: easeOutCurve }}
            className="mx-auto max-w-3xl space-y-5 pt-1 sm:space-y-6 sm:pt-2"
          >
            <p className="text-center text-sm leading-relaxed text-ink-soft sm:text-[15px]">
              {copy.modalSubtitle}
            </p>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5">
              {(['read', 'listen'] as const).map((modeKey) => {
                const modeInfo = copy.modes[modeKey];
                const isSupported = Boolean(getOneSutraSourceUrl(activeSource, modeKey));
                const isRemembered = isSupported && rememberedMode === modeKey;
                const ModeIcon = modeKey === 'read' ? BookOpen : Headphones;

                return (
                  <button
                    key={modeKey}
                    type="button"
                    disabled={!isSupported}
                    onClick={() => handleChooseMode(modeKey)}
                    className={`group relative flex min-h-[146px] cursor-pointer flex-col items-start justify-between rounded-[22px] border p-5 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-[196px] sm:p-7 ${
                      isRemembered
                        ? 'border-sage/55 bg-[linear-gradient(155deg,rgba(255,253,248,0.82)_0%,rgba(220,232,223,0.62)_100%)] shadow-[var(--card-shadow-active)] backdrop-blur-xl hover:border-sage-deep/65 fresh:border-[#7EAAB8]/55 fresh:bg-[linear-gradient(155deg,rgba(255,255,255,0.92)_0%,rgba(218,234,244,0.74)_100%)] dark:bg-[linear-gradient(155deg,rgba(56,58,52,0.82)_0%,rgba(36,42,38,0.82)_100%)]'
                        : 'border-hairline bg-[linear-gradient(155deg,rgba(255,253,248,0.74)_0%,rgba(232,222,207,0.46)_100%)] shadow-[var(--card-shadow)] backdrop-blur-xl hover:border-sage/45 hover:bg-mist/45 fresh:border-white/85 fresh:bg-[linear-gradient(155deg,rgba(255,255,255,0.88)_0%,rgba(233,242,249,0.68)_100%)] dark:border-white/15 dark:bg-[linear-gradient(155deg,rgba(56,53,46,0.74)_0%,rgba(34,32,27,0.76)_100%)]'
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
                      <span className="block font-serif-zen text-2xl font-medium text-ink sm:text-[1.75rem]">
                        {modeInfo.label}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-ink-soft">
                        {isSupported ? modeInfo.description : copy.sourceUnavailableHint}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-center pt-1">
              <SourceMenuDropdown
                activeSource={activeSource}
                onSelectSource={handleSelectSource}
                align="center"
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="inline-sutra-view"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: stepDurationSec, ease: easeOutCurve }}
            className="zen-card flex h-[min(74dvh,720px)] min-h-[460px] flex-col overflow-hidden"
          >
            {/* Inline Reader / Audio Toolbar */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-paper/90 px-3 py-2.5 backdrop-blur-md sm:px-5 sm:py-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleBackToChoose}
                  aria-label={copy.controls.back}
                  title={copy.controls.back}
                  className="zen-btn-glass !min-h-[40px] !min-w-[40px] shrink-0 !p-0 text-ink-soft hover:text-ink"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </button>

                {/* Segmented Switch: Đọc | Nghe */}
                <div
                  role="radiogroup"
                  aria-label={copy.controls.modeSwitchLabel}
                  className="zen-btn-glass inline-flex min-h-[40px] items-center gap-0.5 p-1 sm:gap-1"
                >
                  {(['read', 'listen'] as const).map((modeKey) => {
                    const selected = selectedMode === modeKey;
                    const supported = Boolean(getOneSutraSourceUrl(activeSource, modeKey));
                    const ModeIcon = modeKey === 'read' ? BookOpen : Headphones;
                    return (
                      <button
                        key={modeKey}
                        ref={modeKey === 'read' ? readRadioRef : listenRadioRef}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={!supported}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => handleSwitchMode(modeKey)}
                        onKeyDown={(e) => handleRadioKeyDown(e, modeKey)}
                        className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--sage-deep)] disabled:cursor-not-allowed disabled:opacity-45 sm:gap-1.5 sm:px-3 ${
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

                <div className="hidden sm:block">
                  <SourceMenuDropdown
                    activeSource={activeSource}
                    onSelectSource={handleSelectSource}
                    compact
                    align="left"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="sm:hidden">
                  <SourceMenuDropdown
                    activeSource={activeSource}
                    onSelectSource={handleSelectSource}
                    compact
                    align="left"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => openExternalSafely(currentUrl)}
                  className="zen-btn-glass inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-medium text-ink-soft hover:text-ink sm:px-3.5"
                >
                  <ExternalLink
                    className="h-3.5 w-3.5 shrink-0 text-sage-deep"
                    strokeWidth={1.65}
                    aria-hidden="true"
                  />
                  <span>{copy.controls.openNewTab}</span>
                </button>
              </div>
            </div>

            {/* Inline Embedded View / Loading / Fallback Container */}
            <div
              style={{ WebkitOverflowScrolling: 'touch' }}
              className="relative min-h-0 flex-1 overflow-hidden overscroll-contain bg-paper"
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
                  onLoad={() => setIframeLoaded(true)}
                  onError={() => setIframeError(true)}
                  className="block h-full w-full border-0 bg-paper"
                />
              )}

              {showLoadingOverlay && (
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
                  <p className="text-sm text-ink-soft">{copy.iframe.loading}</p>
                </div>
              )}

              {showFallbackCard && (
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
                        onClick={() => setRetryNonce((prev) => prev + 1)}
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
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
