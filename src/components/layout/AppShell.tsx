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
    <div className="relative flex min-h-dvh flex-col bg-paper text-ink">
      <div className="app-ink-backdrop" aria-hidden="true">
        <div className="app-ink-artwork" />
      </div>
      <div className="paper-grain-overlay" aria-hidden="true" />
      <TopNavigation />
      <OfflineIndicator />
      <ReminderBanner />
      <WorryTimeReminderBanner />
      <SelfKindnessReminderBanner />
      <main className="relative z-10 mx-auto w-full max-w-[960px] flex-1 px-5 pb-32 pt-7 sm:pt-10 md:px-12 md:pb-16">
        {children}
      </main>
      <footer className="relative z-10 hidden border-t border-hairline py-7 md:block">
        <div className="mx-auto flex max-w-[960px] items-center justify-between px-5 text-xs text-ink-faint md:px-12">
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
