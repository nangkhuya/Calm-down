import React, { useCallback, useEffect } from 'react';
import { motion } from 'motion/react';
import { BookOpen, Headphones, Plus } from 'lucide-react';
import {
  getOneSutraSourceUrl,
  ONE_SUTRA_PAGE_CONFIG,
} from '../../config/oneSutraPageConfig.ts';
import { useOneSutraPage } from '../../hooks/useOneSutraPage.tsx';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { SourceMenuDropdown } from './OneSutraSourceMenu.tsx';
import { MindfulBookshelfSection } from './bookshelf/MindfulBookshelfSection.tsx';

export interface OneSutraInlineViewProps {
  prefersReduced: boolean;
}

export const OneSutraInlineView: React.FC<OneSutraInlineViewProps> = ({
  prefersReduced,
}) => {
  const copy = VI_COPY.sanctuary.oneSutraPage;
  const {
    isActive,
    isMinimized,
    allSources,
    activeSource,
    selectedMode,
    rememberedMode,
    registerInlineSlot,
    startSession,
    selectSource,
    removeCustomSource,
    openSourceManager,
  } = useOneSutraPage();

  const showInlineSlot = isActive && !isMinimized;

  const slotRefCallback = useCallback(
    (el: HTMLDivElement | null) => {
      registerInlineSlot(el);
    },
    [registerInlineSlot]
  );

  useEffect(() => {
    return () => {
      registerInlineSlot(null);
    };
  }, [registerInlineSlot]);

  const stepDurationSec = prefersReduced ? 0 : ONE_SUTRA_PAGE_CONFIG.stepTransitionMs / 1000;
  const easeOutCurve: [number, number, number, number] = [0.22, 1, 0.36, 1];

  return (
    <section
      aria-label={copy.modalTitle}
      className="!mt-1.5 space-y-3 sm:!mt-2 sm:space-y-4"
    >
      {showInlineSlot ? (
        <div
          ref={slotRefCallback}
          className="h-[min(74dvh,720px)] min-h-[460px] w-full rounded-[22px]"
          aria-hidden="true"
        />
      ) : (
        <motion.div
          key="inline-sutra-choose"
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: stepDurationSec, ease: easeOutCurve }}
          className="mx-auto max-w-3xl space-y-3.5 sm:space-y-4"
        >
          <p className="text-center text-sm leading-relaxed text-ink-soft sm:text-[15px]">
            {copy.modalSubtitle}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {(['read', 'listen'] as const).map((modeKey) => {
              const modeInfo = copy.modes[modeKey];
              const isSupported = Boolean(getOneSutraSourceUrl(activeSource, modeKey));
              const isMinimizedActive = isActive && isMinimized && selectedMode === modeKey;
              const isRemembered =
                !isMinimizedActive && isSupported && rememberedMode === modeKey;
              const ModeIcon = modeKey === 'read' ? BookOpen : Headphones;

              return (
                <button
                  key={modeKey}
                  type="button"
                  disabled={!isSupported}
                  onClick={() => startSession(modeKey)}
                  className={`group relative flex min-h-[76px] cursor-pointer flex-col justify-center rounded-[18px] border px-4 py-3 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-[96px] sm:rounded-[20px] sm:px-5 sm:py-3.5 ${
                    isMinimizedActive || isRemembered
                      ? 'border-sage/55 bg-[linear-gradient(155deg,rgba(255,253,248,0.82)_0%,rgba(220,232,223,0.62)_100%)] shadow-[var(--card-shadow-active)] backdrop-blur-xl hover:border-sage-deep/65 fresh:border-[#7EAAB8]/55 fresh:bg-[linear-gradient(155deg,rgba(255,255,255,0.92)_0%,rgba(218,234,244,0.74)_100%)] dark:bg-[linear-gradient(155deg,rgba(56,58,52,0.82)_0%,rgba(36,42,38,0.82)_100%)]'
                      : 'border-hairline bg-[linear-gradient(155deg,rgba(255,253,248,0.74)_0%,rgba(232,222,207,0.46)_100%)] shadow-[var(--card-shadow)] backdrop-blur-xl hover:border-sage/45 hover:bg-mist/45 fresh:border-white/85 fresh:bg-[linear-gradient(155deg,rgba(255,255,255,0.88)_0%,rgba(233,242,249,0.68)_100%)] dark:border-white/15 dark:bg-[linear-gradient(155deg,rgba(56,53,46,0.74)_0%,rgba(34,32,27,0.76)_100%)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sage/25 bg-surface text-sage-deep transition-transform duration-200 group-hover:scale-[1.04] sm:h-10 sm:w-10">
                        <ModeIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={1.65} aria-hidden="true" />
                      </span>
                      <span className="truncate font-serif-zen text-xl font-medium leading-none text-ink sm:text-[1.375rem]">
                        {modeInfo.label}
                      </span>
                    </div>

                    {isMinimizedActive ? (
                      <span className="shrink-0 text-[11px] font-medium text-sage-deep sm:text-xs">
                        {copy.controls.minimize} · {copy.controls.expand}
                      </span>
                    ) : (
                      isRemembered && (
                        <span className="shrink-0 text-[11px] font-medium text-sage-deep sm:text-xs">
                          {copy.lastChoiceHint}
                        </span>
                      )
                    )}
                  </div>

                  <span className="mt-2 block text-xs leading-snug text-ink-soft sm:text-[13px]">
                    {isSupported ? modeInfo.description : copy.sourceUnavailableHint}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-1.5 pt-0.5">
            <SourceMenuDropdown
              sources={allSources}
              activeSource={activeSource}
              onSelectSource={selectSource}
              onRemoveSource={removeCustomSource}
              onOpenAddSource={openSourceManager}
              align="center"
            />
            <button
              type="button"
              onClick={openSourceManager}
              aria-label="Thêm nguồn đọc hoặc nghe"
              title="Thêm nguồn đọc hoặc nghe"
              className="zen-btn-glass inline-flex !min-h-[32px] !min-w-[32px] shrink-0 items-center justify-center !p-0 text-ink-soft hover:text-sage-deep"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>

          <MindfulBookshelfSection prefersReduced={prefersReduced} />
        </motion.div>
      )}
    </section>
  );
};
