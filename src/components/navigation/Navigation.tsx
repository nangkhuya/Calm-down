import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Compass,
  HeartHandshake,
  Home,
  MessageCircleHeart,
  MoonStar,
  Settings2,
  Sun,
  Moon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';

const PRIMARY_NAV_LINKS = [
  { to: '/care', label: VI_COPY.nav.care },
  { to: '/companion', label: VI_COPY.nav.companion },
  { to: '/practice', label: VI_COPY.nav.practice },
  { to: '/sanctuary', label: VI_COPY.nav.sanctuary },
  { to: '/reminders', label: VI_COPY.nav.reminders },
];

const MOBILE_TABS = [
  { to: '/', label: VI_COPY.nav.home, icon: Home },
  { to: '/care', label: VI_COPY.nav.care, icon: HeartHandshake },
  { to: '/companion', label: VI_COPY.nav.companion, icon: MessageCircleHeart },
  { to: '/practice', label: VI_COPY.nav.practice, icon: Compass },
  { to: '/sanctuary', label: VI_COPY.nav.sanctuary, icon: MoonStar },
  { to: '/reminders', label: VI_COPY.nav.reminders, icon: Bell },
];

export const TopNavigation: React.FC = () => {
  const { preferences, updatePreferences } = usePreferences();
  const { settings: narrationSettings, toggleMute } = useNarrationSettings();
  const isDark = preferences.theme === 'dark';

  const toggleTheme = () => {
    void updatePreferences({ theme: isDark ? 'light' : 'dark' });
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:gap-8 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            className="font-serif-zen text-2xl font-semibold tracking-wider text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            {VI_COPY.brand.name}
          </Link>

          {/* Zone 2: Clean single-line scrollable text navigation links */}
          <nav
            aria-label="Điều hướng chính"
            className="no-scrollbar hidden min-w-0 items-center gap-4 overflow-x-auto text-sm md:flex lg:gap-6"
          >
            {PRIMARY_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap border-b-2 py-1.5 transition-colors ${
                    isActive
                      ? 'border-[#4E6352] font-semibold text-[#1F1D1A] dark:border-[var(--accent-primary)] dark:text-[var(--text-primary)]'
                      : 'border-transparent font-medium text-[#6E665B] hover:text-[#1F1D1A] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Single Primary Utility Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={narrationSettings.muted}
              aria-label={narrationSettings.muted ? 'Bật tiếng đọc và âm thanh' : 'Tắt tiếng đọc và âm thanh'}
              title={narrationSettings.muted ? 'Bật tiếng' : 'Tắt tiếng'}
              className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border transition-colors ${
                narrationSettings.muted
                  ? 'border-[#DED6C6] bg-[#FDFBF7] text-[#6C655B] hover:text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)] dark:text-[var(--text-muted)]'
                  : 'border-[#4E6352]/35 bg-[#FDFBF7] text-[#4E6352] hover:border-[#4E6352] dark:border-[var(--accent-primary)]/40 dark:bg-[var(--bg-surface)] dark:text-[var(--accent-primary)]'
              }`}
            >
              {narrationSettings.muted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
            >
              {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
            <Link
              to="/privacy"
              aria-label="Riêng tư và Cài đặt"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)] whitespace-nowrap shrink-0"
            >
              <Settings2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{VI_COPY.nav.privacy}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile horizontal scrollable text nav bar (all 6 sections easily reachable) */}
      <nav
        aria-label="Điều hướng chính trên di động"
        className="no-scrollbar flex items-center gap-5 overflow-x-auto border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-sm md:hidden"
      >
        {PRIMARY_NAV_LINKS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap border-b-2 py-2 transition-colors ${
                isActive
                  ? 'border-[#4E6352] font-semibold text-[#1F1D1A] dark:border-[var(--accent-primary)] dark:text-[var(--text-primary)]'
                  : 'border-transparent font-medium text-[#6E665B] hover:text-[#1F1D1A] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </>
  );
};

export const MobileBottomNavigation: React.FC = () => {
  const location = useLocation();

  return (
    <nav
      aria-label="Thanh điều hướng di động"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-md pb-safe md:hidden"
    >
      <div className="no-scrollbar flex h-14 items-center overflow-x-auto px-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.to === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(tab.to);
          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] min-w-[68px] flex-1 shrink-0 flex-col items-center justify-center gap-0.5 px-1.5 transition-colors ${
                active
                  ? 'font-medium text-[#4E6352] dark:text-[var(--accent-primary)]'
                  : 'text-[#6E665B] dark:text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2 : 1.6} aria-hidden="true" />
              <span className="whitespace-nowrap text-[10px] leading-tight tracking-tight">
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
