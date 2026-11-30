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
      className="border-b border-[#DED6C6] bg-[#F7F3EA] text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)] dark:text-[var(--text-primary)]"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DED6C6] bg-[#FDFBF7] text-[#4E6352] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--accent-primary)]">
            <Bell className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E665B] dark:text-[var(--text-secondary)]">
              <span>Nhịp nhắc nhẹ nhàng</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]">
                {activity.title}
              </span>
            </div>
            <p className="mt-0.5 text-sm leading-relaxed text-[#1F1D1A] dark:text-[var(--text-primary)]">
              {activity.customMessage || activity.description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-12 sm:shrink-0 sm:pl-0">
          <button
            type="button"
            onClick={() => openPracticeModal(activity)}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#4E6352] px-3.5 py-1.5 text-xs font-medium text-[#FDFBF7] transition-colors hover:bg-[#3F5243] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)] dark:hover:bg-[var(--accent-hover)]"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thực hành ngay</span>
          </button>

          <button
            type="button"
            onClick={() => markCompletedToday(activity.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-3.5 py-1.5 text-xs font-medium text-[#1F1D1A] transition-colors hover:border-[#4E6352]/45 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
          >
            <Check className="h-3.5 w-3.5 text-[#4E6352] dark:text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Đã thực hành</span>
          </button>

          <button
            type="button"
            onClick={() => snooze10Minutes(activity.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DED6C6] bg-transparent px-3 py-1.5 text-xs text-[#6E665B] transition-colors hover:text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]"
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nhắc lại sau 10 phút</span>
          </button>

          <button
            type="button"
            onClick={dismissAlert}
            aria-label="Đóng lời nhắc"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#6E665B] transition-colors hover:bg-black/5 hover:text-[#1F1D1A] dark:text-[var(--text-muted)] dark:hover:bg-white/5 dark:hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
