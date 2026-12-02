import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
    preferences.reducedOtherMotion ||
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

  useEffect(() => {
    if (!practicingActivity) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePracticeModal();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [practicingActivity, closePracticeModal]);

  if (!practicingActivity) return null;

  const isFinished = remainingSeconds === 0;
  const elapsed = durationSeconds - remainingSeconds;
  const breathText = elapsed % 10 < 5 ? 'Hít vào nhẹ nhàng' : 'Thở ra thả lỏng';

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

  const modalNode = (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) closePracticeModal();
      }}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mindful-pause-title"
    >
      <div className="zen-card zen-notification-surface zen-scrollbar max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto p-5 text-ink sm:max-h-[calc(100dvh-2.5rem)] sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="zen-label">Khoảng dừng chánh niệm</p>
            <h2
              id="mindful-pause-title"
              className="mt-1 font-serif-zen text-2xl font-medium text-ink sm:text-3xl"
            >
              {practicingActivity.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closePracticeModal}
            aria-label="Đóng cửa sổ thực hành"
            className="zen-btn-glass min-h-[44px] min-w-[44px] text-ink-faint hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          {practicingActivity.customMessage || practicingActivity.description}
        </p>

        {/* Segmented Duration Selector */}
        <div
          role="group"
          aria-label="Chọn thời lượng dừng lại"
          className="zen-btn-glass mt-5 inline-flex items-center gap-1 p-1"
        >
          {DURATION_OPTIONS.map((opt) => {
            const active = durationSeconds === opt.seconds;
            return (
              <button
                key={opt.seconds}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectDuration(opt.seconds)}
                className={`min-h-[38px] whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-medium transition-all ${
                  active
                    ? 'zen-btn-glass-active'
                    : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Serene Timer Circle */}
        <div className="my-4 flex flex-col items-center justify-center text-center sm:my-6">
          <div
            className={`flex h-32 w-32 flex-col items-center justify-center rounded-full border border-sage/35 bg-paper transition-transform duration-1000 sm:h-40 sm:w-40 ${
              running && !prefersReduced ? 'animate-breathe-float' : ''
            }`}
          >
            <span className="font-mono-tabular text-2xl font-medium tracking-wider text-ink sm:text-3xl">
              {formatPracticeTime(remainingSeconds)}
            </span>
            <span className="mt-1 text-[11px] text-sage-deep sm:mt-1.5 sm:text-xs">
              {isFinished ? 'Đã trọn vẹn' : running ? breathText : 'Sẵn sàng khi bạn muốn'}
            </span>
          </div>

          <div className="mt-4 flex items-center gap-2.5 sm:mt-5">
            {!isFinished && (
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="zen-btn-secondary !min-h-[42px] px-4 py-2 text-xs"
              >
                {running ? (
                  <>
                    <Pause className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Tạm dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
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
              className="zen-btn-secondary !min-h-[42px] px-4 py-2 text-xs text-ink-soft hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Đặt lại</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-hairline pt-4 sm:flex-row sm:items-center sm:justify-between">
          {practicingActivity.targetRoute ? (
            <button
              type="button"
              onClick={handleOpenLinkedSpace}
              className="zen-btn-link justify-center text-xs"
            >
              <span>{ROUTE_LABELS[practicingActivity.targetRoute] || 'Mở không gian liên quan'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : (
            <span className="text-xs text-ink-faint">Thực hành tùy sức, không vội vàng</span>
          )}

          <button
            type="button"
            onClick={handleComplete}
            className="zen-btn-primary px-5 text-xs"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Đã thực hành</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
