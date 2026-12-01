import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Feather, X } from 'lucide-react';
import { HorizontalCardCarousel } from '../../components/layout/HorizontalCardCarousel.tsx';
import { ZEN_CALLIGRAPHY_ITEMS } from '../../data/zenCalligraphy.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { resolveAssetSrc } from '../../utils/standaloneAssets.ts';

interface CalligraphyModalProps {
  open: boolean;
  onClose: () => void;
  triggerRef?: React.MutableRefObject<HTMLButtonElement | null>;
}

export const CalligraphyModal: React.FC<CalligraphyModalProps> = ({
  open,
  onClose,
  triggerRef,
}) => {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useMindfulnessBellDeferral('calligraphy-modal', open);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setActiveIndex(0);
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const timer = window.setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }

    if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
      const target = triggerRef?.current ?? previousFocusRef.current;
      target?.focus();
    }
    return undefined;
  }, [open, triggerRef]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-sm sm:p-5"
    >
      <section className="zen-card animate-view-enter flex max-h-[92dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-[24px] border border-hairline shadow-2xl">
        {/* Top Bar */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-hairline/80 px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-sage-deep">
              <Feather className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-serif-zen text-xl font-medium text-ink sm:text-2xl"
              >
                Thư pháp
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="font-mono-tabular text-xs font-medium text-ink-faint">
              {activeIndex + 1} / {ZEN_CALLIGRAPHY_ITEMS.length}
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Đóng thư viện thư pháp"
              className="zen-btn-glass !min-h-[40px] !min-w-[40px] !p-0 text-ink-soft hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Calligraphy Carousel Body */}
        <div className="zen-scrollbar min-h-0 flex-1 overflow-y-auto py-3 sm:py-5">
          <HorizontalCardCarousel
            items={ZEN_CALLIGRAPHY_ITEMS.map((item) => ({
              ...item,
              label: item.title,
            }))}
            ariaLabel="Bộ sưu tập thư pháp tĩnh tâm — vuốt ngang để chuyển"
            dotsAriaLabel="Chọn bức thư pháp"
            prevAriaLabel="Thư pháp trước"
            nextAriaLabel="Thư pháp tiếp theo"
            trackBleedClassName="pl-[9%] sm:pl-[16%] md:pl-[18%] lg:pl-[24%]"
            onActiveIndexChange={setActiveIndex}
            renderItem={(item) => (
              <figure className="zen-card flex h-full flex-col overflow-hidden rounded-[22px] p-3 sm:p-4">
                <div className="flex h-[46dvh] min-h-[250px] max-h-[460px] w-full items-center justify-center overflow-hidden rounded-2xl border border-hairline/70 bg-[#FAF7F0] p-2.5 transition-colors dark:bg-[#24221E] sm:h-[52dvh] sm:max-h-[500px] sm:p-3.5">
                  <img
                    src={resolveAssetSrc(item.imageSrc)}
                    alt={item.imageAlt}
                    loading="lazy"
                    draggable={false}
                    className="h-full w-full select-none object-contain transition-[filter] duration-300 dark:brightness-[0.9] dark:contrast-[1.03]"
                  />
                </div>
                <figcaption className="mt-3 px-1 text-center">
                  <p className="font-serif-zen text-base font-medium leading-snug text-ink sm:text-lg">
                    {item.title}
                  </p>
                  {item.subtitle && (
                    <p className="mt-0.5 text-xs text-ink-soft">{item.subtitle}</p>
                  )}
                </figcaption>
              </figure>
            )}
          />
        </div>
      </section>
    </div>,
    document.body
  );
};
