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

  // Hide on the Stabilize Now screen itself so it never gets in the way
  if (location.pathname.startsWith('/care/stabilize')) {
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
    <div className="fixed bottom-20 right-3 z-40 flex items-center gap-1 md:bottom-6 md:right-6">
      {collapsed ? (
        <div className="flex items-center rounded-full border border-[var(--distress-border)] bg-[var(--bg-surface)]/95 p-1 shadow-lg backdrop-blur-sm">
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Mở rộng nút đang khó chịu?"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/care/stabilize')}
            aria-label="đang khó chịu? — mở Ổn định ngay"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[var(--distress-bg)] text-[var(--distress-text)] shadow-sm transition-colors hover:bg-[var(--distress-hover)] focus-visible:outline-[var(--distress-bg)]"
          >
            <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1 rounded-full border border-[var(--distress-border)] bg-[var(--bg-surface)]/95 p-1 shadow-lg backdrop-blur-sm">
          <button
            type="button"
            onClick={() => navigate('/care/stabilize')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--distress-bg)] px-4 py-2 text-xs font-medium text-[var(--distress-text)] shadow-sm transition-colors hover:bg-[var(--distress-hover)] focus-visible:outline-[var(--distress-bg)]"
          >
            <LifeBuoy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">đang khó chịu?</span>
          </button>
          {!location.pathname.startsWith('/care/safety-plan') && (
            <button
              type="button"
              onClick={() => navigate('/care/safety-plan')}
              aria-label="Mở nhanh Hộp đồ cứu hộ cá nhân"
              title="Hộp đồ cứu hộ cá nhân"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--distress-bg)]" aria-hidden="true" />
              <span className="hidden whitespace-nowrap sm:inline">Cứu hộ</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Thu nhỏ nút đang khó chịu?"
            title="Thu nhỏ"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
