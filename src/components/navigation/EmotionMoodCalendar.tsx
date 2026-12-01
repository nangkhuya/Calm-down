import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  CALENDAR_WEEKDAY_HEADERS,
  formatFullDateVi,
  formatMonthYearVi,
  formatWeekRangeVi,
  getLocalDateKey,
  getMonthCalendarGrid,
  getWeekDays,
  groupCheckInsByDay,
  parseLocalDateKey,
  type MoodVisualStyle,
} from './emotionCalendarUtils.ts';

export type EmotionCalendarViewMode = 'week' | 'month';

interface EmotionMoodCalendarProps {
  entries: EmotionCheckInEntry[];
  loading?: boolean;
  onNavigate?: () => void;
}

interface MoodFaceBadgeProps {
  visual: MoodVisualStyle;
  isDarkTheme: boolean;
  className?: string;
}

export const MoodFaceBadge: React.FC<MoodFaceBadgeProps> = ({
  visual,
  isDarkTheme,
  className = 'h-8 w-8',
}) => {
  const fill = isDarkTheme ? visual.bgDark : visual.bgLight;
  const ink = visual.inkColor;

  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={`block shrink-0 select-none ${className}`}
    >
      <circle cx="16" cy="16" r="15.5" fill={fill} />

      {visual.faceVariant === 'radiant' && (
        <>
          <circle cx="11.5" cy="13.4" r="1.45" fill={ink} />
          <circle cx="20.5" cy="13.4" r="1.45" fill={ink} />
          <path d="M 10.9 17.2 Q 16 23.8 21.1 17.2 Z" fill={ink} />
        </>
      )}

      {visual.faceVariant === 'gentle_smile' && (
        <>
          <circle cx="11.5" cy="13.9" r="1.45" fill={ink} />
          <circle cx="20.5" cy="13.9" r="1.45" fill={ink} />
          <path
            d="M 12.1 17.8 Q 16 21.3 19.9 17.8"
            fill="none"
            stroke={ink}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      )}

      {visual.faceVariant === 'calm' && (
        <>
          <circle cx="11.5" cy="14.4" r="1.45" fill={ink} />
          <circle cx="20.5" cy="14.4" r="1.45" fill={ink} />
          <path
            d="M 13.4 18.6 Q 16 19.2 18.6 18.6"
            fill="none"
            stroke={ink}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      )}

      {visual.faceVariant === 'worried' && (
        <>
          <path
            d="M 9.6 11.2 L 13 10.1"
            fill="none"
            stroke={ink}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <path
            d="M 22.4 11.2 L 19 10.1"
            fill="none"
            stroke={ink}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <circle cx="11.5" cy="14.4" r="1.4" fill={ink} />
          <circle cx="20.5" cy="14.4" r="1.4" fill={ink} />
          <path
            d="M 12.1 19.3 Q 14.1 17.9 16 19.3 Q 17.9 20.7 19.9 19.3"
            fill="none"
            stroke={ink}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      )}

      {visual.faceVariant === 'tense' && (
        <>
          <path
            d="M 9.5 10.3 L 13.2 11.8"
            fill="none"
            stroke={ink}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M 22.5 10.3 L 18.8 11.8"
            fill="none"
            stroke={ink}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="11.5" cy="14.5" r="1.45" fill={ink} />
          <circle cx="20.5" cy="14.5" r="1.45" fill={ink} />
          <path
            d="M 12.4 20.1 Q 16 17.6 19.6 20.1"
            fill="none"
            stroke={ink}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      )}

      {visual.faceVariant === 'tired' && (
        <>
          <path
            d="M 9.6 14.2 Q 11.5 15.9 13.4 14.2"
            fill="none"
            stroke={ink}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M 18.6 14.2 Q 20.5 15.9 22.4 14.2"
            fill="none"
            stroke={ink}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M 13.7 19.3 L 18.3 19.3"
            fill="none"
            stroke={ink}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}

      {visual.faceVariant === 'sad' && (
        <>
          <circle cx="11.5" cy="14.1" r="1.45" fill={ink} />
          <circle cx="20.5" cy="14.1" r="1.45" fill={ink} />
          <path
            d="M 12.4 20.2 Q 16 17.1 19.6 20.2"
            fill="none"
            stroke={ink}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      )}

      {visual.faceVariant === 'crying' && (
        <>
          <path
            d="M 9.6 11.3 L 13 10.3"
            fill="none"
            stroke={ink}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <path
            d="M 22.4 11.3 L 19 10.3"
            fill="none"
            stroke={ink}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <circle cx="11.5" cy="13.9" r="1.45" fill={ink} />
          <circle cx="20.5" cy="13.9" r="1.45" fill={ink} />
          <path
            d="M 12.3 20.4 Q 16 17.1 19.7 20.4"
            fill="none"
            stroke={ink}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M 21.7 16.1 C 22.7 17.7 23.1 18.6 23.1 19.3 A 1.45 1.45 0 1 1 20.2 19.3 C 20.2 18.6 20.6 17.7 21.7 16.1 Z"
            fill={visual.tearColor ?? '#CBE8FF'}
          />
        </>
      )}

      {visual.faceVariant === 'neutral' && (
        <>
          <circle cx="11.5" cy="14.3" r="1.35" fill={ink} />
          <circle cx="20.5" cy="14.3" r="1.35" fill={ink} />
          <path
            d="M 13.5 18.9 L 18.5 18.9"
            fill="none"
            stroke={ink}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
};

export const EmotionMoodCalendar: React.FC<EmotionMoodCalendarProps> = ({
  entries,
  loading = false,
  onNavigate,
}) => {
  const { resolvedTheme } = usePreferences();
  const isDarkTheme = resolvedTheme === 'dark';

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => getLocalDateKey(today), [today]);

  const [viewMode, setViewMode] = useState<EmotionCalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const dayEmotionMap = useMemo(() => groupCheckInsByDay(entries), [entries]);

  const weekDays = useMemo(() => getWeekDays(cursorDate), [cursorDate]);
  const monthCells = useMemo(
    () => getMonthCalendarGrid(cursorDate.getFullYear(), cursorDate.getMonth()),
    [cursorDate]
  );

  const periodTitle =
    viewMode === 'month' ? formatMonthYearVi(cursorDate) : formatWeekRangeVi(weekDays);

  const isViewingCurrentPeriod = useMemo(() => {
    if (viewMode === 'month') {
      return (
        cursorDate.getFullYear() === today.getFullYear() &&
        cursorDate.getMonth() === today.getMonth()
      );
    }
    return weekDays.some((d) => d.dateKey === todayKey);
  }, [cursorDate, today, todayKey, viewMode, weekDays]);

  const loggedDaysInView = useMemo(() => {
    if (viewMode === 'week') {
      return weekDays.filter((d) => dayEmotionMap.has(d.dateKey)).length;
    }
    return monthCells.filter((c) => c !== null && dayEmotionMap.has(c.dateKey)).length;
  }, [dayEmotionMap, monthCells, viewMode, weekDays]);

  const handleStepPeriod = (delta: number) => {
    setCursorDate((prev) => {
      if (viewMode === 'month') {
        return new Date(prev.getFullYear(), prev.getMonth() + delta, 1);
      }
      return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + delta * 7);
    });
  };

  const handleJumpToday = () => {
    setCursorDate(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
    setSelectedDateKey(todayKey);
  };

  const selectedDate = useMemo(() => parseLocalDateKey(selectedDateKey), [selectedDateKey]);
  const selectedEmotion = dayEmotionMap.get(selectedDateKey) ?? null;

  return (
    <div className="space-y-3 px-3.5 py-3 sm:px-4">
      {/* Thanh điều khiển Tuần / Tháng & chuyển kỳ */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => handleStepPeriod(-1)}
            aria-label={viewMode === 'month' ? 'Tháng trước' : 'Tuần trước'}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper/75 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          </button>

          <span className="truncate px-1 text-xs font-medium text-ink">
            {periodTitle}
          </span>

          <button
            type="button"
            onClick={() => handleStepPeriod(1)}
            aria-label={viewMode === 'month' ? 'Tháng sau' : 'Tuần sau'}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper/75 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
          >
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          </button>

          {!isViewingCurrentPeriod && (
            <button
              type="button"
              onClick={handleJumpToday}
              className="ml-0.5 cursor-pointer rounded-full border border-hairline bg-paper/75 px-2 py-0.5 text-[10.5px] font-medium text-sage-deep transition-colors hover:border-sage/45 hover:bg-mist/45"
            >
              Hôm nay
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Chế độ xem lịch cảm xúc"
          className="inline-flex shrink-0 items-center rounded-full border border-hairline bg-paper/85 p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'week'}
            onClick={() => setViewMode('week')}
            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
              viewMode === 'week'
                ? 'bg-sage-deep text-white shadow-xs'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            Tuần
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'month'}
            onClick={() => setViewMode('month')}
            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
              viewMode === 'month'
                ? 'bg-sage-deep text-white shadow-xs'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            Tháng
          </button>
        </div>
      </div>

      {/* Tiêu đề thứ trong tuần */}
      <div className="grid grid-cols-7 gap-1 text-center" aria-hidden="true">
        {CALENDAR_WEEKDAY_HEADERS.map((wd) => (
          <span
            key={wd}
            className="text-[10.5px] font-medium tracking-wide text-ink-faint"
          >
            {wd}
          </span>
        ))}
      </div>

      {/* Lưới ngày cảm xúc (tham chiếu hình 1) */}
      {loading ? (
        <div className="grid grid-cols-7 gap-x-1 gap-y-2 py-1">
          {Array.from({ length: viewMode === 'week' ? 7 : 28 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center gap-1">
              <div className="h-8 w-8 animate-pulse rounded-full bg-hairline/70 min-[380px]:h-[34px] min-[380px]:w-[34px]" />
              <div className="h-2.5 w-3 animate-pulse rounded bg-hairline/55" />
            </div>
          ))}
        </div>
      ) : viewMode === 'week' ? (
        <div className="grid grid-cols-7 gap-1.5 py-1" role="grid" aria-label="Lịch cảm xúc theo tuần">
          {weekDays.map((day) => {
            const emotion = dayEmotionMap.get(day.dateKey);
            const isToday = day.dateKey === todayKey;
            const isSelected = day.dateKey === selectedDateKey;
            const ariaDesc = emotion
              ? `${formatFullDateVi(day.date)}: ${emotion.label}${emotion.nuanceLabel ? ` (${emotion.nuanceLabel})` : ''}, mức ${emotion.intensityLabel}`
              : `${formatFullDateVi(day.date)}: chưa có ghi nhận`;

            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(day.dateKey)}
                aria-label={ariaDesc}
                aria-pressed={isSelected}
                className={`group flex min-h-[54px] cursor-pointer flex-col items-center justify-start rounded-xl py-1 transition-colors ${
                  isSelected
                    ? 'bg-mist/50 dark:bg-white/6'
                    : 'hover:bg-paper/75'
                } ${!day.isCurrentMonth ? 'opacity-75' : ''}`}
              >
                <span
                  className={`flex items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105 ${
                    isToday
                      ? 'ring-2 ring-sage-deep ring-offset-2 ring-offset-surface'
                      : isSelected
                        ? 'ring-2 ring-ink/30 ring-offset-1 ring-offset-surface'
                        : ''
                  }`}
                >
                  {emotion ? (
                    <MoodFaceBadge
                      visual={emotion.visual}
                      isDarkTheme={isDarkTheme}
                      className="h-8 w-8 min-[380px]:h-[34px] min-[380px]:w-[34px] sm:h-9 sm:w-9"
                    />
                  ) : (
                    <span className="block h-8 w-8 rounded-full bg-[#E4E3DD]/85 transition-colors fresh:bg-[#DFE9F0]/85 dark:bg-white/10 min-[380px]:h-[34px] min-[380px]:w-[34px] sm:h-9 sm:w-9" />
                  )}
                </span>

                <span
                  className={`mt-1 font-mono-tabular text-[10.5px] leading-none ${
                    isToday
                      ? 'font-semibold text-sage-deep'
                      : emotion || isSelected
                        ? 'font-medium text-ink'
                        : 'text-ink-faint'
                  }`}
                >
                  {day.dayNumber}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div
          className="grid grid-cols-7 gap-x-1 gap-y-1.5"
          role="grid"
          aria-label="Lịch cảm xúc theo tháng"
        >
          {monthCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`blank-${idx}`} aria-hidden="true" className="min-h-[48px]" />;
            }
            const emotion = dayEmotionMap.get(cell.dateKey);
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDateKey;
            const ariaDesc = emotion
              ? `${formatFullDateVi(cell.date)}: ${emotion.label}${emotion.nuanceLabel ? ` (${emotion.nuanceLabel})` : ''}, mức ${emotion.intensityLabel}`
              : `${formatFullDateVi(cell.date)}: chưa có ghi nhận`;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(cell.dateKey)}
                aria-label={ariaDesc}
                aria-pressed={isSelected}
                className={`group flex min-h-[48px] cursor-pointer flex-col items-center justify-start rounded-xl py-0.5 transition-colors ${
                  isSelected
                    ? 'bg-mist/45 dark:bg-white/6'
                    : 'hover:bg-paper/75'
                }`}
              >
                <span
                  className={`flex items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105 ${
                    isToday
                      ? 'ring-2 ring-sage-deep ring-offset-1 ring-offset-surface'
                      : isSelected
                        ? 'ring-2 ring-ink/30 ring-offset-1 ring-offset-surface'
                        : ''
                  }`}
                >
                  {emotion ? (
                    <MoodFaceBadge
                      visual={emotion.visual}
                      isDarkTheme={isDarkTheme}
                      className="h-7 w-7 min-[360px]:h-8 min-[360px]:w-8 sm:h-[34px] sm:w-[34px]"
                    />
                  ) : (
                    <span className="block h-7 w-7 rounded-full bg-[#E4E3DD]/85 fresh:bg-[#DFE9F0]/85 dark:bg-white/10 min-[360px]:h-8 min-[360px]:w-8 sm:h-[34px] sm:w-[34px]" />
                  )}
                </span>

                <span
                  className={`mt-1 font-mono-tabular text-[10px] leading-none ${
                    isToday
                      ? 'font-semibold text-sage-deep'
                      : emotion || isSelected
                        ? 'font-medium text-ink'
                        : 'text-ink-faint'
                  }`}
                >
                  {cell.dayNumber}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Thẻ tóm tắt ngày đang chọn */}
      <div className="rounded-xl border border-hairline/85 bg-paper/70 px-3 py-2">
        {selectedEmotion ? (
          <div className="flex items-center gap-2.5">
            <MoodFaceBadge
              visual={selectedEmotion.visual}
              isDarkTheme={isDarkTheme}
              className="h-7 w-7"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="text-xs font-medium text-ink">
                  {selectedEmotion.label}
                  {selectedEmotion.nuanceLabel ? ` · ${selectedEmotion.nuanceLabel}` : ''}
                </span>
                <span className="rounded-full bg-surface px-1.5 py-0.5 font-mono-tabular text-[10px] font-medium text-sage-deep ring-1 ring-hairline">
                  {selectedEmotion.intensityLabel} ({selectedEmotion.intensity5}/5)
                </span>
              </div>
              <p className="mt-0.5 truncate text-[10.5px] text-ink-soft">
                {formatFullDateVi(selectedDate)}
                {selectedEmotion.selectionCount > 1
                  ? ` · Cao nhất trong ${selectedEmotion.selectionCount} lựa chọn`
                  : selectedEmotion.entryCount > 1
                    ? ` · ${selectedEmotion.entryCount} lần check-in`
                    : ''}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-ink">
                {formatFullDateVi(selectedDate)}
              </p>
              <p className="truncate text-[10.5px] text-ink-soft">
                {loggedDaysInView === 0
                  ? `Chưa có check-in trong ${viewMode === 'month' ? 'tháng' : 'tuần'} này.`
                  : 'Chưa có ghi nhận cảm xúc trong ngày này.'}
              </p>
            </div>
            {selectedDateKey <= todayKey && (
              <Link
                to="/care/check-in"
                onClick={onNavigate}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-hairline bg-surface px-2.5 py-1 text-[10.5px] font-medium text-sage-deep transition-colors hover:border-sage/45 hover:bg-mist/45"
              >
                <Sparkles className="h-3 w-3" strokeWidth={1.7} aria-hidden="true" />
                <span>Check-in</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
