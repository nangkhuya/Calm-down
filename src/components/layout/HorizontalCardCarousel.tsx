import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences.tsx';

const getDefaultCarouselIndex = (itemCount: number, explicitInitialIndex?: number): number => {
  if (itemCount <= 0) return 0;
  if (typeof explicitInitialIndex === 'number') {
    return Math.max(0, Math.min(itemCount - 1, explicitInitialIndex));
  }
  if (
    itemCount >= 2 &&
    typeof window !== 'undefined' &&
    window.matchMedia('(min-width: 768px)').matches
  ) {
    return 1;
  }
  return 0;
};

export interface HorizontalCarouselItem {
  id: string;
  label: string;
}

interface HorizontalCardCarouselProps<T extends HorizontalCarouselItem> {
  items: readonly T[];
  renderItem: (item: T, index: number, isActive: boolean) => React.ReactNode;
  ariaLabel: string;
  dotsAriaLabel?: string;
  prevAriaLabel?: string;
  nextAriaLabel?: string;
  initialIndex?: number;
  trackBleedClassName?: string;
  onActiveIndexChange?: (index: number) => void;
}

export function HorizontalCardCarousel<T extends HorizontalCarouselItem>({
  items,
  renderItem,
  ariaLabel,
  dotsAriaLabel = 'Chọn thẻ',
  prevAriaLabel = 'Thẻ trước',
  nextAriaLabel = 'Thẻ tiếp theo',
  initialIndex,
  trackBleedClassName = '-mx-4 pl-[9%] sm:-mx-6 sm:pl-[16%] md:mx-0 md:pl-[18%] lg:pl-[24%]',
  onActiveIndexChange,
}: HorizontalCardCarouselProps<T>) {
  const { preferences } = usePreferences();
  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const scrollRafRef = useRef<number | null>(null);
  const mouseDragRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const suppressNextClickRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() =>
    getDefaultCarouselIndex(items.length, initialIndex)
  );
  const safeActiveIndex = Math.max(0, Math.min(items.length - 1, activeIndex));

  useEffect(() => {
    onActiveIndexChange?.(safeActiveIndex);
  }, [safeActiveIndex, onActiveIndexChange]);

  const scrollToIndex = (index: number, instant = false) => {
    const clamped = Math.max(0, Math.min(items.length - 1, index));
    setActiveIndex(clamped);
    const container = carouselRef.current;
    const targetSlide = slideRefs.current[clamped];
    if (!container || !targetSlide) return;

    const targetLeft = Math.max(
      0,
      targetSlide.offsetLeft - (container.clientWidth - targetSlide.offsetWidth) / 2
    );
    if (instant || prefersReduced) {
      container.scrollLeft = targetLeft;
      return;
    }
    container.scrollTo({
      left: targetLeft,
      behavior: 'smooth',
    });
  };

  useLayoutEffect(() => {
    scrollToIndex(safeActiveIndex, true);
    // Align initial centered card synchronously before first paint
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncNearestFromScroll = () => {
    const container = carouselRef.current;
    if (!container) return;
    const viewportCenter = container.scrollLeft + container.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;

    slideRefs.current.forEach((slideEl, idx) => {
      if (!slideEl) return;
      const slideCenter = slideEl.offsetLeft + slideEl.offsetWidth / 2;
      const dist = Math.abs(slideCenter - viewportCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    setActiveIndex((prev) => (prev === bestIdx ? prev : bestIdx));
  };

  const handleScroll = () => {
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      syncNearestFromScroll();
    });
  };

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select')) return;
    const container = carouselRef.current;
    if (!container) return;

    mouseDragRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: container.scrollLeft,
      moved: false,
    };
  };

  useEffect(() => {
    const handleWindowMouseMove = (event: MouseEvent) => {
      const drag = mouseDragRef.current;
      const container = carouselRef.current;
      if (!drag.active || !container) return;

      const deltaX = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(deltaX) > 6) {
        drag.moved = true;
        setIsDragging(true);
      }
      if (drag.moved) {
        container.scrollLeft = drag.startScrollLeft - deltaX;
      }
    };

    const handleWindowMouseUp = () => {
      const drag = mouseDragRef.current;
      if (!drag.active) return;
      const didMove = drag.moved;
      mouseDragRef.current.active = false;
      mouseDragRef.current.moved = false;
      setIsDragging(false);

      if (didMove) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 90);

        const container = carouselRef.current;
        if (container) {
          const viewportCenter = container.scrollLeft + container.clientWidth / 2;
          let bestIdx = 0;
          let bestDist = Number.POSITIVE_INFINITY;
          slideRefs.current.forEach((slideEl, idx) => {
            if (!slideEl) return;
            const dist = Math.abs(slideEl.offsetLeft + slideEl.offsetWidth / 2 - viewportCenter);
            if (dist < bestDist) {
              bestDist = dist;
              bestIdx = idx;
            }
          });
          scrollToIndex(bestIdx);
        }
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefersReduced, items.length]);

  if (items.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <div
        ref={carouselRef}
        onScroll={handleScroll}
        onMouseDown={handleMouseDown}
        onClickCapture={(event) => {
          if (suppressNextClickRef.current) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            scrollToIndex(safeActiveIndex + 1);
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            scrollToIndex(safeActiveIndex - 1);
          }
        }}
        tabIndex={0}
        aria-roledescription="carousel"
        aria-label={ariaLabel}
        className={`no-scrollbar relative flex items-stretch gap-3.5 overflow-x-auto overscroll-x-contain py-3 pb-6 focus-visible:outline-none sm:gap-5 lg:gap-6 ${trackBleedClassName} ${
          isDragging ? 'cursor-grabbing select-none snap-none' : 'snap-x snap-mandatory cursor-grab'
        }`}
      >
        {items.map((item, idx) => {
          const isActiveSlide = safeActiveIndex === idx;
          return (
            <div
              key={item.id}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              onClick={(event) => {
                if (isActiveSlide) return;
                const target = event.target as HTMLElement | null;
                if (target?.closest('a, button')) return;
                scrollToIndex(idx);
              }}
              className={`flex w-[82%] shrink-0 snap-center flex-col transition-[transform,opacity] ${
                prefersReduced ? 'duration-0' : 'duration-300 ease-out'
              } sm:w-[68%] md:w-[64%] lg:w-[52%] ${
                isActiveSlide
                  ? 'scale-100 opacity-100'
                  : 'scale-[0.95] opacity-85 hover:opacity-95 sm:scale-[0.97] sm:opacity-90'
              }`}
            >
              {renderItem(item, idx, isActiveSlide)}
            </div>
          );
        })}

        {/* Symmetric trailing spacer so the last card also snaps dead-center */}
        <div
          aria-hidden="true"
          className="w-[calc(9%-0.875rem)] shrink-0 sm:w-[calc(16%-1.25rem)] md:w-[calc(18%-1.25rem)] lg:w-[calc(24%-1.5rem)]"
        />
      </div>

      {items.length > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => scrollToIndex(safeActiveIndex - 1)}
            disabled={safeActiveIndex <= 0}
            aria-label={prevAriaLabel}
            className="zen-btn-glass hidden !min-h-[36px] !min-w-[36px] !p-0 text-ink-soft hover:text-ink disabled:pointer-events-none disabled:opacity-30 sm:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </button>

          <div
            role="tablist"
            aria-label={dotsAriaLabel}
            className={`flex flex-wrap items-center justify-center ${
              items.length > 8 ? 'gap-0.5' : 'gap-1'
            }`}
          >
            {items.map((item, idx) => {
              const selected = safeActiveIndex === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Chuyển đến ${item.label}`}
                  onClick={() => scrollToIndex(idx)}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] ${
                    items.length > 8 ? 'px-[3px] sm:px-1' : 'px-1'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`block h-2 rounded-full transition-all duration-300 ${
                      selected
                        ? `${items.length > 8 ? 'w-5 sm:w-7' : 'w-7'} bg-sage-deep`
                        : 'w-2 bg-ink/20 hover:bg-ink/40'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollToIndex(safeActiveIndex + 1)}
            disabled={safeActiveIndex >= items.length - 1}
            aria-label={nextAriaLabel}
            className="zen-btn-glass hidden !min-h-[36px] !min-w-[36px] !p-0 text-ink-soft hover:text-ink disabled:pointer-events-none disabled:opacity-30 sm:inline-flex"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
