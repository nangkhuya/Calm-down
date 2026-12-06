import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Bell,
  BookOpenText,
  Check,
  Droplets,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Settings2,
  Share2,
  Square,
  Sun,
  Moon,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getNextCycledTheme } from '../../config/themeConfig.ts';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useAppUpdate } from '../../hooks/useAppUpdate.tsx';
import { useReadingFocus } from '../../hooks/useReadingFocus.tsx';
import { useSanctuaryAudio } from '../../hooks/useSanctuaryAudio.tsx';
import { READING_FOCUS_OPTIONS } from '../layout/readingFocusUtils.ts';
import { formatPracticeTime } from '../../modules/mindful-practice/practiceEngine.ts';
import { shareAppLink } from '../../services/app/appShareService.ts';
import {
  CompanionIcon,
  GardenIcon,
  HomeIcon,
  MeditationIcon,
  MenuIcon,
  TeaIcon,
} from '../artwork/index.ts';
import { GlobalSearchBar } from '../search/GlobalSearchBar.tsx';
import { RemindersQuickBell } from './RemindersQuickBell.tsx';

const PRIMARY_NAV_LINKS = [
  { to: '/care', label: VI_COPY.nav.care, icon: GardenIcon },
  { to: '/companion', label: VI_COPY.nav.companion, icon: CompanionIcon },
  { to: '/practice', label: VI_COPY.nav.practice, icon: MeditationIcon },
  { to: '/sanctuary', label: VI_COPY.nav.sanctuary, icon: TeaIcon },
  { to: '/reminders', label: VI_COPY.nav.reminders, icon: Bell },
];

const MOBILE_TABS = [
  { to: '/', label: VI_COPY.nav.home, icon: HomeIcon },
  { to: '/care', label: VI_COPY.nav.care, icon: GardenIcon },
  { to: '/companion', label: VI_COPY.nav.companion, icon: CompanionIcon },
  { to: '/practice', label: VI_COPY.nav.practice, icon: MeditationIcon },
  { to: '/sanctuary', label: VI_COPY.nav.sanctuary, icon: TeaIcon },
  { to: '/reminders', label: VI_COPY.nav.reminders, icon: Bell },
];

