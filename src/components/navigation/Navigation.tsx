import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { GlobalSearchBar } from '../search/GlobalSearchBar.tsx';
import { RemindersQuickBell } from './RemindersQuickBell.tsx';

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

const COMPANION_SUB_PATHS = [
  '/companion',
  '/care/stabilize',
  '/care/act',
  '/care/sleep',
  '/care/safety-plan',
] as const;

export function resolvePrimaryNavRoute(pathname: string): string | null {
  if (COMPANION_SUB_PATHS.some((prefix) => pathname.startsWith(prefix))) {
    return '/companion';
  }
  return PRIMARY_NAV_LINKS.find((item) => pathname.startsWith(item.to))?.to ?? null;
}

export const TopNavigation: React.FC = () => {
  const location = useLocation();
  const { resolvedTheme, updatePreferences } = usePreferences();
  const { settings: narrationSettings, toggleMute } = useNarrationSettings();
  const isDark = resolvedTheme === 'dark';

  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });

  const activePrimaryRoute = resolvePrimaryNavRoute(location.pathname);
  const isKoiPondScreen =
    location.pathname === '/sanctuary' &&
    new URLSearchParams(location.search).get('tab') === 'koi';

  const updateIndicator = useCallback(() => {
    const activeEl = activePrimaryRoute ? linkRefs.current[activePrimaryRoute] : null;
    if (!activeEl || activeEl.offsetWidth === 0) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const nextLeft = activeEl.offsetLeft;
    const nextWidth = activeEl.offsetWidth;
    setIndicator((prev) => {
      if (prev.visible && prev.left === nextLeft && prev.width === nextWidth) {
        return prev;
      }
      return { left: nextLeft, width: nextWidth, visible: true };
    });
  }, [activePrimaryRoute]);

  useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;

    const resizeObserver = new ResizeObserver(() => {
      updateIndicator();
    });
    resizeObserver.observe(navEl);
    window.addEventListener('resize', updateIndicator);
    document.fonts?.ready.then(updateIndicator).catch(() => {});

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateIndicator);
    };
  }, [updateIndicator]);

  const toggleTheme = () => {
    void updatePreferences({ theme: isDark ? 'light' : 'dark' });
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-hairline bg-surface/92 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-16 max-w-[960px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-5 md:gap-5 md:px-10">
          {/* Brand Wordmark */}
          <Link
            to="/"
            className="font-serif-zen inline-flex shrink-0 items-center whitespace-nowrap text-xl font-medium tracking-wider text-ink sm:text-2xl"
          >
            <span>{VI_COPY.brand.name}</span>
          </Link>

          {/* Desktop Floating Pill Navigation + Quick Reminder Bell right next to Nhắc lịch */}
          <div className="hidden min-w-0 items-center gap-2 md:flex">
            <nav
              ref={navRef}
              aria-label="Điều hướng chính"
              className="no-scrollbar relative flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-full border border-[#2B2A26]/8 bg-[#FDFBF7]/95 px-1.5 py-1 text-[13px] shadow-[0_10px_26px_-10px_rgba(43,42,38,0.18),0_2px_6px_-2px_rgba(43,42,38,0.06)] dark:border-white/10 dark:bg-[#2B2923]/95 dark:shadow-[0_10px_26px_-10px_rgba(0,0,0,0.48)] lg:gap-1 lg:px-2 lg:text-sm"
            >
              {/* Sliding elevated active tab highlight + bottom crimson underline */}
              <span
                aria-hidden="true"
                style={{
                  width: `${indicator.width}px`,
                  transform: `translate3d(${indicator.left}px, 0, 0)`,
                }}
                className={`pointer-events-none absolute inset-y-1 left-0 z-0 rounded-xl bg-white shadow-[0_3px_10px_-3px_rgba(43,42,38,0.12),0_1px_2px_rgba(43,42,38,0.05)] transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#38352E] dark:shadow-[0_3px_10px_-3px_rgba(0,0,0,0.38)] ${
                  indicator.visible ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <span className="absolute bottom-0 left-1 right-1 h-[3px] rounded-full bg-[var(--seal)]" />
              </span>

              {PRIMARY_NAV_LINKS.map((item) => {
                const isItemActive = activePrimaryRoute === item.to;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    ref={(el) => {
                      linkRefs.current[item.to] = el;
                    }}
                    aria-current={isItemActive ? 'page' : undefined}
                    className={() =>
                      `relative z-10 inline-flex min-h-[38px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-2.5 py-1.5 transition-colors duration-200 lg:px-3.5 ${
                        isItemActive
                          ? 'font-medium text-seal-text'
                          : 'font-normal text-ink-soft hover:text-ink'
                      }`
                    }
                  >
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <RemindersQuickBell />
          </div>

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
              className={`min-h-[44px] min-w-[44px] ${
                narrationSettings.muted
                  ? 'zen-btn-glass text-ink-faint hover:text-ink'
                  : 'zen-btn-glass-active'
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
              className="zen-btn-glass min-h-[44px] min-w-[44px] text-ink-soft hover:text-ink"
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
              className="zen-btn-glass min-h-[44px] shrink-0 whitespace-nowrap px-2.5 py-2 text-xs font-medium text-ink sm:px-3.5"
            >
              <Settings2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
              <span>{VI_COPY.nav.privacy}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile horizontal scrollable text nav bar + Quick Reminder Bell right next to Nhắc lịch */}
      <div className="flex items-center justify-between gap-2 border-b border-hairline bg-surface/85 px-3 py-1.5 md:hidden">
        <nav
          aria-label="Điều hướng chính trên di động"
          className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto text-sm"
        >
          {PRIMARY_NAV_LINKS.map((item) => {
            const isItemActive = activePrimaryRoute === item.to;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                aria-current={isItemActive ? 'page' : undefined}
                className={() =>
                  `relative inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3 py-1.5 transition-all duration-200 ${
                    isItemActive
                      ? 'bg-white font-medium text-seal-text shadow-[0_3px_10px_-3px_rgba(43,42,38,0.14)] dark:bg-[#35322B] dark:shadow-[0_3px_10px_-3px_rgba(0,0,0,0.4)]'
                      : 'font-normal text-ink-soft hover:text-ink'
                  }`
                }
              >
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 left-1.5 right-1.5 h-[3px] rounded-full bg-[var(--seal)] transition-all duration-200 ${
                    isItemActive ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0'
                  }`}
                />
              </NavLink>
            );
          })}
        </nav>

        <RemindersQuickBell compact />
      </div>

      {/* Thanh tìm kiếm toàn ứng dụng: mặc định nằm ngay dưới nút Riêng tư, mở rộng sang trái (ẩn ở trang Hồ Koi) */}
      {!isKoiPondScreen && (
        <div className="pointer-events-none sticky top-16 z-40 h-0 overflow-visible">
          <div className="mx-auto flex max-w-[960px] justify-end px-4 pt-2.5 sm:px-5 md:px-12">
            <GlobalSearchBar />
          </div>
        </div>
      )}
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
      <div className="no-scrollbar flex h-16 items-center gap-0.5 overflow-x-auto px-1.5">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const activePrimary = resolvePrimaryNavRoute(location.pathname);
          const active =
            tab.to === '/'
              ? location.pathname === '/'
              : activePrimary === tab.to;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[48px] min-w-[54px] flex-1 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 transition-all duration-200 ${
                active
                  ? 'bg-white font-medium text-seal-text shadow-[0_3px_10px_-3px_rgba(43,42,38,0.14)] dark:bg-[#35322B] dark:shadow-[0_3px_10px_-3px_rgba(0,0,0,0.4)]'
                  : 'text-ink-faint hover:text-ink-soft'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={1.5} aria-hidden="true" />
              <span className="whitespace-nowrap text-[10px] leading-tight tracking-tight">
                {tab.label}
              </span>
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-0 left-2 right-2 h-[3px] rounded-full bg-[var(--seal)] transition-all duration-200 ${
                  active ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0'
                }`}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

