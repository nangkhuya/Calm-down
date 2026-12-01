import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BellOff,
  Check,
  Clock,
  Play,
  X,
} from 'lucide-react';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';

interface RemindersQuickBellProps {
  compact?: boolean;
}

export const RemindersQuickBell: React.FC<RemindersQuickBellProps> = ({
  compact = false,
}) => {
  const location = useLocation();
  const {
    state,
    progress,
    nextReminder,
    toggleCompletedToday,
    openPracticeModal,
  } = useReminders();

  const [open, setOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : false
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useMindfulnessBellDeferral('reminders-quick-modal', open);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(max-width: 767px)');
    const handleChange = () => setIsMobileViewport(media.matches);
    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  // Đóng popup khi chuyển trang
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  // Đóng khi click ra ngoài hoặc nhấn Escape
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (containerRef.current?.contains(target)) return;
      if (dialogRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const completedSet = useMemo(
    () => new Set(state.daily.completedIds),
    [state.daily.completedIds]
  );

  const sortedActivities = useMemo(() => {
    return [...state.activities].sort((a, b) => {
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
      const timeA = a.times[0] ?? '99:99';
      const timeB = b.times[0] ?? '99:99';
      return timeA.localeCompare(timeB);
    });
  }, [state.activities]);

  const activeCount = useMemo(
    () => state.activities.filter((item) => item.enabled).length,
    [state.activities]
  );
  const allCompleted = progress.total > 0 && progress.completed >= progress.total;
  const remainingCount = Math.max(0, progress.total - progress.completed);

  const panelContent = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal={isMobileViewport ? true : undefined}
      aria-label="Danh sách nhắc lịch trong ngày"
      className={
        isMobileViewport
          ? 'animate-view-enter flex max-h-[min(76dvh,460px)] w-full max-w-[348px] flex-col overflow-hidden rounded-[22px] border border-hairline bg-surface shadow-[0_24px_60px_-14px_rgba(43,42,38,0.32)] dark:shadow-[0_24px_60px_-14px_rgba(0,0,0,0.72)]'
          : 'animate-view-enter absolute right-0 z-50 mt-2 flex max-h-[min(72dvh,460px)] w-[21.5rem] flex-col overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_18px_42px_-12px_rgba(43,42,38,0.26)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.68)]'
      }
    >
      {/* Header thống kê trong ngày */}
      <div className="shrink-0 border-b border-hairline bg-paper/75 px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink">
              Lịch nhắc trong ngày
            </p>
            <p className="mt-0.5 text-[11px] text-ink-soft">
              Đã thực hiện{' '}
              <span className="font-mono-tabular font-semibold text-ink">
                {progress.completed}/{progress.total}
              </span>{' '}
              lịch đang bật
              {activeCount === 0 ? ' · Hiện chưa bật lịch nào' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Đóng bảng nhắc lịch"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>

        {/* Thanh tiến độ dịu nhẹ */}
        <div
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-hairline/75"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full bg-sage-deep transition-[width] duration-300"
            style={{ width: `${Math.round(progress.ratio * 100)}%` }}
          />
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-soft">
          <Clock className="h-3 w-3 shrink-0 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
          {nextReminder ? (
            <span className="truncate">
              Sắp tới:{' '}
              <span className="font-mono-tabular font-medium text-ink">
                {nextReminder.time}
              </span>{' '}
              · {nextReminder.activity.title}
            </span>
          ) : allCompleted ? (
            <span>Bạn đã nhẹ nhàng hoàn thành các lịch hôm nay.</span>
          ) : (
            <span>Không còn khung giờ nào phía trước trong hôm nay.</span>
          )}
        </p>
      </div>

      {/* Danh sách reminders */}
      <div className="zen-scrollbar min-h-0 flex-1 divide-y divide-hairline/60 overflow-y-auto px-2 py-1.5">
        {sortedActivities.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-ink-soft">
            Chưa có lịch nhắc nào được tạo.
          </p>
        ) : (
          sortedActivities.map((activity) => {
            const isDone = completedSet.has(activity.id);
            return (
              <div
                key={activity.id}
                className={`flex items-center justify-between gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-paper/70 ${
                  !activity.enabled ? 'opacity-55' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleCompletedToday(activity.id)}
                  aria-pressed={isDone}
                  aria-label={
                    isDone
                      ? `Bỏ đánh dấu hoàn thành ${activity.title}`
                      : `Đánh dấu đã thực hiện ${activity.title}`
                  }
                  className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                    isDone
                      ? 'border-sage-deep bg-sage-deep text-white'
                      : 'border-hairline bg-surface text-transparent hover:border-sage'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p
                      className={`truncate text-xs font-medium ${
                        isDone ? 'text-ink-faint line-through' : 'text-ink'
                      }`}
                    >
                      {activity.title}
                    </p>
                    {!activity.enabled && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-hairline px-1.5 py-0.5 text-[10px] text-ink-faint">
                        <BellOff className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Tạm nghỉ</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate font-mono-tabular text-[11px] text-ink-faint">
                    {activity.times.length > 0
                      ? activity.times.join(' · ')
                      : 'Chưa đặt giờ'}
                  </p>
                </div>

                {activity.enabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openPracticeModal(activity);
                    }}
                    aria-label={`Thực tập ngay: ${activity.title}`}
                    title="Thực tập ngay"
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-hairline bg-paper px-2.5 text-[11px] font-medium text-sage-deep transition-colors hover:border-sage/45 hover:bg-mist/55"
                  >
                    <Play className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
                    <span>Tập</span>
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer link tới trang quản lý Nhắc lịch */}
      <div className="shrink-0 border-t border-hairline bg-paper/55 px-3 py-2">
        <Link
          to="/reminders"
          onClick={() => setOpen(false)}
          className="flex min-h-[36px] w-full items-center justify-between rounded-xl px-2 py-1 text-xs font-medium text-sage-deep transition-colors hover:bg-mist/45"
        >
          <span>Quản lý &amp; tùy chỉnh Nhắc lịch</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Thống kê lịch trong ngày: đã thực hiện ${progress.completed} trên ${progress.total}`}
        title={`Lịch hôm nay: ${progress.completed}/${progress.total} · Bấm để xem nhanh`}
        className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border transition-all duration-200 ${
          compact ? 'min-h-[42px] px-2.5 py-1 sm:min-h-[44px]' : 'min-h-[42px] px-3 py-1.5'
        } ${
          open
            ? 'border-sage/55 bg-white text-ink shadow-[0_6px_18px_-6px_rgba(43,42,38,0.2)] fresh:bg-white fresh:text-ink fresh:shadow-[0_6px_18px_-6px_rgba(15,28,46,0.16)] dark:bg-[#38352E] dark:text-[#EDE6D8]'
            : allCompleted
            ? 'border-sage/35 bg-mist/60 text-sage-deep hover:border-sage/55'
            : 'border-[#2B2A26]/10 bg-[#FDFBF7]/95 text-ink-soft shadow-[0_6px_18px_-8px_rgba(43,42,38,0.16)] hover:border-sage/40 hover:text-ink fresh:border-[#0F1C2E]/10 fresh:bg-[#F7FAFC]/95 fresh:shadow-[0_6px_18px_-8px_rgba(15,28,46,0.14)] dark:border-white/10 dark:bg-[#2B2923]/95 dark:text-[#CFC8BA]'
        }`}
      >
        <Bell
          className={`h-3.5 w-3.5 shrink-0 ${
            allCompleted ? 'text-sage-deep' : remainingCount > 0 ? 'text-seal-text' : ''
          }`}
          strokeWidth={1.7}
          aria-hidden="true"
        />
        <span className="font-mono-tabular text-[11px] font-medium leading-none">
          {progress.completed}/{progress.total}
        </span>
      </button>

      {open &&
        (isMobileViewport && typeof document !== 'undefined'
          ? createPortal(
              <div
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    setOpen(false);
                  }
                }}
                className="fixed inset-0 z-[95] flex items-center justify-center bg-[var(--backdrop-scrim)] p-4 backdrop-blur-xs"
              >
                {panelContent}
              </div>,
              document.body
            )
          : panelContent)}
    </div>
  );
};
