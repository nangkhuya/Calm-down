import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Globe, Plus, Trash2 } from 'lucide-react';
import {
  describeSourceCapability,
  type OneSutraSource,
} from '../../config/oneSutraPageConfig.ts';
import { VI_COPY } from '../../i18n/vi-VN.ts';

export interface SourceMenuDropdownProps {
  sources: readonly OneSutraSource[];
  activeSource: OneSutraSource;
  onSelectSource: (source: OneSutraSource) => void;
  onRemoveSource?: (sourceId: string) => void;
  onOpenAddSource?: () => void;
  compact?: boolean;
  align?: 'center' | 'left';
}

export const SourceMenuDropdown: React.FC<SourceMenuDropdownProps> = ({
  sources,
  activeSource,
  onSelectSource,
  onRemoveSource,
  onOpenAddSource,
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
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`${copy.sourceMenuLabel}: ${activeSource.label}`}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-[36px] max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-transparent px-1.5 py-0.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] ${
          open ? 'text-sage-deep' : 'text-ink hover:text-sage-deep'
        } ${compact ? 'text-xs' : 'text-xs sm:text-[13px]'}`}
      >
        <Globe
          strokeWidth={1.7}
          className={`h-4 w-4 shrink-0 ${open ? 'text-sage-deep' : 'text-ink-soft'}`}
          aria-hidden="true"
        />
        <span className="truncate underline decoration-hairline underline-offset-4">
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
            className={`absolute top-full z-40 mt-1.5 min-w-[248px] max-w-[min(336px,88vw)] rounded-2xl border border-hairline bg-surface/95 p-1.5 shadow-[0_16px_38px_-12px_rgba(43,42,38,0.24)] backdrop-blur-xl dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.68)] ${
              align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
            }`}
          >
            <p className="px-2.5 pb-1 pt-1 text-[11px] font-medium text-ink-faint">
              {copy.sourceMenuTitle}
            </p>
            <div className="max-h-[240px] space-y-0.5 overflow-y-auto">
              {sources.map((source) => {
                const selected = source.id === activeSource.id;
                const subtitle = source.description || describeSourceCapability(source);

                return (
                  <div
                    key={source.id}
                    className={`flex items-center gap-1 rounded-xl pr-1 transition-colors ${
                      selected
                        ? 'bg-mist shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--sage)_28%,transparent)]'
                        : 'hover:bg-mist/55'
                    }`}
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onSelectSource(source);
                        setOpen(false);
                      }}
                      className="flex min-h-[42px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-medium text-ink">
                          {source.label}
                        </span>
                        {subtitle && (
                          <span className="mt-0.5 block truncate text-[11px] text-ink-faint">
                            {subtitle}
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

                    {source.isCustom && onRemoveSource && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveSource(source.id);
                        }}
                        aria-label={`Xóa nguồn ${source.label}`}
                        title={`Xóa nguồn ${source.label}`}
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface/80 hover:text-seal-text"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {onOpenAddSource && (
              <div className="mt-1 border-t border-hairline/75 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenAddSource();
                  }}
                  className="flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-left text-xs font-medium text-sage-deep transition-colors hover:bg-mist/60"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                  <span>Thêm hoặc quản lý nguồn</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
