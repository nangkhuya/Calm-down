import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import {
  QUICK_MOOD_OPTIONS,
  getQuickMoodById,
  type QuickMoodId,
} from './homeMoodQuickOptions.ts';

interface HomeMoodCardProps {
  selectedMoodId: QuickMoodId | null;
  justSavedFeedback: string | null;
  latestCheckInLine: string | null;
  isSaving: boolean;
  onSelectMood: (moodId: QuickMoodId) => void;
  style?: React.CSSProperties;
}

const MoodFaceSvg: React.FC<{ id: QuickMoodId }> = ({ id }) => {
  switch (id) {
    case 'heavy':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="11.2" cy="12.5" r="1.65" fill="currentColor" />
          <circle cx="20.8" cy="12.5" r="1.65" fill="currentColor" />
          <path
            d="M10.5 21.8C12 19.2 14 18.2 16 18.2C18 18.2 20 19.2 21.5 21.8"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'low':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="11.2" cy="12.8" r="1.65" fill="currentColor" />
          <circle cx="20.8" cy="12.8" r="1.65" fill="currentColor" />
          <path
            d="M11.5 20.6C13 19.2 14.5 18.8 16 18.8C17.5 18.8 19 19.2 20.5 20.6"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'neutral':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="11.2" cy="12.8" r="1.65" fill="currentColor" />
          <circle cx="20.8" cy="12.8" r="1.65" fill="currentColor" />
          <path
            d="M11.5 19.8H20.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'calm':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="11.2" cy="12.5" r="1.65" fill="currentColor" />
          <circle cx="20.8" cy="12.5" r="1.65" fill="currentColor" />
          <path
            d="M11.2 18.8C12.6 20.8 14.2 21.6 16 21.6C17.8 21.6 19.4 20.8 20.8 18.8"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'bright':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M9.6 13.2C10.1 11.7 12.2 11.7 12.7 13.2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M19.3 13.2C19.8 11.7 21.9 11.7 22.4 13.2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M10.5 18.3C12 21.2 14 22.3 16 22.3C18 22.3 20 21.2 21.5 18.3"
            stroke="currentColor"
            strokeWidth="2.15"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};

export const HomeMoodCard: React.FC<HomeMoodCardProps> = ({
  selectedMoodId,
  justSavedFeedback,
  latestCheckInLine,
  isSaving,
  onSelectMood,
  style,
}) => {
  const selectedOption = selectedMoodId ? getQuickMoodById(selectedMoodId) : null;

  return (
    <section
      aria-labelledby="home-mood-heading"
      style={style}
      className="animate-stagger-enter flex h-full flex-col justify-between rounded-[24px] border border-[#354E3F] bg-[#23382C] px-5 py-5 text-[#F6F1E7] shadow-[var(--card-shadow)] fresh:border-[#2B4A5D] fresh:bg-[#183140] fresh:text-[#F4F8FB] dark:border-[#39483D] dark:bg-[#222B24] dark:text-[#EDE6D8] sm:rounded-[28px] sm:px-6 sm:py-6"
    >
      {/* Header row with title + circular + full check-in button */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="home-mood-heading"
            className="font-serif-zen text-[1.42rem] font-medium leading-snug text-[#F6F1E7] fresh:text-[#F4F8FB] dark:text-[#EDE6D8] sm:text-[1.55rem]"
          >
            Lòng bạn hôm nay thế nào?
          </h2>
          <p className="mt-1 truncate text-xs text-[#D3E0D6] fresh:text-[#C5DBE8] dark:text-[#B8C4BA]">
            {latestCheckInLine ?? 'Chạm nhanh để ghi nhận trạng thái lúc này'}
          </p>
        </div>

        <Link
          to="/care/check-in"
          aria-label="Mở check-in cảm xúc chi tiết 30 giây"
          title="Check-in chi tiết 30 giây"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F6F1E7] text-[#1E3126] shadow-sm transition-transform duration-150 hover:scale-105 active:scale-95 fresh:bg-[#F4F8FB] fresh:text-[#142B38]"
        >
          <Plus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>

      {/* 5 tactile mood buttons */}
      <div
        role="group"
        aria-label="Chọn nhanh tâm trạng hôm nay"
        className="mt-5 grid grid-cols-5 gap-2 sm:mt-6 sm:gap-2.5"
      >
        {QUICK_MOOD_OPTIONS.map((option) => {
          const isSelected = selectedMoodId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              disabled={isSaving}
              aria-pressed={isSelected}
              aria-label={`Ghi nhận tâm trạng: ${option.label}`}
              title={option.label}
              onClick={() => onSelectMood(option.id)}
              className={`mx-auto flex aspect-square min-h-[48px] w-full max-w-[56px] cursor-pointer items-center justify-center rounded-full transition-[background-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F6F1E7] disabled:opacity-70 ${
                isSelected
                  ? 'scale-[1.06] bg-[#F6F1E7] text-[#1E3126] shadow-[0_8px_18px_-4px_rgba(0,0,0,0.38)] fresh:bg-[#F4F8FB] fresh:text-[#142B38]'
                  : 'bg-white/12 text-[#E5EDE7]/80 hover:bg-white/22 hover:text-white active:scale-95'
              }`}
            >
              <MoodFaceSvg id={option.id} />
            </button>
          );
        })}
      </div>

      {/* Status feedback & full journal link */}
      <div className="mt-4 space-y-3 sm:mt-5">
        <p
          aria-live="polite"
          className="min-h-[1.25rem] text-center text-[13px] font-medium text-[#EAF2EC] fresh:text-[#E6F1F7] dark:text-[#E2EAE3]"
        >
          {justSavedFeedback
            ? justSavedFeedback
            : selectedOption
              ? `${selectedOption.label} · ${selectedOption.feedback}`
              : 'Chọn một biểu cảm gần với lòng bạn lúc này'}
        </p>

        <div className="flex items-center justify-between gap-3 border-t border-white/14 pt-3 text-xs text-[#D5E2D7] fresh:text-[#C5DBE8] dark:text-[#B8C4BA]">
          <Link
            to="/care/check-in"
            className="inline-flex min-h-[36px] items-center whitespace-nowrap font-medium text-[#F6F1E7] underline-offset-4 hover:underline"
          >
            Check-in 30 giây
          </Link>
          <Link
            to="/care/check-in?tab=trends"
            className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap font-medium text-[#E3ECE4] underline-offset-4 hover:text-white hover:underline"
          >
            <span>Xu hướng</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};
