import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppUpdate } from '../../hooks/useAppUpdate.tsx';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  playAppUpdateMeowSound,
  registerAppUpdateSoundUnlock,
} from '../../services/app/appUpdateSoundService.ts';

export const PWAUpdatePrompt: React.FC = () => {
  const {
    restartPromptOpen,
    restartRequiredReason,
    isApplyingRestart,
    pendingVersion,
    confirmRestartUpdate,
    dismissRestartPrompt,
  } = useAppUpdate();
  const { settings: narrationSettings } = useNarrationSettings();
  const { preferences } = usePreferences();
  const wasPromptOpenRef = useRef(false);

  useMindfulnessBellDeferral('app-update-prompt', restartPromptOpen);

  useEffect(() => {
    return registerAppUpdateSoundUnlock();
  }, []);

  useEffect(() => {
    const wasOpen = wasPromptOpenRef.current;
    wasPromptOpenRef.current = restartPromptOpen;

    if (!wasOpen && restartPromptOpen) {
      void playAppUpdateMeowSound({
        muted: narrationSettings.muted,
        volume: preferences.masterVolume,
      });
    }
  }, [narrationSettings.muted, preferences.masterVolume, restartPromptOpen]);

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
          className="fixed right-3 top-[calc(4.15rem+env(safe-area-inset-top))] z-[110] w-[min(308px,calc(100vw-1.5rem))] sm:right-5 sm:top-[calc(4.75rem+env(safe-area-inset-top))]"
        >
          <div className="zen-notification-surface overflow-hidden rounded-[18px] border shadow-[0_18px_42px_-14px_rgba(43,42,38,0.22),0_4px_12px_-4px_rgba(43,42,38,0.08)] backdrop-blur-2xl dark:shadow-[0_20px_44px_-12px_rgba(0,0,0,0.65),0_4px_14px_-4px_rgba(0,0,0,0.38)]">
            {/* Compact notification header aligned with ReminderBanner */}
            <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border border-sage/30 bg-surface/85 text-sage-deep"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isApplyingRestart ? 'animate-spin' : ''}`}
                    strokeWidth={1.75}
                  />
                </span>
                <span className="shrink-0 whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                  AN TÂM
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {!isErrorRecovery && (
                  <button
                    type="button"
                    disabled={isApplyingRestart}
                    onClick={dismissRestartPrompt}
                    className="zen-btn-secondary !min-h-[26px] whitespace-nowrap !px-2.5 !py-0.5 text-[11px] disabled:opacity-50"
                  >
                    Để sau
                  </button>
                )}
                <button
                  type="button"
                  disabled={isApplyingRestart}
                  onClick={() => void confirmRestartUpdate()}
                  aria-label="OK — Cập nhật ngay và khởi động lại ứng dụng"
                  className="zen-btn-primary !min-h-[26px] min-w-[40px] whitespace-nowrap !px-2.5 !py-0.5 text-[11px] disabled:opacity-70"
                >
                  {isApplyingRestart ? 'Đang cập nhật…' : 'OK'}
                </button>
              </div>
            </div>

            {/* Compact body */}
            <div className="px-3.5 pb-3 pt-2">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <h2
                  id="app-restart-update-title"
                  className="font-serif-zen text-[1.0625rem] font-semibold leading-snug text-[#7D1E2E] dark:text-[#DF7A84]"
                >
                  {isErrorRecovery ? 'Cần đồng bộ lại phiên bản' : 'Có phiên bản mới'}
                </h2>
                {(pendingVersion || !isErrorRecovery) && (
                  <>
                    <span className="shrink-0 text-[11px] text-ink-faint" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono-tabular shrink-0 text-[11px] text-ink-faint">
                      {pendingVersion ? `v${pendingVersion}` : 'Cập nhật'}
                    </span>
                  </>
                )}
              </div>
              <p
                id="app-restart-update-desc"
                className="mt-0.5 text-[12px] leading-relaxed text-ink-soft"
              >
                {isErrorRecovery
                  ? 'Khởi động lại để đồng bộ bản mới. Dữ liệu vẫn được giữ nguyên.'
                  : 'Dữ liệu trên thiết bị vẫn được giữ nguyên.'}
              </p>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
};
