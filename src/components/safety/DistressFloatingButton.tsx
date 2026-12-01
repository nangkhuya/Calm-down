import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LifeBuoy, ShieldCheck } from 'lucide-react';

const COLLAPSE_STORAGE_KEY = 'an_tam_distress_fab_collapsed_v1';

export const DistressFloatingButton: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1';
  });

  const normalizedPathname =
    location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : location.pathname;

  if (normalizedPathname !== '/') {
    return null;
  }

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
    }
  };

  return (
    <div className="fixed bottom-[76px] right-3 z-40 flex items-center gap-1 sm:right-4 md:bottom-6 md:right-6">
      {collapsed ? (
        <div
          className="flex items-center rounded-full border border-[var(--seal-border)] bg-surface/92 p-1 backdrop-blur-md"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Mở rộng nút đang khó chịu?"
            className="inline-flex min-h-[42px] min-w-[40px] items-center justify-center rounded-full text-ink-soft transition-colors hover:text-ink sm:min-h-[44px] sm:min-w-[44px]"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/companion/stabilize')}
            aria-label="đang khó chịu? — mở Ổn định ngay"
            className="zen-btn-seal !min-h-[42px] !min-w-[42px] !p-0 sm:!min-h-[44px] sm:!min-w-[44px]"
          >
            <LifeBuoy className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div
          className="flex items-center gap-1 rounded-full border border-[var(--seal-border)] bg-surface/92 p-1 backdrop-blur-md"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <button
            type="button"
            onClick={() => navigate('/companion/stabilize')}
            className="zen-btn-seal !min-h-[42px] !px-3.5 !py-1.5 text-xs sm:!min-h-[44px] sm:!px-4 sm:!py-2"
          >
            <LifeBuoy className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="whitespace-nowrap">đang khó chịu?</span>
          </button>
          {!location.pathname.startsWith('/companion/safety-plan') &&
            !location.pathname.startsWith('/care/safety-plan') && (
            <button
              type="button"
              onClick={() => navigate('/companion/safety-plan')}
              aria-label="Mở nhanh Hộp đồ cứu hộ cá nhân"
              title="Hộp đồ cứu hộ cá nhân"
              className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-full border border-hairline bg-paper px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-sage/40 hover:bg-mist sm:min-h-[44px] sm:px-3.5 sm:py-2"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-seal-text" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden whitespace-nowrap sm:inline">Cứu hộ</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Thu nhỏ nút đang khó chịu?"
            title="Thu nhỏ"
            className="inline-flex min-h-[42px] min-w-[38px] items-center justify-center rounded-full text-ink-faint transition-colors hover:text-ink sm:min-h-[44px] sm:min-w-[44px]"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
