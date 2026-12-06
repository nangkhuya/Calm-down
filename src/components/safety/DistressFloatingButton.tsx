import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LifeBuoy, ShieldCheck } from 'lucide-react';
import { useFloatingEdgeDock } from '../../hooks/useFloatingEdgeDock.tsx';

export const DistressFloatingButton: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    showFloatingCorners,
    readingNavDimmed,
    readingNavHidden,
    sosTucked,
    setSosTucked,
    sosBottomPx,
    isDesktop,
    notifyFloatingActionUsed,
  } = useFloatingEdgeDock();

  if (!showFloatingCorners || readingNavHidden) {
    return null;
  }

  const bottomCss = isDesktop
    ? `${sosBottomPx}px`
    : `calc(${sosBottomPx}px + env(safe-area-inset-bottom, 0px))`;

  const handleOpenStabilize = () => {
    notifyFloatingActionUsed('sos');
    navigate('/companion/stabilize');
  };

  const handleOpenSafetyPlan = () => {
    notifyFloatingActionUsed('sos');
    navigate('/companion/safety-plan');
  };

  if (sosTucked) {
    return (
      <button
        type="button"
        onClick={() => setSosTucked(false)}
        style={{ bottom: bottomCss }}
        aria-label="Mở rộng nút đang khó chịu?"
        title="đang khó chịu?"
        className={`fixed right-0 z-40 inline-flex h-11 cursor-pointer items-center gap-1 rounded-l-full border border-r-0 border-[var(--seal-border)] bg-surface/94 pl-2 pr-1.5 shadow-[0_10px_26px_-8px_rgba(43,42,38,0.28)] backdrop-blur-xl transition-[transform,opacity] duration-300 hover:-translate-x-0.5 hover:opacity-100 focus-within:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--seal)] dark:border-white/15 dark:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.65)] ${
          readingNavDimmed ? 'opacity-25' : 'opacity-100'
        }`}
      >
        <ChevronLeft className="h-3.5 w-3.5 text-ink-soft" strokeWidth={1.8} aria-hidden="true" />
        <span className="zen-btn-seal inline-flex !min-h-[28px] !min-w-[28px] items-center justify-center !p-0">
          <LifeBuoy className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
        </span>
      </button>
    );
  }

  return (
    <div
      style={{ bottom: bottomCss }}
      className="fixed right-3 z-40 flex max-w-[calc(100vw-1.5rem)] items-center gap-1 sm:right-4 md:right-6"
    >
      <div
        className="flex items-center gap-1 rounded-full border border-[var(--seal-border)] bg-surface/92 p-1 backdrop-blur-md"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        <button
          type="button"
          onClick={handleOpenStabilize}
          className="zen-btn-seal !min-h-[40px] !px-3.5 !py-1.5 text-xs sm:!min-h-[42px] sm:!px-4 sm:!py-2"
        >
          <LifeBuoy className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="whitespace-nowrap">đang khó chịu?</span>
        </button>
        {!location.pathname.startsWith('/companion/safety-plan') &&
          !location.pathname.startsWith('/care/safety-plan') && (
          <button
            type="button"
            onClick={handleOpenSafetyPlan}
            aria-label="Mở nhanh Hộp đồ cứu hộ cá nhân"
            title="Hộp đồ cứu hộ cá nhân"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-full border border-hairline bg-paper px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-sage/40 hover:bg-mist sm:min-h-[42px] sm:px-3.5 sm:py-2"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-seal-text" strokeWidth={1.5} aria-hidden="true" />
            <span className="hidden whitespace-nowrap sm:inline">Cứu hộ</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setSosTucked(true)}
          aria-label="Thu gọn nút đang khó chịu? vào mép phải"
          title="Thu gọn vào mép"
          className="inline-flex min-h-[40px] min-w-[36px] cursor-pointer items-center justify-center rounded-full text-ink-faint transition-colors hover:text-ink sm:min-h-[42px] sm:min-w-[40px]"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
