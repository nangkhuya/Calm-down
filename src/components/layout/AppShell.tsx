import React from 'react';
import { TopNavigation, MobileBottomNavigation } from '../navigation/Navigation.tsx';
import { OfflineIndicator } from '../feedback/OfflineIndicator.tsx';
import { PWAUpdatePrompt } from '../feedback/PWAUpdatePrompt.tsx';
import { ReminderBanner } from '../../modules/reminders/ReminderBanner.tsx';
import { MindfulPauseModal } from '../../modules/reminders/MindfulPauseModal.tsx';
import { WorryTimeReminderBanner } from '../../modules/self-care/worry-time/WorryTimeReminderBanner.tsx';
import { SelfKindnessReminderBanner } from '../../modules/self-care/self-compassion/SelfKindnessReminderBanner.tsx';
import { DistressFloatingButton } from '../safety/DistressFloatingButton.tsx';
import { MindfulnessBellPopup } from '../bell/MindfulnessBellPopup.tsx';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopNavigation />
      <OfflineIndicator />
      <ReminderBanner />
      <WorryTimeReminderBanner />
      <SelfKindnessReminderBanner />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 sm:pt-10 md:pb-14 lg:px-8">
        {children}
      </main>
      <footer className="hidden border-t border-[var(--border-hairline)] py-6 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 text-xs text-[var(--text-muted)] sm:px-6 lg:px-8">
          <span>AN TÂM · Một khoảng lặng dành cho tâm trí</span>
          <span>Dữ liệu cá nhân được lưu giữ riêng tư trên thiết bị của bạn</span>
        </div>
      </footer>
      <MobileBottomNavigation />
      <DistressFloatingButton />
      <PWAUpdatePrompt />
      <MindfulPauseModal />
      <MindfulnessBellPopup />
    </div>
  );
};
