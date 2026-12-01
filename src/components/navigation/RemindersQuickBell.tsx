import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Đóng popup khi chuyển trang
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  // Đóng khi click ra ngoài hoặc nhấn Escape
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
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
          compact ? 'min-h-[38px] px-2.5 py-1' : 'min-h-[40px] px-3 py-1.5'
        } ${
          open
            ? 'border-sage/55 bg-white text-ink shadow-[0_6px_18px_-6px_rgba(43,42,38,0.2)] dark:bg-[#38352E] dark:text-[#EDE6D8]'
            : allCompleted
            ? 'border-sage/35 bg-mist/60 text-sage-deep hover:border-sage/55'
            : 'border-[#2B2A26]/10 bg-[#FDFBF7]/95 text-ink-soft shadow-[0_6px_18px_-8px_rgba(43,42,38,0.16)] hover:border-sage/40 hover:text-ink dark:border-white/10 dark:bg-[#2B2923]/95 dark:text-[#CFC8BA]'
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

      {open && (
        <div
          role="dialog"
          aria-label="Danh sách nhắc lịch trong ngày"
          className="animate-view-enter absolute right-0 z-50 mt-2 w-[min(21.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_18px_42px_-12px_rgba(43,42,38,0.26)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.68)]"
        >
          {/* Header thống kê trong ngày */}
          <div className="border-b border-hairline bg-paper/75 px-4 py-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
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
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-faint hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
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
          <div className="zen-scrollbar max-h-[290px] overflow-y-auto divide-y divide-hairline/60 px-2 py-1.5">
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
                    className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors hover:bg-paper/70 ${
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
                      className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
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
                        className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-hairline bg-paper px-2.5 text-[11px] font-medium text-sage-deep transition-colors hover:border-sage/45 hover:bg-mist/55"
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
          <div className="border-t border-hairline bg-paper/55 px-3 py-2">
            <Link
              to="/reminders"
              onClick={() => setOpen(false)}
              className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-xs font-medium text-sage-deep transition-colors hover:bg-mist/45"
            >
              <span>Quản lý & tùy chỉnh Nhắc lịch</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
