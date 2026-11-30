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
import { Seal } from '../artwork/Seal.tsx';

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
  const location = useLocation();
  const isHome = location.pathname === '/';
  const { resolvedTheme, updatePreferences } = usePreferences();
  const { settings: narrationSettings, toggleMute } = useNarrationSettings();
  const isDark = resolvedTheme === 'dark';

  const toggleTheme = () => {
    void updatePreferences({ theme: isDark ? 'light' : 'dark' });
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-hairline bg-surface/92 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-16 max-w-[960px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-5 md:gap-6 md:px-12">
          {/* Brand Wordmark + Home-only Seal */}
          <Link
            to="/"
            className="font-serif-zen inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xl font-medium tracking-wider text-ink sm:gap-2 sm:text-2xl"
          >
            <span>{VI_COPY.brand.name}</span>
            {isHome && <Seal size="sm" />}
          </Link>

          {/* Desktop Text Navigation with quiet leaf active dot */}
          <nav
            aria-label="Điều hướng chính"
            className="no-scrollbar hidden min-w-0 items-center gap-4 overflow-x-auto text-sm md:flex lg:gap-6"
          >
            {PRIMARY_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative inline-flex min-h-[44px] shrink-0 flex-col items-center justify-center whitespace-nowrap px-1 py-1.5 transition-colors ${
                    isActive
                      ? 'font-medium text-ink'
                      : 'font-normal text-ink-soft hover:text-ink'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 h-1.5 w-1.5 rounded-full transition-opacity ${
                        isActive ? 'bg-leaf opacity-100' : 'opacity-0'
                      }`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Utility Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={narrationSettings.muted}
              aria-label={
                narrationSettings.muted ? 'Bật tiếng đọc và âm thanh' : 'Tắt tiếng đọc và âm thanh'
              }
              title={narrationSettings.muted ? 'Bật tiếng' : 'Tắt tiếng'}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border transition-colors ${
                narrationSettings.muted
                  ? 'border-hairline bg-paper text-ink-faint hover:text-ink'
                  : 'border-sage/35 bg-mist text-sage-deep hover:border-sage'
              }`}
            >
              {narrationSettings.muted ? (
                <VolumeX className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Chuyển sang giao diện Ngày' : 'Chuyển sang giao diện Đêm'}
              title={isDark ? 'Chuyển sang Ngày' : 'Chuyển sang Đêm'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/40 hover:text-ink"
            >
              {isDark ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>

            <Link
              to="/privacy"
              aria-label="Riêng tư và Cài đặt"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-paper px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:border-sage/40 hover:bg-mist sm:px-3.5"
            >
              <Settings2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
              <span>{VI_COPY.nav.privacy}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile horizontal scrollable text nav bar */}
      <nav
        aria-label="Điều hướng chính trên di động"
        className="no-scrollbar flex items-center gap-5 overflow-x-auto border-b border-hairline bg-surface/80 px-5 text-sm md:hidden"
      >
        {PRIMARY_NAV_LINKS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `inline-flex min-h-[44px] shrink-0 flex-col items-center justify-center whitespace-nowrap py-2 transition-colors ${
                isActive ? 'font-medium text-ink' : 'font-normal text-ink-soft hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={`mt-0.5 h-1.5 w-1.5 rounded-full transition-opacity ${
                    isActive ? 'bg-leaf opacity-100' : 'opacity-0'
                  }`}
                />
              </>
            )}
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
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-hairline bg-surface/95 backdrop-blur-md pb-safe md:hidden"
    >
      <div className="no-scrollbar flex h-16 items-center overflow-x-auto px-1">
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
              className={`flex min-h-[44px] min-w-[54px] flex-1 shrink-0 flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                active ? 'font-medium text-sage-deep' : 'text-ink-faint hover:text-ink-soft'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={1.5} aria-hidden="true" />
              <span className="whitespace-nowrap text-[10px] leading-tight tracking-tight">
                {tab.label}
              </span>
              <span
                aria-hidden="true"
                className={`h-1 w-1 rounded-full transition-opacity ${
                  active ? 'bg-leaf opacity-100' : 'opacity-0'
                }`}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
