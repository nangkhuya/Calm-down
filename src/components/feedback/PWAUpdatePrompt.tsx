import React, { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { isStandaloneHtml } from '../../utils/standaloneAssets.ts';

export const PWAUpdatePrompt: React.FC = () => {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateFn, setUpdateFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    if (isStandaloneHtml()) return;
    const updateSW = registerSW({
      onNeedRefresh() {
        setNeedRefresh(true);
      },
      onOfflineReady() {
        // Silent offline readiness; no noisy popup on first visit
      },
    });
    setUpdateFn(() => updateSW);
  }, []);

  if (!needRefresh || !updateFn) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 right-4 z-40 max-w-xs rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] p-4 shadow-lg md:bottom-6"
    >
      <p className="text-sm font-medium text-[var(--text-primary)]">
        Đã có phiên bản mới của AN TÂM
      </p>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        Dữ liệu cá nhân trên máy bạn vẫn được giữ nguyên vẹn.
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => void updateFn(true)}
          className="min-h-[40px] rounded-xl bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          Cập nhật
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="min-h-[40px] rounded-xl px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Để sau
        </button>
      </div>
    </div>
  );
};
