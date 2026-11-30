import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'default' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'default' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="text-xs text-[var(--text-secondary)]">
        Ứng dụng đã được cài đặt trên thiết bị này.
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 ${
          variant === 'compact' ? 'px-3.5 py-2 text-xs' : 'px-5 py-2.5 text-sm'
        }`}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>Cài đặt ứng dụng</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Cài đặt trên iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] p-6 shadow-xl">
              <h3 id="ios-install-title" className="font-serif-zen text-2xl font-medium">
                Thêm AN TÂM vào Màn hình chính
              </h3>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li>1. Chạm vào biểu tượng <strong>Chia sẻ (Share)</strong> trên thanh công cụ Safari.</li>
                <li>2. Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.</li>
                <li>3. Nhấn <strong>Thêm (Add)</strong> để sử dụng ngoại tuyến như ứng dụng độc lập.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[var(--accent-primary)] py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
      Bạn có thể cài đặt AN TÂM từ biểu tượng cài đặt trên thanh địa chỉ trình duyệt để dùng ngoại tuyến.
    </p>
  );
};
