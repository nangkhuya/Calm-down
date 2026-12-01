import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppUpdate } from '../../hooks/useAppUpdate.tsx';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';

export const PWAUpdatePrompt: React.FC = () => {
  const {
    restartPromptOpen,
    restartRequiredReason,
    isApplyingRestart,
    pendingVersion,
    confirmRestartUpdate,
    dismissRestartPrompt,
  } = useAppUpdate();

  useMindfulnessBellDeferral('app-update-prompt', restartPromptOpen);

  useEffect(() => {
    if (!restartPromptOpen || restartRequiredReason === 'error-recovery') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isApplyingRestart) {
        dismissRestartPrompt();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dismissRestartPrompt, isApplyingRestart, restartPromptOpen, restartRequiredReason]);

  if (typeof document === 'undefined') return null;

  const isErrorRecovery = restartRequiredReason === 'error-recovery';
  const osReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return createPortal(
    <AnimatePresence>
      {restartPromptOpen && (
        <motion.aside
          key="pwa-update-banner"
          role="alertdialog"
          aria-labelledby="app-restart-update-title"
          aria-describedby="app-restart-update-desc"
          initial={
            osReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, x: 52, y: -14, scale: 0.94 }
          }
          animate={
            osReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, x: 0, y: 0, scale: 1 }
          }
          exit={
            osReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, x: 40, y: -8, scale: 0.96 }
          }
          transition={
            osReducedMotion
              ? { duration: 0.15 }
              : {
                  type: 'spring',
                  stiffness: 420,
                  damping: 22,
                  mass: 0.85,
                }
          }
          className="fixed right-3 top-[calc(4.15rem+env(safe-area-inset-top))] z-[110] w-[min(356px,calc(100vw-1.5rem))] sm:right-5 sm:top-[calc(4.75rem+env(safe-area-inset-top))]"
        >
          <div className="overflow-hidden rounded-[22px] border border-hairline bg-surface/94 text-ink shadow-[0_22px_52px_-14px_rgba(43,42,38,0.24),0_4px_14px_-4px_rgba(43,42,38,0.08)] backdrop-blur-2xl dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.68),0_4px_16px_-4px_rgba(0,0,0,0.4)]">
            {/* Compact notification header aligned with ReminderBanner */}
            <div className="flex items-center gap-2 px-4 pt-3">
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] border border-hairline bg-mist text-sage-deep"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isApplyingRestart ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                />
              </span>
              <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-ink-faint">
                <span className="shrink-0 whitespace-nowrap font-semibold uppercase tracking-[0.14em] text-ink-soft">
                  AN TÂM
                </span>
                <span className="shrink-0" aria-hidden="true">·</span>
                <span className="font-mono-tabular truncate">
                  {pendingVersion ? `v${pendingVersion}` : 'Cập nhật'}
                </span>
              </div>
            </div>

            {/* Compact body */}
            <div className="px-4 pb-3.5 pt-2">
              <h2
                id="app-restart-update-title"
                className="font-serif-zen text-[1.1875rem] font-medium leading-snug text-ink"
              >
                {isErrorRecovery ? 'Cần đồng bộ lại phiên bản' : 'Đã có phiên bản mới'}
              </h2>
              <p
                id="app-restart-update-desc"
                className="mt-1 text-[13px] leading-relaxed text-ink-soft"
              >
                {isErrorRecovery
                  ? 'Khởi động lại để đồng bộ bản mới và tránh lỗi hiển thị. Dữ liệu vẫn được giữ nguyên.'
                  : 'Cập nhật ngay để dùng bản mới nhất. Dữ liệu trên thiết bị vẫn được giữ nguyên.'}
              </p>

              <div className="mt-3 flex items-center justify-end gap-2">
                {!isErrorRecovery && (
                  <button
                    type="button"
                    disabled={isApplyingRestart}
                    onClick={dismissRestartPrompt}
                    className="zen-btn-secondary !min-h-[36px] whitespace-nowrap px-3.5 py-1 text-xs disabled:opacity-50"
                  >
                    Để sau
                  </button>
                )}
                <button
                  type="button"
                  disabled={isApplyingRestart}
                  onClick={() => void confirmRestartUpdate()}
                  aria-label="OK — Cập nhật ngay và khởi động lại ứng dụng"
                  className="zen-btn-primary !min-h-[36px] min-w-[76px] whitespace-nowrap px-4 py-1 text-xs disabled:opacity-70"
                >
                  {isApplyingRestart ? 'Đang cập nhật…' : 'OK'}
                </button>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
};
