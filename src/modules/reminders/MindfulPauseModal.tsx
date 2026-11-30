import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Check, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { formatPracticeTime } from '../mindful-practice/practiceEngine.ts';

const DURATION_OPTIONS = [
  { label: '1 phút', seconds: 60 },
  { label: '2 phút', seconds: 120 },
  { label: '5 phút', seconds: 300 },
];

const ROUTE_LABELS: Record<string, string> = {
  '/care/worry-time': 'Mở Hộp lo lắng & Giờ lo âu',
  '/worry-box': 'Mở Hộp lo lắng & Giờ lo âu',
  '/practice': 'Mở bài tập Thực tập',
  '/sanctuary': 'Mở không gian Bình yên',
  '/care/check-in': 'Mở Check-in cảm xúc',
};

export const MindfulPauseModal: React.FC = () => {
  const navigate = useNavigate();
  const { preferences } = usePreferences();
  const { practicingActivity, closePracticeModal, markCompletedToday } = useReminders();
  useMindfulnessBellDeferral('mindful-pause-modal', Boolean(practicingActivity));

  const [durationSeconds, setDurationSeconds] = useState(120);
  const [remainingSeconds, setRemainingSeconds] = useState(120);
  const [running, setRunning] = useState(false);

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (!practicingActivity) return;
    setDurationSeconds(120);
    setRemainingSeconds(120);
    setRunning(true);
  }, [practicingActivity]);

  useEffect(() => {
    if (!running || !practicingActivity) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, practicingActivity]);

  if (!practicingActivity) return null;

  const isFinished = remainingSeconds === 0;
  const elapsed = durationSeconds - remainingSeconds;
  const breathText =
    elapsed % 10 < 5 ? 'Hít vào nhẹ nhàng' : 'Thở ra thả lỏng';

  const handleSelectDuration = (secs: number) => {
    setDurationSeconds(secs);
    setRemainingSeconds(secs);
    setRunning(false);
  };

  const handleComplete = () => {
    markCompletedToday(practicingActivity.id);
    closePracticeModal();
  };

  const handleOpenLinkedSpace = () => {
    if (!practicingActivity.targetRoute) return;
    const target = practicingActivity.targetRoute;
    closePracticeModal();
    navigate(target);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1D1A]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mindful-pause-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#DED6C6] bg-[#FDFBF7] p-6 text-[#1F1D1A] shadow-xl dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)] dark:text-[var(--text-primary)] sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#6E665B] dark:text-[var(--text-muted)]">
              Khoảng dừng chánh niệm
            </p>
            <h2
              id="mindful-pause-title"
              className="mt-1 font-serif-zen text-3xl font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]"
            >
              {practicingActivity.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closePracticeModal}
            aria-label="Đóng cửa sổ thực hành"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#6E665B] transition-colors hover:bg-black/5 hover:text-[#1F1D1A] dark:text-[var(--text-secondary)] dark:hover:bg-white/5 dark:hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[#6E665B] dark:text-[var(--text-secondary)]">
          {practicingActivity.customMessage || practicingActivity.description}
        </p>

        {/* Duration Selector */}
        <div
          role="group"
          aria-label="Chọn thời lượng dừng lại"
          className="mt-5 inline-flex items-center gap-1 rounded-xl border border-[#DED6C6] bg-[#F7F3EA] p-1 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)]"
        >
          {DURATION_OPTIONS.map((opt) => {
            const active = durationSeconds === opt.seconds;
            return (
              <button
                key={opt.seconds}
                type="button"
                onClick={() => handleSelectDuration(opt.seconds)}
                className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#4E6352] text-[#FDFBF7] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)]'
                    : 'text-[#6E665B] hover:text-[#1F1D1A] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Serene Timer Circle */}
        <div className="my-7 flex flex-col items-center justify-center text-center">
          <div
            className={`flex h-40 w-40 flex-col items-center justify-center rounded-full border border-[#4E6352]/35 bg-[#F7F3EA] transition-transform duration-1000 dark:border-[var(--accent-primary)]/40 dark:bg-[var(--bg-canvas)] ${
              running && !prefersReduced ? 'animate-breathe-float' : ''
            }`}
          >
            <span className="font-mono-tabular text-3xl font-medium tracking-wider text-[#1F1D1A] dark:text-[var(--text-primary)]">
              {formatPracticeTime(remainingSeconds)}
            </span>
            <span className="mt-1.5 text-xs text-[#4E6352] dark:text-[var(--accent-primary)]">
              {isFinished
                ? 'Đã trọn vẹn'
                : running
                  ? breathText
                  : 'Sẵn sàng khi bạn muốn'}
            </span>
          </div>

          <div className="mt-5 flex items-center gap-2">
            {!isFinished && (
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DED6C6] bg-[#F7F3EA] px-4 py-2 text-xs font-medium text-[#1F1D1A] transition-colors hover:border-[#4E6352]/45 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
              >
                {running ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tạm dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tiếp tục</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setRemainingSeconds(durationSeconds);
                setRunning(false);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DED6C6] px-3.5 py-2 text-xs text-[#6E665B] transition-colors hover:text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đặt lại</span>
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col gap-2.5 border-t border-[#DED6C6] pt-4 dark:border-[var(--border-hairline)] sm:flex-row sm:items-center sm:justify-between">
          {practicingActivity.targetRoute ? (
            <button
              type="button"
              onClick={handleOpenLinkedSpace}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#DED6C6] bg-transparent px-4 py-2 text-xs font-medium text-[#6E665B] transition-colors hover:border-[#4E6352]/45 hover:text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]"
            >
              <span>{ROUTE_LABELS[practicingActivity.targetRoute] || 'Mở không gian liên quan'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-xs text-[#6E665B] dark:text-[var(--text-muted)]">
              Thực hành tùy sức, không vội vàng
            </span>
          )}

          <button
            type="button"
            onClick={handleComplete}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#4E6352] px-5 py-2 text-xs font-medium text-[#FDFBF7] transition-colors hover:bg-[#3F5243] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)] dark:hover:bg-[var(--accent-hover)]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đã thực hành</span>
          </button>
        </div>
      </div>
    </div>
  );
};
