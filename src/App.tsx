import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell.tsx';
import { WelcomeScreen } from './components/welcome/WelcomeScreen.tsx';
import { PreferencesProvider } from './hooks/usePreferences.tsx';
import { RemindersProvider } from './hooks/useReminders.tsx';
import { WelcomeProvider, useWelcome } from './hooks/useWelcome.tsx';
import { CompanionPage } from './modules/ai-companion/CompanionPage.tsx';
import { HomePage } from './modules/home/HomePage.tsx';
import { PracticePage } from './modules/mindful-practice/PracticePage.tsx';
import { MoodCheckInPage } from './modules/mood-checkin/MoodCheckInPage.tsx';
import { PrivacyPage } from './modules/privacy/PrivacyPage.tsx';
import { RemindersPage } from './modules/reminders/RemindersPage.tsx';
import { SanctuaryPage } from './modules/sanctuary/SanctuaryPage.tsx';
import { WorryBoxPage } from './modules/worry-box/WorryBoxPage.tsx';
import { isStandaloneHtml } from './utils/standaloneAssets.ts';

function AppRoutes() {
  const { isWelcomeVisible, enterApp } = useWelcome();

  if (isWelcomeVisible) {
    return <WelcomeScreen onEnter={enterApp} />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/worry-box" element={<WorryBoxPage />} />
        <Route path="/companion" element={<CompanionPage />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/sanctuary" element={<SanctuaryPage />} />
        <Route path="/mood" element={<MoodCheckInPage />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  const RouterComponent = isStandaloneHtml() ? HashRouter : BrowserRouter;

  return (
    <PreferencesProvider>
      <RemindersProvider>
        <RouterComponent>
          <WelcomeProvider>
            <AppRoutes />
          </WelcomeProvider>
        </RouterComponent>
      </RemindersProvider>
    </PreferencesProvider>
  );
}
