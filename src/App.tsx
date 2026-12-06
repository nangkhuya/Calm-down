import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell.tsx';
import { AppErrorBoundary } from './components/feedback/AppErrorBoundary.tsx';
import { DailyWellbeingModal } from './components/feedback/DailyWellbeingModal.tsx';
import { PWAUpdatePrompt } from './components/feedback/PWAUpdatePrompt.tsx';
import { FeedbackWidget } from './components/FeedbackWidget.tsx';
import { PinLockScreen } from './components/safety/PinLockScreen.tsx';
import { WelcomeScreen } from './components/welcome/WelcomeScreen.tsx';
import {
  MindfulnessBellProvider,
  useMindfulnessBell,
  useMindfulnessBellDeferral,
} from './hooks/useMindfulnessBell.tsx';
import { PreferencesProvider } from './hooks/usePreferences.tsx';
import { FloatingEdgeDockProvider } from './hooks/useFloatingEdgeDock.tsx';
import { OneSutraPageProvider } from './hooks/useOneSutraPage.tsx';
import { ReadingFocusProvider } from './hooks/useReadingFocus.tsx';
import { RemindersProvider } from './hooks/useReminders.tsx';
import { SanctuaryAudioProvider } from './hooks/useSanctuaryAudio.tsx';
import { WelcomeProvider, useWelcome } from './hooks/useWelcome.tsx';
import { AppUpdateProvider } from './hooks/useAppUpdate.tsx';
import { CompanionPage } from './modules/ai-companion/CompanionPage.tsx';
import { HomePage } from './modules/home/HomePage.tsx';
import { WidgetTodayPage } from './modules/home/WidgetTodayPage.tsx';
import { PracticePage } from './modules/mindful-practice/PracticePage.tsx';
import { PrivacyPage } from './modules/privacy/PrivacyPage.tsx';
import { RemindersPage } from './modules/reminders/RemindersPage.tsx';
import { OneSutraSessionHost } from './modules/sanctuary/OneSutraSessionHost.tsx';
import { SanctuaryPage } from './modules/sanctuary/SanctuaryPage.tsx';
import { CareHubPage } from './modules/self-care/CareHubPage.tsx';
import { QuickCheckInPage } from './modules/self-care/QuickCheckInPage.tsx';
import { ActPage } from './modules/self-care/act/ActPage.tsx';
import { BehavioralActivationPage } from './modules/self-care/behavioral-activation/BehavioralActivationPage.tsx';
import { CognitiveTrapsPage } from './modules/self-care/cbt/CognitiveTrapsPage.tsx';
import { ThoughtRecordPage } from './modules/self-care/cbt/ThoughtRecordPage.tsx';
import { SafetyPlanPage } from './modules/self-care/safety-plan/SafetyPlanPage.tsx';
import { SelfCompassionPage } from './modules/self-care/self-compassion/SelfCompassionPage.tsx';
import { SleepPage } from './modules/self-care/sleep/SleepPage.tsx';
import { StabilizeNowPage } from './modules/self-care/stabilize/StabilizeNowPage.tsx';
import { WorryTimePage } from './modules/self-care/worry-time/WorryTimePage.tsx';
import {
  recordDailyWellbeingShown,
  shouldShowDailyWellbeingPrompt,
} from './services/app/dailyWellbeingService.ts';
import { readStoredPinConfig } from './services/privacy/pinLockService.ts';
import { isStandaloneHtml } from './utils/standaloneAssets.ts';

