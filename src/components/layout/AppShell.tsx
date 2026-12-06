import React from 'react';
import { BookOpenText, Eye, EyeOff } from 'lucide-react';
import {
  TopNavigation,
  TabletSidebarNavigation,
  MobileBottomNavigation,
} from '../navigation/Navigation.tsx';
import { OfflineIndicator } from '../feedback/OfflineIndicator.tsx';
import { ReminderBanner } from '../../modules/reminders/ReminderBanner.tsx';
import { MindfulPauseModal } from '../../modules/reminders/MindfulPauseModal.tsx';
import { WorryTimeReminderBanner } from '../../modules/self-care/worry-time/WorryTimeReminderBanner.tsx';
import { SelfKindnessReminderBanner } from '../../modules/self-care/self-compassion/SelfKindnessReminderBanner.tsx';
import { DistressFloatingButton } from '../safety/DistressFloatingButton.tsx';
import { MindfulnessBellPopup } from '../bell/MindfulnessBellPopup.tsx';
import { useReadingFocus } from '../../hooks/useReadingFocus.tsx';
import { BookPageTransition } from './BookPageTransition.tsx';
import { READING_FOCUS_OPTIONS } from './readingFocusUtils.ts';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    mode,
    effectiveMode,
    isDeepReadingContext,
    deepReadingLabel,
    hasInlineSutraOpen,
    isNavDimmed,
    isNavHidden,
    setMode,
    exitFocusMode,
  } = useReadingFocus();

  const showInlineFocusBar = isDeepReadingContext && !isNavHidden && !hasInlineSutraOpen;

  return (
    <div
      data-reading-focus-mode={effectiveMode}
      className="relative flex min-h-dvh flex-col bg-paper text-ink"
    >
      <div className="paper-grain-overlay" aria-hidden="true" />
      {!isNavHidden && <TopNavigation />}

      {!isNavHidden && (
        <div
          className={`transition-opacity duration-300 ${
            isNavDimmed ? 'opacity-25 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
          }`}
        >
          <OfflineIndicator />
          <ReminderBanner />
          <WorryTimeReminderBanner />
          <SelfKindnessReminderBanner />
        </div>
      )}

      <div className="relative z-10 flex w-full flex-1 md:items-stretch">
        {!isNavHidden && <TabletSidebarNavigation />}

        <div className="flex min-w-0 flex-1 flex-col">
          <main
            className={`mx-auto w-full max-w-[980px] flex-1 px-4 sm:px-6 md:px-7 lg:max-w-[1140px] lg:px-8 ${
              isNavHidden
                ? 'pb-20 pt-4 sm:pt-6 md:pb-14'
                : 'pb-28 pt-5 sm:pt-8 md:pb-16'
            }`}
          >
            {showInlineFocusBar && (
              <div
                role="region"
                aria-label="Chế độ đọc sách"
                className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-hairline/70 pb-2.5 sm:mb-4"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-ink-soft">
                  <BookOpenText
                    className="h-3.5 w-3.5 shrink-0 text-sage-deep"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap font-medium text-ink">Chế độ đọc sách</span>
                  {deepReadingLabel && (
                    <>
                      <span aria-hidden="true" className="hidden sm:inline">
                        ·
                      </span>
                      <span className="hidden truncate text-ink-faint sm:inline">
                        {deepReadingLabel}
                      </span>
                    </>
                  )}
                </span>

                <div
                  role="radiogroup"
                  aria-label="Chọn mức độ tập trung khi đọc"
                  className="zen-btn-glass inline-flex shrink-0 items-center gap-0.5 p-0.5"
                >
                  {READING_FOCUS_OPTIONS.map((option) => {
                    const selected = mode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setMode(option.value)}
                        className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium transition-colors sm:min-h-[34px] sm:px-3 ${
                          selected
                            ? 'zen-btn-glass-active'
                            : 'text-ink-soft hover:bg-mist/45 hover:text-ink'
                        }`}
                      >
                        {option.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <BookPageTransition>{children}</BookPageTransition>
          </main>

          {!isNavHidden && (
            <footer
              className={`hidden border-t border-hairline py-7 transition-opacity duration-300 md:block ${
                isNavDimmed ? 'opacity-20 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
              }`}
            >
              <div className="mx-auto flex max-w-[980px] flex-wrap items-center justify-between gap-3 px-6 text-xs text-ink-faint md:px-7 lg:max-w-[1140px] lg:px-8">
                <span>AN TÂM · Một khoảng lặng dành cho tâm trí</span>
                <span>Dữ liệu cá nhân được lưu giữ riêng tư trên thiết bị của bạn</span>
              </div>
            </footer>
          )}
        </div>
      </div>

      {!isNavHidden && <MobileBottomNavigation />}

      {isNavHidden && (
        <div
          role="region"
          aria-label="Điều khiển Chế độ đọc sách"
          className="fixed bottom-4 left-3 z-40 max-w-[calc(100vw-1.5rem)] pb-safe sm:bottom-5 sm:left-5"
        >
          <div
            className="zen-notification-surface inline-flex items-center gap-1 rounded-full border p-1 opacity-85 backdrop-blur-xl transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <button
              type="button"
              onClick={() => setMode('dim')}
              aria-label="Chuyển sang làm mờ thanh điều hướng"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-mist/55 hover:text-ink"
            >
              <EyeOff className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
              <span>Làm mờ</span>
            </button>
            <button
              type="button"
              onClick={exitFocusMode}
              aria-label="Hiện lại thanh điều hướng"
              className="zen-btn-glass-active inline-flex !min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap px-3.5 text-xs font-medium"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Hiện điều hướng</span>
            </button>
          </div>
        </div>
      )}

      <DistressFloatingButton />
      <MindfulPauseModal />
      <MindfulnessBellPopup />
    </div>
  );
};
