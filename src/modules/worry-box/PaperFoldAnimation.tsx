import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { usePreferences } from '../../hooks/usePreferences.tsx';

interface PaperFoldAnimationProps {
  snippet: string;
  onComplete: () => void;
}

export const PaperFoldAnimation: React.FC<PaperFoldAnimationProps> = ({
  snippet,
  onComplete,
}) => {
  const { preferences } = usePreferences();
  const [stage, setStage] = useState<'creasing' | 'origami' | 'into_box' | 'closed'>('creasing');

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (prefersReduced) {
      const t = setTimeout(onComplete, 700);
      return () => clearTimeout(t);
    }

    const t1 = setTimeout(() => setStage('origami'), 1100);
    const t2 = setTimeout(() => setStage('into_box'), 2200);
    const t3 = setTimeout(() => setStage('closed'), 3200);
    const t4 = setTimeout(onComplete, 4100);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete, prefersReduced]);

  const stageLabel =
    stage === 'creasing'
      ? 'Đang nhẹ nhàng gấp tờ giấy lại...'
      : stage === 'origami'
        ? 'Xếp thành một cánh hạc giấy tĩnh lặng...'
        : stage === 'into_box'
          ? 'Đặt gọn vào chiếc hộp gỗ nhỏ...'
          : 'Nắp hộp đã khép lại êm ái.';

  return (
    <div
      className="flex flex-col items-center justify-center py-8 text-center"
      data-testid="paper-fold-stage"
      data-stage={stage}
    >
      <div className="relative flex h-64 w-full max-w-sm items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        {/* Step 1: Paper sheet folding */}
        {stage === 'creasing' && (
          <motion.div
            initial={{ scale: 1, opacity: 1 }}
            animate={{ scaleX: 0.72, scaleY: 0.8, rotateZ: -2 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex h-40 w-44 flex-col justify-between rounded-md border border-[#9C8060]/35 bg-[#E7DFD1] p-4 text-left text-[#22221E] shadow-md"
          >
            <div className="space-y-1.5 opacity-60">
              <div className="h-1.5 w-3/4 rounded bg-[#9C8060]/40" />
              <div className="h-1.5 w-full rounded bg-[#9C8060]/30" />
              <div className="h-1.5 w-2/3 rounded bg-[#9C8060]/30" />
            </div>
            <p className="line-clamp-2 text-[11px] leading-snug text-[#58554B]">
              {snippet}
            </p>
            <div className="pointer-events-none absolute inset-0 border-t border-b border-[#9C8060]/25" />
          </motion.div>
        )}

        {/* Step 2 & 3: Origami crane moving into wooden box */}
        {(stage === 'origami' || stage === 'into_box') && (
          <motion.div
            initial={{ y: -12, scale: 0.9, opacity: 0.85 }}
            animate={
              stage === 'origami'
                ? { y: -16, scale: 1, opacity: 1 }
                : { y: 42, scale: 0.52, opacity: 0.15 }
            }
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="z-10"
          >
            {/* Simple minimalist origami crane / folded paper SVG */}
            <svg width="112" height="96" viewBox="0 0 112 96" fill="none" aria-hidden="true">
              <polygon points="56,14 96,46 56,56" fill="#E7DFD1" stroke="#9C8060" strokeWidth="1.5" />
              <polygon points="56,14 16,46 56,56" fill="#DDD2BE" stroke="#9C8060" strokeWidth="1.5" />
              <polygon points="56,56 84,74 56,82" fill="#CFC1A9" stroke="#9C8060" strokeWidth="1.5" />
              <polygon points="56,56 28,74 56,82" fill="#E7DFD1" stroke="#9C8060" strokeWidth="1.5" />
              <polygon points="84,74 98,38 72,56" fill="#EFE9DC" stroke="#9C8060" strokeWidth="1.5" />
              <polygon points="28,74 14,34 38,56" fill="#E7DFD1" stroke="#9C8060" strokeWidth="1.5" />
            </svg>
          </motion.div>
        )}

        {/* Wooden box at bottom */}
        <motion.div
          initial={{ y: 54, opacity: 0.7 }}
          animate={{ y: stage === 'creasing' ? 58 : 34, opacity: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="absolute bottom-6 flex flex-col items-center"
        >
          {/* Wooden Lid */}
          <motion.div
            animate={
              stage === 'closed'
                ? { y: 0, rotateX: 0 }
                : stage === 'into_box'
                  ? { y: -16, rotateX: -24 }
                  : { y: -22, rotateX: -35 }
            }
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="h-3.5 w-36 rounded-t-md border border-[#7B6246] bg-[#9C8060] shadow-xs"
          />
          {/* Wooden Box Body */}
          <div className="flex h-14 w-32 items-center justify-center rounded-b-md border border-t-0 border-[#6A533A] bg-[#836A4E] shadow-md">
            <div className="h-1.5 w-8 rounded-full bg-[#E7DFD1]/35" />
          </div>
        </motion.div>
      </div>

      <p className="mt-5 text-sm text-[var(--text-secondary)]" aria-live="polite">
        {stageLabel}
      </p>

      <button
        type="button"
        onClick={onComplete}
        className="mt-4 min-h-[40px] rounded-xl px-4 py-1.5 text-xs text-[var(--text-muted)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
      >
        Bỏ qua hoạt ảnh
      </button>
    </div>
  );
};