function RedirectWithQuery({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}${location.hash}`} replace />;
}

function AppRoutes() {
  const location = useLocation();
  const { isWelcomeVisible, enterApp } = useWelcome();
  const {
    settings: bellSettings,
    popupOpen: bellPopupOpen,
    unlockAudio,
    triggerEntryBell,
  } = useMindfulnessBell();
  const [pinConfig, setPinConfig] = useState(() => readStoredPinConfig());
  const [isUnlocked, setIsUnlocked] = useState(() => !readStoredPinConfig());
  const [dailyWellbeingOpen, setDailyWellbeingOpen] = useState(false);
  const awaitingBellCloseRef = useRef(false);
  const prevBellPopupOpenRef = useRef(bellPopupOpen);
  const wellbeingTimerRef = useRef<number | null>(null);

  const normalizedPathname =
    location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : location.pathname;
  const isKoiPondScreen =
    normalizedPathname === '/sanctuary' &&
    new URLSearchParams(location.search).get('tab') === 'koi';
  const isWidgetScreen =
    normalizedPathname === '/widget/1' || normalizedPathname === '/widget/today';

  const isLocked = Boolean(pinConfig && !isUnlocked);
  useMindfulnessBellDeferral('app-gate', isLocked || (isWelcomeVisible && !isWidgetScreen));

  useEffect(() => {
    const handleLockRequest = () => {
      const latest = readStoredPinConfig();
      setPinConfig(latest);
      if (latest) {
        setIsUnlocked(false);
      }
    };
    window.addEventListener('antam:lock-screen', handleLockRequest);
    return () => window.removeEventListener('antam:lock-screen', handleLockRequest);
  }, []);

  useEffect(() => {
    return () => {
      if (wellbeingTimerRef.current !== null) {
        window.clearTimeout(wellbeingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const wasBellOpen = prevBellPopupOpenRef.current;
    prevBellPopupOpenRef.current = bellPopupOpen;

    if (!awaitingBellCloseRef.current) return;

    // Clear any entry safety fallback timer once the bell popup is confirmed open
    if (bellPopupOpen && wellbeingTimerRef.current !== null) {
      window.clearTimeout(wellbeingTimerRef.current);
      wellbeingTimerRef.current = null;
      return;
    }

    if (wasBellOpen && !bellPopupOpen) {
      awaitingBellCloseRef.current = false;
      if (wellbeingTimerRef.current !== null) {
        window.clearTimeout(wellbeingTimerRef.current);
      }
      wellbeingTimerRef.current = window.setTimeout(() => {
        wellbeingTimerRef.current = null;
        if (shouldShowDailyWellbeingPrompt()) {
          recordDailyWellbeingShown();
          setDailyWellbeingOpen(true);
        }
      }, 280);
    }
  }, [bellPopupOpen]);

  if (isLocked) {
    return (
      <PinLockScreen
        pinLengthHint={pinConfig!.pinLength}
        onUnlocked={() => setIsUnlocked(true)}
      />
    );
  }

  if (isWidgetScreen) {
    return (
      <Routes>
        <Route path="/widget/1" element={<WidgetTodayPage />} />
        <Route path="/widget/today" element={<WidgetTodayPage />} />
      </Routes>
    );
  }

  return (
    <FloatingEdgeDockProvider
      isLocked={isLocked}
      isWelcomeVisible={isWelcomeVisible}
      isWidgetScreen={isWidgetScreen}
    >
      {isWelcomeVisible ? (
        <WelcomeScreen
          onPrepareEnter={() => void unlockAudio()}
          onEnter={() => {
            enterApp();
            if (shouldShowDailyWellbeingPrompt()) {
              if (bellSettings.enabled) {
                awaitingBellCloseRef.current = true;
                if (wellbeingTimerRef.current !== null) {
                  window.clearTimeout(wellbeingTimerRef.current);
                }
                // Safety fallback if the entry bell did not open
                wellbeingTimerRef.current = window.setTimeout(() => {
                  wellbeingTimerRef.current = null;
                  if (awaitingBellCloseRef.current) {
                    awaitingBellCloseRef.current = false;
                    if (shouldShowDailyWellbeingPrompt()) {
                      recordDailyWellbeingShown();
                      setDailyWellbeingOpen(true);
                    }
                  }
                }, 450);
              } else {
                recordDailyWellbeingShown();
                setDailyWellbeingOpen(true);
              }
            }
            void triggerEntryBell();
          }}
        />
      ) : (
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/worry-box" element={<Navigate to="/care/worry-time" replace />} />
            <Route path="/companion" element={<CompanionPage />} />
            <Route path="/companion/stabilize" element={<StabilizeNowPage />} />
            <Route path="/companion/act" element={<ActPage />} />
            <Route path="/companion/safety-plan" element={<SafetyPlanPage />} />
            <Route path="/companion/sleep" element={<SleepPage />} />
            <Route path="/practice" element={<PracticePage />} />
            <Route path="/sanctuary" element={<SanctuaryPage />} />
            <Route path="/mood" element={<Navigate to="/care/check-in" replace />} />
            <Route path="/reminders" element={<RemindersPage />} />
            <Route path="/care" element={<CareHubPage />} />
            <Route path="/care/check-in" element={<QuickCheckInPage />} />
            <Route
              path="/care/stabilize"
              element={<RedirectWithQuery to="/companion/stabilize" />}
            />
            <Route path="/care/cbt" element={<ThoughtRecordPage />} />
            <Route path="/care/cognitive-traps" element={<CognitiveTrapsPage />} />
            <Route path="/care/worry-time" element={<WorryTimePage />} />
            <Route path="/care/behavioral-activation" element={<BehavioralActivationPage />} />
            <Route path="/care/act" element={<RedirectWithQuery to="/companion/act" />} />
            <Route path="/care/self-compassion" element={<SelfCompassionPage />} />
            <Route
              path="/care/safety-plan"
              element={<RedirectWithQuery to="/companion/safety-plan" />}
            />
            <Route path="/care/sleep" element={<RedirectWithQuery to="/companion/sleep" />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      )}
      <DailyWellbeingModal
        open={dailyWellbeingOpen}
        onClose={() => setDailyWellbeingOpen(false)}
      />
      {!isWelcomeVisible && <OneSutraSessionHost />}
      <FeedbackWidget
        visible={!isWelcomeVisible && !isLocked && !isWidgetScreen && normalizedPathname === '/'}
        positionMode={isKoiPondScreen ? 'above-bottom-bar' : 'default'}
        routeKey={`${location.pathname}${location.search}`}
      />
    </FloatingEdgeDockProvider>
  );
}

export default function App() {
  const RouterComponent = isStandaloneHtml() ? HashRouter : BrowserRouter;

  return (
    <PreferencesProvider>
      <RemindersProvider>
        <MindfulnessBellProvider>
          <RouterComponent>
            <AppUpdateProvider>
              <AppErrorBoundary>
                <OneSutraPageProvider>
                  <SanctuaryAudioProvider>
                    <WelcomeProvider>
                      <ReadingFocusProvider>
                        <AppRoutes />
                      </ReadingFocusProvider>
                    </WelcomeProvider>
                  </SanctuaryAudioProvider>
                </OneSutraPageProvider>
              </AppErrorBoundary>
              <PWAUpdatePrompt />
            </AppUpdateProvider>
          </RouterComponent>
        </MindfulnessBellProvider>
      </RemindersProvider>
    </PreferencesProvider>
  );
}
