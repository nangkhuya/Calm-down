import React, { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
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

  if (!restartPromptOpen) return null;

  const isErrorRecovery = restartRequiredReason === 'error-recovery';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--backdrop-scrim)] p-4 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="app-restart-update-title"
      aria-describedby="app-restart-update-desc"
    >
      <div className="zen-card w-full max-w-md p-6 sm:p-7">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sage/35 bg-mist text-sage-deep"
          >
            <RefreshCw
              className={`h-4 w-4 ${isApplyingRestart ? 'animate-spin' : ''}`}
              strokeWidth={1.7}
            />
          </span>
          <div className="min-w-0">
            <h2
              id="app-restart-update-title"
              className="font-serif-zen text-2xl font-medium leading-snug text-ink"
            >
              Cần khởi động lại ứng dụng để cập nhật phiên bản
            </h2>
            <p
              id="app-restart-update-desc"
              className="mt-2.5 text-sm leading-relaxed text-ink-soft"
            >
              {isErrorRecovery
                ? 'Phiên bản đang mở cần được khởi động lại để đồng bộ với bản cập nhật mới và tránh lỗi hiển thị. Nhấn OK để cập nhật ngay — dữ liệu cá nhân trên thiết bị vẫn được giữ nguyên vẹn.'
                : `${
                    pendingVersion ? `Phiên bản mới v${pendingVersion} đã sẵn sàng. ` : ''
                  }Nhấn OK để cập nhật ngay và khởi động lại ứng dụng. Dữ liệu cá nhân trên thiết bị vẫn được giữ nguyên vẹn.`}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          {!isErrorRecovery && (
            <button
              type="button"
              disabled={isApplyingRestart}
              onClick={dismissRestartPrompt}
              className="zen-btn-secondary px-4 text-sm disabled:opacity-50"
            >
              Để sau
            </button>
          )}
          <button
            type="button"
            disabled={isApplyingRestart}
            onClick={() => void confirmRestartUpdate()}
            aria-label="OK — Cập nhật ngay và khởi động lại ứng dụng"
            className="zen-btn-primary min-w-[96px] px-5 text-sm disabled:opacity-70"
          >
            {isApplyingRestart ? 'Đang cập nhật…' : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};
