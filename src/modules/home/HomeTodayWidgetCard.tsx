import React, { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SealProgressRing } from '../../components/artwork/index.ts';
import {
  MN10_ROTATION_INTERVAL_MS,
  MN10_SOURCE_LABEL,
  type Mn10ContemplationItem,
} from '../../data/mn10Contemplations.ts';
import type { HomeDateMeta, HomeMonkGalleryItem } from './homeHelpers.ts';

interface HomeTodayWidgetCardProps {
  variant?: 'hero' | 'widget' | 'preview';
  dateMeta: HomeDateMeta;
  greeting: string;
  monkVisual: HomeMonkGalleryItem;
  activeContemplation: Mn10ContemplationItem;
  mn10Index: number;
  onAdvanceContemplation: () => void;
  prefersReduced: boolean;
  style?: React.CSSProperties;
}

export const HomeTodayWidgetCard: React.FC<HomeTodayWidgetCardProps> = ({
  variant = 'hero',
  dateMeta,
  greeting,
  monkVisual,
  activeContemplation,
  mn10Index,
  onAdvanceContemplation,
  prefersReduced,
  style,
}) => {
  const isHero = variant === 'hero';
  const isPreview = variant === 'preview';

  const mn10ContainerRef = useRef<HTMLDivElement | null>(null);
  const [mn10SpanEl, setMn10SpanEl] = useState<HTMLSpanElement | null>(null);
  const [mobileMn10FontPx, setMobileMn10FontPx] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const container = mn10ContainerRef.current;
    const span = mn10SpanEl;
    if (!container || !span) return;

    const basePx = isPreview ? 12 : 14;
    const minSingleLinePx = isPreview ? 9.5 : 10.5;

    const getVisualLineMetrics = (el: HTMLElement) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = Array.from(range.getClientRects()).filter(
        (r) => r.width > 1 && r.height > 1
      );
      if (rects.length === 0) {
        return { lineCount: 1, lastLineWidth: el.getBoundingClientRect().width };
      }

      const lines: { top: number; left: number; right: number }[] = [];
      for (const rect of rects) {
        const last = lines[lines.length - 1];
        if (last && Math.abs(rect.top - last.top) < basePx * 0.65) {
          last.left = Math.min(last.left, rect.left);
          last.right = Math.max(last.right, rect.right);
        } else {
          lines.push({ top: rect.top, left: rect.left, right: rect.right });
        }
      }

      const lastLine = lines[lines.length - 1];
      return {
        lineCount: lines.length,
        lastLineWidth: lastLine ? lastLine.right - lastLine.left : 0,
      };
    };

    const measure = () => {
      if (window.innerWidth >= 640) {
        setMobileMn10FontPx(null);
        return;
      }

      const availableWidth = container.clientWidth;
      if (availableWidth <= 0) return;

      const prevFontSize = span.style.fontSize;
      const prevWhiteSpace = span.style.whiteSpace;

      span.style.fontSize = `${basePx}px`;
      span.style.whiteSpace = 'normal';
      const { lineCount, lastLineWidth } = getVisualLineMetrics(span);

      let nextFontPx: number | null = null;

      if (lineCount > 1) {
        span.style.whiteSpace = 'nowrap';
        const singleLineWidth = span.getBoundingClientRect().width;
        span.style.whiteSpace = 'normal';

        // If wrapped onto 2+ lines and the final line only holds ~1 trailing token (e.g. "(MN 10)" or one word),
        // shrink gently on mobile so 2-line cases fit cleanly on 1 line, or multi-line cases pull the orphan up:
        const hasOrphanLastLine =
          lineCount >= 2 && lastLineWidth <= Math.max(82, availableWidth * 0.46);

        if (hasOrphanLastLine) {
          let candidate = Math.min(
            basePx - 0.5,
            Math.floor(((basePx * (availableWidth - 2)) / Math.max(1, singleLineWidth)) * 2) / 2
          );
          candidate = Math.max(minSingleLinePx, candidate);

          // Step down in 0.5px increments if needed so nowrap width truly fits inside availableWidth
          while (candidate > minSingleLinePx) {
            span.style.fontSize = `${candidate}px`;
            span.style.whiteSpace = 'nowrap';
            if (span.getBoundingClientRect().width <= availableWidth - 1) {
              break;
            }
            candidate -= 0.5;
          }

          span.style.fontSize = `${candidate}px`;
          span.style.whiteSpace = 'nowrap';
          const fitsSingleLine = span.getBoundingClientRect().width <= availableWidth - 1;
          span.style.whiteSpace = 'normal';

          if (fitsSingleLine) {
            nextFontPx = candidate;
          } else {
            // Very long quote that can't fit on 1 line even at minSingleLinePx:
            // try pulling the orphan word up onto the previous line at a gentle size
            for (let sz = basePx - 0.5; sz >= minSingleLinePx; sz -= 0.5) {
              span.style.fontSize = `${sz}px`;
              const metrics = getVisualLineMetrics(span);
              if (metrics.lineCount < lineCount) {
                nextFontPx = sz;
                break;
              }
            }
          }
        }
      }

      span.style.fontSize = prevFontSize;
      span.style.whiteSpace = prevWhiteSpace;

      setMobileMn10FontPx((curr) => (curr === nextFontPx ? curr : nextFontPx));
    };

    measure();

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(container);
    }
    window.addEventListener('resize', measure);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [mn10SpanEl, activeContemplation.number, isPreview]);

  const containerClass = isHero
    ? 'animate-stagger-enter flex items-center gap-3.5 pt-1 sm:gap-7'
    : isPreview
      ? 'flex items-center gap-3.5 rounded-[20px] border border-hairline bg-paper px-4 py-3.5 sm:gap-5 sm:px-5 sm:py-4'
      : 'zen-card flex items-center gap-4 px-5 py-5 sm:gap-7 sm:px-8 sm:py-7';

  const monkBoxClass = isHero
    ? 'flex h-24 w-20 shrink-0 select-none items-center justify-center sm:h-36 sm:w-32 md:h-40 md:w-36'
    : isPreview
      ? 'flex h-20 w-16 shrink-0 select-none items-center justify-center sm:h-24 sm:w-20'
      : 'flex h-24 w-20 shrink-0 select-none items-center justify-center sm:h-32 sm:w-28';

  const isLongGreeting = greeting.length > 20;
  const isVeryLongGreeting = greeting.length > 30;

  const greetingClass = isHero
    ? `mt-1.5 font-serif-zen font-medium leading-[1.18] tracking-tight text-ink text-balance break-words sm:mt-2.5 ${
        isVeryLongGreeting
          ? 'text-[1.42rem] sm:text-[2.25rem]'
          : isLongGreeting
            ? 'text-[1.6rem] sm:text-[2.55rem]'
            : 'text-[1.95rem] sm:text-[3.1rem]'
      }`
    : isPreview
      ? `mt-1 font-serif-zen font-medium leading-[1.18] tracking-tight text-ink text-balance break-words ${
          isVeryLongGreeting
            ? 'text-[1.18rem] sm:text-[1.35rem]'
            : isLongGreeting
              ? 'text-[1.28rem] sm:text-[1.5rem]'
              : 'text-[1.45rem] sm:text-[1.75rem]'
        }`
      : `mt-1.5 font-serif-zen font-medium leading-[1.18] tracking-tight text-ink text-balance break-words sm:mt-2 ${
          isVeryLongGreeting
            ? 'text-[1.4rem] sm:text-[1.95rem]'
            : isLongGreeting
              ? 'text-[1.55rem] sm:text-[2.15rem]'
              : 'text-[1.85rem] sm:text-[2.5rem]'
        }`;

  const WrapperTag = isHero ? 'header' : 'section';
  const GreetingTag = isHero ? 'h1' : 'h2';

  return (
    <WrapperTag
      style={style}
      aria-label={isHero ? undefined : 'Widget 1: Ngày giờ và câu quán niệm MN 10'}
      className={containerClass}
    >
      <div className={monkBoxClass}>
        <AnimatePresence mode="wait">
          <motion.img
            key={monkVisual.src}
            src={monkVisual.src}
            alt={monkVisual.alt}
            referrerPolicy="no-referrer"
            draggable={false}
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
            transition={
              prefersReduced ? { duration: 0.01 } : { duration: 0.45, ease: 'easeOut' }
            }
            className={`max-h-full max-w-full object-contain transition-[filter] duration-300 dark:drop-shadow-[0_0_12px_rgba(237,230,216,0.14)] ${
              monkVisual.darkInvert ? 'dark:invert-[0.88] dark:sepia-[0.1]' : ''
            }`}
          />
        </AnimatePresence>
      </div>

      <div className="min-w-0 flex-1">
        <p className="zen-label flex flex-wrap items-baseline gap-x-1.5">
          <span>{dateMeta.solarLabel}</span>
          <span className="normal-case tracking-[0.04em]">
            {dateMeta.lunarLabel}
          </span>
        </p>

        {dateMeta.buddhistEvent && (
          <p className="mt-1 text-[11px] italic text-ink-faint/70">
            {dateMeta.buddhistEvent}
          </p>
        )}

        <div aria-live="polite">
          {prefersReduced ? (
            <GreetingTag className={greetingClass}>{greeting}</GreetingTag>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={greeting}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: 'easeInOut' }}
              >
                <GreetingTag className={greetingClass}>{greeting}</GreetingTag>
              </motion.div>
            </AnimatePresence>
          )}
        </div>

        <button
          type="button"
          onClick={onAdvanceContemplation}
          title="Chạm để chuyển câu quán niệm tiếp theo (tự chuyển mỗi 30 giây)"
          aria-label={`Câu quán niệm hiện tại: ${activeContemplation.text}. Chạm để chuyển câu tiếp theo.`}
          className={`group mt-2 flex w-full cursor-pointer items-start gap-2 rounded-xl py-0.5 pr-0 text-left text-ink-soft transition-colors hover:text-ink sm:mt-2.5 sm:gap-2.5 sm:pr-2 ${
            isPreview ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
          }`}
        >
          <div className="-mt-1.5 shrink-0">
            <SealProgressRing
              cycleKey={mn10Index}
              durationMs={MN10_ROTATION_INTERVAL_MS}
              reducedMotion={prefersReduced}
            />
          </div>
          <div ref={mn10ContainerRef} className="min-w-0 flex-1" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.span
                ref={setMn10SpanEl}
                key={activeContemplation.number}
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -2 }}
                transition={
                  prefersReduced ? { duration: 0.01 } : { duration: 0.28, ease: 'easeOut' }
                }
                style={
                  mobileMn10FontPx !== null ? { fontSize: `${mobileMn10FontPx}px` } : undefined
                }
                className="inline-block leading-relaxed"
              >
                {activeContemplation.text}
                {activeContemplation.paliTerm && (
                  <>
                    {' '}
                    (<em>{activeContemplation.paliTerm}</em>).
                  </>
                )}{' '}
                <span className="whitespace-nowrap text-[0.88em] text-ink-faint transition-colors group-hover:text-ink-soft">
                  ({MN10_SOURCE_LABEL})
                </span>
              </motion.span>
            </AnimatePresence>
          </div>
        </button>
      </div>
    </WrapperTag>
  );
};