const TABLET_SIDEBAR_STORAGE_KEY = 'an_tam_tablet_sidebar_collapsed_v1';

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
  const { hasUpdateAvailable } = useAppUpdate();
  const {
    mode: readingFocusMode,
    effectiveMode: effectiveReadingFocus,
    isDeepReadingContext,
    isNavDimmed,
    setMode: setReadingFocusMode,
  } = useReadingFocus();
  const {
    masterVolume,
    setMasterVolume,
    activeCount,
    hasAnyPlaying,
    hasActiveOrPausedSession,
    sleepMinutes,
    sleepRemainingSec,
    setSleepTimer,
    pauseAllForSession,
    resumeSession,
    stopAll,
  } = useSanctuaryAudio();
  const isFresh = resolvedTheme === 'fresh';
  const isDark = resolvedTheme === 'dark';

  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sleepTimerOpen, setSleepTimerOpen] = useState(false);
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

  useEffect(() => {
    setMenuOpen(false);
    setSleepTimerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen || !hasActiveOrPausedSession) {
      setSleepTimerOpen(false);
    }
  }, [menuOpen, hasActiveOrPausedSession]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (menuContainerRef.current?.contains(event.target as Node)) return;
      setMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const cycleTheme = () => {
    void updatePreferences({ theme: getNextCycledTheme(resolvedTheme) });
  };

  const nextThemeLabel = isDark
    ? 'Ngày'
    : isFresh
      ? 'Đêm'
      : 'Tươi mát';
  const currentThemeLabel = isDark
    ? 'Đêm'
    : isFresh
      ? 'Tươi mát'
      : 'Ngày';

  const currentReadingFocusLabel =
    READING_FOCUS_OPTIONS.find((item) => item.value === readingFocusMode)?.shortLabel ?? 'Tắt';

  return (
    <header
      className={`sticky top-0 z-30 border-b border-hairline bg-surface/92 backdrop-blur-md pt-safe transition-opacity duration-300 ${
        isNavDimmed && !menuOpen
          ? 'opacity-20 hover:opacity-100 focus-within:opacity-100'
          : 'opacity-100'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1140px] items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-5 md:max-w-none md:px-6 lg:max-w-[1140px] lg:gap-4 lg:px-8">
        {/* Brand Wordmark */}
        <Link
          to="/"
          className="font-serif-zen inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-lg font-medium tracking-wider text-ink sm:gap-2 sm:text-2xl"
        >
          <HomeIcon className="hidden h-5 w-5 shrink-0 text-sage-deep min-[380px]:inline-block sm:h-[22px] sm:w-[22px]" />
          <span>{VI_COPY.brand.name}</span>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <nav
            ref={navRef}
            aria-label="Điều hướng chính"
            className="relative flex shrink-0 items-center gap-1 text-[13.5px] xl:gap-2 xl:text-sm"
          >
            {/* Sliding bottom crimson underline for active tab */}
            <span
              aria-hidden="true"
              style={{
                width: `${indicator.width}px`,
                transform: `translate3d(${indicator.left}px, 0, 0)`,
              }}
              className={`pointer-events-none absolute inset-y-0 left-0 z-0 transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                indicator.visible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span className="absolute bottom-0.5 left-2 right-2 h-[2.5px] rounded-full bg-[var(--seal)]" />
            </span>

            {PRIMARY_NAV_LINKS.map((item) => {
              const isItemActive = activePrimaryRoute === item.to;
              const isSanctuaryPlaying = item.to === '/sanctuary' && hasAnyPlaying;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  ref={(el) => {
                    linkRefs.current[item.to] = el;
                  }}
                  aria-current={isItemActive ? 'page' : undefined}
                  aria-label={
                    isSanctuaryPlaying
                      ? `${item.label} — đang phát âm thanh`
                      : item.label
                  }
                  className={() =>
                    `relative z-10 inline-flex min-h-[38px] shrink-0 items-center justify-center whitespace-nowrap px-2.5 py-1.5 transition-colors duration-200 xl:px-3 ${
                      isItemActive
                        ? 'font-medium text-seal-text'
                        : 'font-normal text-ink-soft hover:text-ink'
                    }`
                  }
                >
                  <span>{item.label}</span>
                  {isSanctuaryPlaying && (
                    <span
                      aria-hidden="true"
                      className="animate-sanctuary-yellow-dot ml-1.5 inline-block h-2 w-2 shrink-0 rounded-full bg-[#EAB308] shadow-[0_0_6px_rgba(234,179,8,0.65)]"
                    />
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Utility Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!isKoiPondScreen && <GlobalSearchBar />}

          <RemindersQuickBell compact />

          {/* Nút Menu nằm ngay sau nút lịch, chứa Âm thanh, Giao diện, Riêng tư */}
          <div ref={menuContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={
                hasUpdateAvailable
                  ? 'Menu tiện ích — Riêng tư có phiên bản mới'
                  : 'Menu tiện ích'
              }
              title={
                hasUpdateAvailable
                  ? 'Menu · Có phiên bản mới'
                  : 'Menu'
              }
              className={`relative inline-flex min-h-[42px] min-w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-200 sm:min-h-[44px] sm:min-w-[44px] ${
                menuOpen
                  ? 'border border-sage/55 bg-white text-ink shadow-[0_6px_18px_-6px_rgba(43,42,38,0.2)] fresh:bg-white fresh:text-ink fresh:shadow-[0_6px_18px_-6px_rgba(15,28,46,0.16)] dark:bg-[#38352E] dark:text-[#EDE6D8]'
                  : 'zen-btn-glass text-ink-soft hover:text-ink'
              }`}
            >
              <MenuIcon className="h-4 w-4" aria-hidden="true" />
              {hasUpdateAvailable && (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#B91C1C] ring-2 ring-surface dark:bg-[#EF4444]"
                />
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Menu tiện ích"
                className="animate-view-enter zen-notification-surface absolute right-0 z-50 mt-2 w-[300px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border p-1.5 shadow-[0_18px_42px_-12px_rgba(43,42,38,0.26)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.68)]"
              >
                <div className="rounded-xl px-2.5 py-2 transition-colors hover:bg-paper/60 dark:hover:bg-white/[0.04]">
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={!narrationSettings.muted}
                    onClick={toggleMute}
                    className="flex min-h-[36px] w-full cursor-pointer items-center justify-between gap-2.5 text-left text-xs font-medium text-ink"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          narrationSettings.muted
                            ? 'border border-hairline bg-paper/75 text-ink-faint'
                            : 'zen-btn-glass-active'
                        }`}
                      >
                        {narrationSettings.muted ? (
                          <VolumeX className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                        )}
                      </span>
                      <span className="truncate">Âm thanh</span>
                    </span>
                    <span
                      className={`shrink-0 text-[11px] font-normal ${
                        narrationSettings.muted ? 'text-ink-faint' : 'text-sage-deep'
                      }`}
                    >
                      {narrationSettings.muted ? 'Đang tắt' : 'Đang bật'}
                    </span>
                  </button>

                  <div className="mt-2 flex items-center gap-2 pl-[42px] pr-0.5">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={masterVolume}
                      aria-label="Âm lượng âm thanh"
                      onChange={(e) => setMasterVolume(Number(e.target.value))}
                      className="zen-slider h-1.5 w-full cursor-pointer"
                    />
                    <span className="w-8 shrink-0 text-right font-mono-tabular text-[11px] text-ink-soft">
                      {Math.round(masterVolume * 100)}%
                    </span>
                  </div>

                  {hasActiveOrPausedSession && (
                    <div className="mt-2 space-y-2 border-t border-hairline/65 pt-2 pl-[42px]">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-[11px] text-ink-soft">
                          {hasAnyPlaying ? `Đang phát (${activeCount})` : 'Đang tạm dừng'}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          {hasAnyPlaying ? (
                            <button
                              type="button"
                              onClick={pauseAllForSession}
                              aria-label="Tạm dừng âm thanh Bình yên"
                              title="Tạm dừng"
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-hairline bg-surface px-2 text-[11px] font-medium text-ink transition-colors hover:border-sage/50"
                            >
                              <Pause className="h-3 w-3" strokeWidth={1.9} aria-hidden="true" />
                              <span>Tạm dừng</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={resumeSession}
                              aria-label="Tiếp tục phát âm thanh Bình yên"
                              title="Tiếp tục"
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-sage/45 bg-mist px-2 text-[11px] font-medium text-sage-deep transition-colors hover:bg-mist/80"
                            >
                              <Play className="h-3 w-3" strokeWidth={1.9} aria-hidden="true" />
                              <span>Tiếp tục</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSleepTimerOpen(false);
                              stopAll();
                            }}
                            aria-label="Dừng hẳn âm thanh Bình yên"
                            title="Dừng hẳn"
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-surface text-seal-text transition-colors hover:border-seal/45"
                          >
                            <Square className="h-3 w-3" strokeWidth={1.9} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSleepTimerOpen((prev) => !prev)}
                            aria-expanded={sleepTimerOpen}
                            aria-label={
                              sleepRemainingSec > 0
                                ? `Hẹn giờ tắt còn ${Math.ceil(sleepRemainingSec / 60)} phút`
                                : 'Hẹn giờ tắt'
                            }
                            title="Hẹn giờ tắt"
                            className={`inline-flex h-7 cursor-pointer items-center justify-center gap-0.5 rounded-lg border transition-colors ${
                              sleepRemainingSec > 0 ? 'px-1.5' : 'w-7'
                            } ${
                              sleepTimerOpen || sleepRemainingSec > 0
                                ? 'border-sage/45 bg-mist text-sage-deep'
                                : 'border-hairline bg-surface text-ink-soft hover:border-sage/45 hover:text-ink'
                            }`}
                          >
                            <Timer className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                            {sleepRemainingSec > 0 && (
                              <span className="font-mono-tabular text-[10px] font-medium leading-none">
                                {Math.ceil(sleepRemainingSec / 60)}&apos;
                              </span>
                            )}
                          </button>
                        </div>
                      </div>

                      {sleepTimerOpen && (
                        <div className="space-y-1.5 rounded-xl border border-hairline/75 bg-paper/65 p-2 dark:bg-white/[0.03]">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-medium text-ink-soft">Hẹn giờ tắt</span>
                            {sleepRemainingSec > 0 && (
                              <span className="font-mono-tabular font-medium text-sage-deep">
                                Còn {formatPracticeTime(sleepRemainingSec)}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-5 gap-1">
                            {[0, 5, 10, 15, 30].map((mins) => {
                              const selected = sleepMinutes === mins;
                              return (
                                <button
                                  key={mins}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => setSleepTimer(mins)}
                                  className={`inline-flex h-7 cursor-pointer items-center justify-center rounded-lg border text-[11px] font-medium transition-colors ${
                                    selected
                                      ? 'border-sage/50 bg-mist text-sage-deep'
                                      : 'border-hairline bg-surface text-ink-soft hover:border-sage/40 hover:text-ink'
                                  }`}
                                >
                                  {mins === 0 ? 'Tắt' : `${mins}p`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={cycleTheme}
                  aria-label={`Giao diện hiện tại: ${currentThemeLabel}. Chuyển sang ${nextThemeLabel}`}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-paper/80 dark:hover:bg-white/[0.06]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper/75 text-ink-soft">
                      {isDark ? (
                        <Moon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                      ) : isFresh ? (
                        <Droplets className="h-4 w-4 text-sage-deep" strokeWidth={1.65} aria-hidden="true" />
                      ) : (
                        <Sun className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                      )}
                    </span>
                    <span className="truncate">Giao diện</span>
                  </span>
                  <span className="shrink-0 text-[11px] font-normal text-ink-soft">
                    {currentThemeLabel}
                  </span>
                </button>

                <div className="rounded-xl px-2.5 py-2 transition-colors hover:bg-paper/60 dark:hover:bg-white/[0.04]">
                  <div className="flex min-h-[34px] items-center justify-between gap-2.5 text-xs font-medium text-ink">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          readingFocusMode === 'off'
                            ? 'border border-hairline bg-paper/75 text-ink-soft'
                            : 'zen-btn-glass-active'
                        }`}
                      >
                        <BookOpenText className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
                      </span>
                      <span className="truncate">Chế độ đọc sách</span>
                    </span>
                    <span
                      className={`shrink-0 text-[11px] font-normal ${
                        readingFocusMode === 'off' ? 'text-ink-faint' : 'text-sage-deep'
                      }`}
                    >
                      {currentReadingFocusLabel}
                    </span>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Chọn Chế độ đọc sách"
                    className="mt-2 grid grid-cols-3 gap-1 pl-[42px] pr-0.5"
                  >
                    {READING_FOCUS_OPTIONS.map((option) => {
                      const selected = readingFocusMode === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          onClick={() => {
                            setReadingFocusMode(option.value);
                            if (option.value === 'hide' && isDeepReadingContext) {
                              setMenuOpen(false);
                            }
                          }}
                          className={`inline-flex min-h-[32px] cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border px-1.5 text-[11px] font-medium transition-colors ${
                            selected
                              ? 'border-sage/55 bg-mist text-sage-deep'
                              : 'border-hairline bg-surface text-ink-soft hover:border-sage/40 hover:text-ink'
                          }`}
                        >
                          {option.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-1.5 pl-[42px] text-[10.5px] leading-snug text-ink-faint">
                    {isDeepReadingContext
                      ? effectiveReadingFocus === 'off'
                        ? 'Làm mờ hoặc ẩn điều hướng khi đọc.'
                        : 'Đang áp dụng cho trang đọc sâu này.'
                      : 'Tự áp dụng khi mở trang đọc sâu.'}
                  </p>
                </div>

                <div
                  aria-hidden="true"
                  className="mx-2 my-1 border-t border-hairline/75"
                />

                <Link
                  to="/privacy"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  aria-label={
                    hasUpdateAvailable
                      ? 'Riêng tư và Cài đặt — Có phiên bản mới'
                      : 'Riêng tư và Cài đặt'
                  }
                  className="flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-paper/80 dark:hover:bg-white/[0.06]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper/75 text-sage-deep">
                      <Settings2 className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
                    </span>
                    <span className="truncate">{VI_COPY.nav.privacy}</span>
                  </span>
                  {hasUpdateAvailable && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                      <span>Bản mới</span>
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full bg-[#B91C1C] dark:bg-[#EF4444]"
                      />
                    </span>
                  )}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export const TabletSidebarNavigation: React.FC = () => {
  const location = useLocation();
  const { hasAnyPlaying } = useSanctuaryAudio();
  const { isNavDimmed } = useReadingFocus();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(TABLET_SIDEBAR_STORAGE_KEY) === '1';
  });

  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState<{
    top: number;
    height: number;
    visible: boolean;
  }>({ top: 0, height: 0, visible: false });

  const activeRoute =
    location.pathname === '/' ? '/' : resolvePrimaryNavRoute(location.pathname);

  const updateIndicator = useCallback(() => {
    const activeEl = activeRoute ? linkRefs.current[activeRoute] : null;
    if (!activeEl || activeEl.offsetHeight === 0) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const nextTop = activeEl.offsetTop;
    const nextHeight = activeEl.offsetHeight;
    setIndicator((prev) => {
      if (prev.visible && prev.top === nextTop && prev.height === nextHeight) {
        return prev;
      }
      return { top: nextTop, height: nextHeight, visible: true };
    });
  }, [activeRoute]);

  useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator, collapsed]);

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

  const [shareCopied, setShareCopied] = useState(false);
  const shareResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current);
      }
    };
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(TABLET_SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
    }
  };

  const handleSidebarShare = async () => {
    const result = await shareAppLink();
    if (result.outcome === 'copied') {
      setShareCopied(true);
      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current);
      }
      shareResetTimerRef.current = window.setTimeout(() => {
        setShareCopied(false);
        shareResetTimerRef.current = null;
      }, 2200);
    }
  };

  return (
    <aside
      aria-label="Thanh điều hướng bên máy tính bảng"
      className={`sticky top-16 z-20 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col border-r border-hairline bg-surface/82 backdrop-blur-md transition-[width,opacity] duration-300 md:flex lg:hidden ${
        collapsed ? 'w-[74px]' : 'w-[216px]'
      } ${
        isNavDimmed ? 'opacity-20 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
      }`}
    >
      {/* Header nhỏ gọn với nút thu gọn / mở rộng */}
      <div
        className={`flex items-center border-b border-hairline/70 px-3 py-3 ${
          collapsed ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        {!collapsed && (
          <span className="truncate pl-1.5 text-xs font-medium tracking-wide text-ink-faint">
            Không gian
          </span>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
          title={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-paper/75 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Danh sách điều hướng với vạch đỏ son */}
      <nav
        ref={navRef}
        aria-label="Điều hướng chính trên máy tính bảng"
        className="zen-scrollbar relative flex flex-1 flex-col gap-1 overflow-y-auto px-2.5 pb-16 pt-3"
      >
        <span
          aria-hidden="true"
          style={{
            height: `${indicator.height}px`,
            transform: `translate3d(0, ${indicator.top}px, 0)`,
          }}
          className={`pointer-events-none absolute inset-x-2.5 top-0 z-0 transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            indicator.visible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span
            className={`absolute bottom-0.5 h-[2.5px] rounded-full bg-[var(--seal)] ${
              collapsed ? 'left-2.5 right-2.5' : 'left-3.5 right-3.5'
            }`}
          />
        </span>

        {/* Trang chủ */}
        <NavLink
          to="/"
          ref={(el) => {
            linkRefs.current['/'] = el;
          }}
          aria-current={activeRoute === '/' ? 'page' : undefined}
          title={collapsed ? VI_COPY.nav.home : undefined}
          aria-label={VI_COPY.nav.home}
          className={() =>
            `relative z-10 flex min-h-[44px] items-center transition-colors duration-200 ${
              collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3.5 py-2.5'
            } ${
              activeRoute === '/'
                ? 'font-medium text-seal-text'
                : 'font-normal text-ink-soft hover:text-ink'
            }`
          }
        >
          <HomeIcon
            className="h-[18px] w-[18px] shrink-0"
            aria-hidden="true"
          />
          {!collapsed && (
            <span className="truncate text-[13.5px] leading-none">{VI_COPY.nav.home}</span>
          )}
        </NavLink>

        <div aria-hidden="true" className="mx-2 my-1.5 border-t border-hairline/75" />

        {/* 5 mục chính: Vườn Tâm, Đồng hành, Thực tập, Bình yên, Nhắc lịch */}
        {PRIMARY_NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const isItemActive = activeRoute === item.to;
          const isSanctuaryPlaying = item.to === '/sanctuary' && hasAnyPlaying;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              ref={(el) => {
                linkRefs.current[item.to] = el;
              }}
              aria-current={isItemActive ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              aria-label={
                isSanctuaryPlaying
                  ? `${item.label} — đang phát âm thanh`
                  : item.label
              }
              className={() =>
                `relative z-10 flex min-h-[44px] items-center transition-colors duration-200 ${
                  collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3.5 py-2.5'
                } ${
                  isItemActive
                    ? 'font-medium text-seal-text'
                    : 'font-normal text-ink-soft hover:text-ink'
                }`
              }
            >
              <span className="relative inline-flex shrink-0">
                <Icon
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={isItemActive ? 1.85 : 1.55}
                  aria-hidden="true"
                />
                {collapsed && isSanctuaryPlaying && (
                  <span
                    aria-hidden="true"
                    className="animate-sanctuary-yellow-dot absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#EAB308] shadow-[0_0_5px_rgba(234,179,8,0.65)]"
                  />
                )}
              </span>
              {!collapsed && (
                <>
                  <span className="truncate text-[13.5px] leading-none">{item.label}</span>
                  {isSanctuaryPlaying && (
                    <span
                      aria-hidden="true"
                      className="animate-sanctuary-yellow-dot ml-auto h-2 w-2 shrink-0 rounded-full bg-[#EAB308] shadow-[0_0_6px_rgba(234,179,8,0.65)]"
                    />
                  )}
                </>
              )}
            </NavLink>
          );
        })}

        <div aria-hidden="true" className="mx-2 my-1.5 border-t border-hairline/75" />

        {/* Nút Share nằm vị trí cuối cùng của thanh sidebar */}
        <button
          type="button"
          onClick={() => void handleSidebarShare()}
          title={collapsed ? (shareCopied ? 'Đã sao chép link' : 'Share') : undefined}
          aria-label="Chia sẻ liên kết ứng dụng AN TÂM"
          className={`relative z-10 flex min-h-[44px] w-full cursor-pointer items-center transition-colors duration-200 ${
            collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3.5 py-2.5'
          } ${
            shareCopied
              ? 'font-medium text-sage-deep'
              : 'font-normal text-ink-soft hover:text-ink'
          }`}
        >
          {shareCopied ? (
            <Check
              className="h-[18px] w-[18px] shrink-0 text-sage-deep"
              strokeWidth={1.85}
              aria-hidden="true"
            />
          ) : (
            <Share2
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={1.55}
              aria-hidden="true"
            />
          )}
          {!collapsed && (
            <span className="truncate text-[13.5px] leading-none">
              {shareCopied ? 'Đã chép link' : 'Share'}
            </span>
          )}
        </button>
      </nav>
    </aside>
  );
};

