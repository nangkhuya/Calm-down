import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { useAppUpdate } from '../../hooks/useAppUpdate.tsx';
import { isStandaloneHtml } from '../../utils/standaloneAssets.ts';

export const SW_NEED_REFRESH_EVENT = 'antam:sw-need-refresh';

export const PWAUpdatePrompt: React.FC = () => {
  const { autoUpdateEnabled } = useAppUpdate();
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateFn, setUpdateFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    if (isStandaloneHtml()) return;
    const updateSW = registerSW({
      onNeedRefresh() {
        setNeedRefresh(true);
        window.dispatchEvent(new CustomEvent(SW_NEED_REFRESH_EVENT));
      },
      onOfflineReady() {
        // Silent offline readiness; no noisy popup on first visit
      },
    });
    setUpdateFn(() => updateSW);
  }, []);

  if (!needRefresh || !updateFn || autoUpdateEnabled) return null;

  return (
    <div
      role="status"
      className="zen-card fixed bottom-20 right-4 z-40 max-w-xs border-sage/35 bg-mist p-4 md:bottom-6"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-sage-deep"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-medium text-ink">Đã có phiên bản mới của AN TÂM</p>
            <p className="mt-1 text-xs text-ink-soft">
              Dữ liệu cá nhân trên máy bạn vẫn được giữ nguyên vẹn.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          aria-label="Đóng thông báo cập nhật"
          className="zen-btn-glass min-h-[36px] min-w-[36px] shrink-0 text-ink-faint hover:text-ink"
        >
          <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex items-center gap-2 pl-7">
        <button
          type="button"
          onClick={() => void updateFn(true)}
          className="zen-btn-primary !min-h-[40px] px-4 py-1.5 text-xs"
        >
          Cập nhật
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="zen-btn-link !min-h-[40px] px-3 text-xs text-ink-soft"
        >
          Để sau
        </button>
      </div>
    </div>
  );
};
