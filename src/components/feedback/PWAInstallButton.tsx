import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'default' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'default' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showIOSGuide]);

  if (isInstalled) {
    return (
      <span className="text-xs text-ink-soft">
        Ứng dụng đã được cài đặt trên thiết bị này.
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`zen-btn-primary shrink-0 whitespace-nowrap ${
          variant === 'compact' ? 'px-4 py-2 text-xs' : 'px-5 py-2.5 text-sm'
        }`}
      >
        <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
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
          className="zen-btn-secondary shrink-0 whitespace-nowrap px-4 py-2 text-sm"
        >
          <Download className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
          <span>Cài đặt trên iPhone / iPad</span>
        </button>

        {showIOSGuide &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-[95] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowIOSGuide(false);
              }}
            >
              <div className="zen-card zen-notification-surface max-h-[calc(100dvh-1.5rem)] w-full max-w-sm overflow-y-auto p-5 zen-scrollbar sm:max-h-[calc(100dvh-2.5rem)] sm:p-6">
                <h3 id="ios-install-title" className="font-serif-zen text-xl font-medium text-ink sm:text-2xl">
                  Thêm AN TÂM vào Màn hình chính
                </h3>
                <ol className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
                  <li>1. Chạm vào biểu tượng <strong>Chia sẻ (Share)</strong> trên thanh công cụ Safari.</li>
                  <li>2. Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.</li>
                  <li>3. Nhấn <strong>Thêm (Add)</strong> để sử dụng ngoại tuyến như ứng dụng độc lập.</li>
                </ol>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="zen-btn-primary mt-5 w-full text-sm"
                >
                  Đã hiểu
                </button>
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  return (
    <p className="text-xs leading-relaxed text-ink-soft">
      Bạn có thể cài đặt AN TÂM từ biểu tượng cài đặt trên thanh địa chỉ (Chrome, Edge, Cốc Cốc) hoặc chọn{' '}
      <strong>Tệp / Chia sẻ → Thêm vào Dock</strong> trên Safari (macOS) để dùng ngoại tuyến.
    </p>
  );
};