export const MobileBottomNavigation: React.FC = () => {
  const location = useLocation();
  const { hasAnyPlaying } = useSanctuaryAudio();
  const { isNavDimmed } = useReadingFocus();

  return (
    <nav
      aria-label="Thanh điều hướng di động"
      className={`fixed bottom-0 left-0 right-0 z-30 border-t border-hairline bg-surface/94 backdrop-blur-xl pb-safe transition-opacity duration-300 md:hidden ${
        isNavDimmed ? 'opacity-20 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
      }`}
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-6 items-center gap-0.5 px-1.5">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const activePrimary = resolvePrimaryNavRoute(location.pathname);
          const active =
            tab.to === '/'
              ? location.pathname === '/'
              : activePrimary === tab.to;
          const isSanctuaryPlaying = tab.to === '/sanctuary' && hasAnyPlaying;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              aria-label={
                isSanctuaryPlaying
                  ? `${tab.label} — đang phát âm thanh`
                  : undefined
              }
              className={`relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 transition-all duration-200 ${
                active
                  ? 'bg-white font-medium text-seal-text shadow-[0_3px_10px_-3px_rgba(43,42,38,0.14)] fresh:bg-white fresh:shadow-[0_3px_10px_-3px_rgba(15,28,46,0.12)] dark:bg-[#35322B] dark:shadow-[0_3px_10px_-3px_rgba(0,0,0,0.4)]'
                  : 'text-ink-faint hover:text-ink-soft'
              }`}
            >
              <span className="relative inline-flex shrink-0">
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 1.85 : 1.5} aria-hidden="true" />
                {isSanctuaryPlaying && (
                  <span
                    aria-hidden="true"
                    className="animate-sanctuary-yellow-dot absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-[#EAB308] shadow-[0_0_5px_rgba(234,179,8,0.65)]"
                  />
                )}
              </span>
              <span className="max-w-full truncate text-center text-[10px] leading-none tracking-tight">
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

