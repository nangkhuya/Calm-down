import React from 'react';
import { Bell, Check, Clock, Play, X } from 'lucide-react';
import { useReminders } from '../../hooks/useReminders.tsx';

export const ReminderBanner: React.FC = () => {
  const {
    activeAlert,
    markCompletedToday,
    snooze10Minutes,
    openPracticeModal,
    dismissAlert,
  } = useReminders();

  if (!activeAlert) return null;

  const { activity } = activeAlert;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-hairline bg-surface text-ink"
    >
      <div className="mx-auto flex max-w-[960px] flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between md:px-12">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-hairline bg-mist text-sage-deep">
            <Bell className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
              <span>Nhịp nhắc nhẹ nhàng</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-ink">{activity.title}</span>
            </div>
            <p className="mt-0.5 text-sm leading-relaxed text-ink">
              {activity.customMessage || activity.description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-12 sm:shrink-0 sm:pl-0">
          <button
            type="button"
            onClick={() => openPracticeModal(activity)}
            className="zen-btn-primary !min-h-[40px] whitespace-nowrap px-4 py-1.5 text-xs"
          >
            <Play className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Thực hành ngay</span>
          </button>

          <button
            type="button"
            onClick={() => markCompletedToday(activity.id)}
            className="zen-btn-secondary !min-h-[40px] whitespace-nowrap px-3.5 py-1.5 text-xs"
          >
            <Check className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
            <span>Đã thực hành</span>
          </button>

          <button
            type="button"
            onClick={() => snooze10Minutes(activity.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-paper px-3.5 py-1.5 text-xs text-ink-soft transition-colors hover:text-ink"
          >
            <Clock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Nhắc lại sau 10 phút</span>
          </button>

          <button
            type="button"
            onClick={dismissAlert}
            aria-label="Đóng lời nhắc"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-mist hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
