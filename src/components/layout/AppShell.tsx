import React from 'react';
import {
  TopNavigation,
  TabletSidebarNavigation,
  MobileBottomNavigation,
} from '../navigation/Navigation.tsx';
import { OfflineIndicator } from '../feedback/OfflineIndicator.tsx';
import { PWAUpdatePrompt } from '../feedback/PWAUpdatePrompt.tsx';
import { ReminderBanner } from '../../modules/reminders/ReminderBanner.tsx';
import { MindfulPauseModal } from '../../modules/reminders/MindfulPauseModal.tsx';
import { WorryTimeReminderBanner } from '../../modules/self-care/worry-time/WorryTimeReminderBanner.tsx';
import { SelfKindnessReminderBanner } from '../../modules/self-care/self-compassion/SelfKindnessReminderBanner.tsx';
import { DistressFloatingButton } from '../safety/DistressFloatingButton.tsx';
import { MindfulnessBellPopup } from '../bell/MindfulnessBellPopup.tsx';
import { BookPageTransition } from './BookPageTransition.tsx';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="relative flex min-h-dvh flex-col bg-paper text-ink">
      <div className="paper-grain-overlay" aria-hidden="true" />
      <TopNavigation />
      <OfflineIndicator />
      <ReminderBanner />
      <WorryTimeReminderBanner />
      <SelfKindnessReminderBanner />
      <div className="relative z-10 flex w-full flex-1 md:items-stretch">
        <TabletSidebarNavigation />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-[980px] flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-8 md:px-7 md:pb-16 lg:px-12">
            <BookPageTransition>{children}</BookPageTransition>
          </main>
          <footer className="hidden border-t border-hairline py-7 md:block">
            <div className="mx-auto flex max-w-[980px] flex-wrap items-center justify-between gap-3 px-6 text-xs text-ink-faint md:px-7 lg:px-12">
              <span>AN TÂM · Một khoảng lặng dành cho tâm trí</span>
              <span>Dữ liệu cá nhân được lưu giữ riêng tư trên thiết bị của bạn</span>
            </div>
          </footer>
        </div>
      </div>
      <MobileBottomNavigation />
      <DistressFloatingButton />
      <PWAUpdatePrompt />
      <MindfulPauseModal />
      <MindfulnessBellPopup />
    </div>
  );
};
