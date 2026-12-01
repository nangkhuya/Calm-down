import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, ChevronUp, Pause, Play, Sparkles, Square, Timer, Volume2 } from 'lucide-react';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  SanctuaryAudioEngine,
  type TrackRuntimeState,
} from '../../services/audio/sanctuaryEngine.ts';
import {
  getRainShadeConfig,
  RAIN_SHADES,
  type RainShadeId,
} from '../../services/audio/rainLayers.ts';
import {
  BAMBOO_SHADES,
  getBambooShadeConfig,
  type BambooShadeId,
} from '../../services/audio/bambooLayers.ts';
import { formatPracticeTime } from '../mindful-practice/practiceEngine.ts';
import { resolveAssetSrc } from '../../utils/standaloneAssets.ts';

const KoiPondView = lazy(() => import('./koi-pond/KoiPondView.tsx'));

const SLEEP_TIMER_OPTIONS = [0, 5, 10, 15, 30];

export const SanctuaryPage: React.FC = () => {
  const { preferences, updatePreferences } = usePreferences();
  const { settings: narrationSettings } = useNarrationSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const engineRef = useRef<SanctuaryAudioEngine | null>(null);

  const tabParam = searchParams.get('tab');
  const trackParam = searchParams.get('track');
  const rainShadeParam = searchParams.get('rainShade') as RainShadeId | null;
  const bambooShadeParam = searchParams.get('bambooShade') as BambooShadeId | null;

  const [sanctuaryTab, setSanctuaryTab] = useState<'sounds' | 'koi'>(() =>
    tabParam === 'koi' ? 'koi' : 'sounds'
  );
  const [trackStates, setTrackStates] = useState<Record<string, TrackRuntimeState>>({});
  const [masterVolume, setMasterVolume] = useState(preferences.masterVolume);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [expandedTracks, setExpandedTracks] = useState<Record<string, boolean>>({});
  const [activeUtilityPanel, setActiveUtilityPanel] = useState<'volume' | 'timer' | null>(null);
  const utilityInnerRef = useRef<HTMLDivElement | null>(null);
  const [utilityDrawerHeight, setUtilityDrawerHeight] = useState(0);
  const [selectedRainShade, setSelectedRainShade] = useState<RainShadeId>(() =>
    rainShadeParam && RAIN_SHADES.some((s) => s.id === rainShadeParam) ? rainShadeParam : 'mix'
  );
  const [rainMenuOpen, setRainMenuOpen] = useState(false);
  const rainMenuRef = useRef<HTMLDivElement | null>(null);
  const rainHoverAtRef = useRef(0);
  const [selectedBambooShade, setSelectedBambooShade] = useState<BambooShadeId>(() =>
    bambooShadeParam && BAMBOO_SHADES.some((s) => s.id === bambooShadeParam)
      ? bambooShadeParam
      : 'default'
  );
  const [bambooMenuOpen, setBambooMenuOpen] = useState(false);
  const bambooMenuRef = useRef<HTMLDivElement | null>(null);
  const bambooHoverAtRef = useRef(0);

  useEffect(() => {
    if (tabParam === 'koi') {
      setSanctuaryTab('koi');
    } else if (tabParam === 'sounds') {
      setSanctuaryTab('sounds');
    }
  }, [tabParam]);

  useEffect(() => {
    if (rainShadeParam && RAIN_SHADES.some((s) => s.id === rainShadeParam)) {
      setSelectedRainShade(rainShadeParam);
      const cfg = getRainShadeConfig(rainShadeParam);
      void engineRef.current?.setChannelSource('rain', cfg.audioSrc);
    }
  }, [rainShadeParam]);

  useEffect(() => {
    if (bambooShadeParam && BAMBOO_SHADES.some((s) => s.id === bambooShadeParam)) {
      setSelectedBambooShade(bambooShadeParam);
      const cfg = getBambooShadeConfig(bambooShadeParam);
      void engineRef.current?.setChannelSource('bamboo-night', cfg.audioSrc);
    }
  }, [bambooShadeParam]);

  useEffect(() => {
    if (!trackParam || sanctuaryTab !== 'sounds') return;
    const el = document.getElementById(`sanctuary-track-${trackParam}`);
    if (el) {
      el.scrollIntoView({
        behavior: preferences.reducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  }, [trackParam, sanctuaryTab, preferences.reducedMotion]);

  useEffect(() => {
    const engine = new SanctuaryAudioEngine(VI_COPY.sanctuary.tracks, preferences.masterVolume);
    engineRef.current = engine;
    engine.setListener(() => {
      setTrackStates(engine.getTrackStates());
    });
    setTrackStates(engine.getTrackStates());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Initialize engine once on mount; master volume syncs via handleMasterVolume
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (narrationSettings.muted) {
      engineRef.current?.stopAllWithFade();
    }
  }, [narrationSettings.muted]);

  useEffect(() => {
    if (sleepRemainingSec <= 0) return;

    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          engineRef.current?.stopAllWithFade();
          setSleepMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [sleepRemainingSec]);

  const handleToggleTrack = (id: string) => {
    void engineRef.current?.toggleTrack(id);
  };

  const handleTrackVolume = (id: string, val: number) => {
    engineRef.current?.setTrackVolume(id, val);
  };

  const handleMasterVolume = (val: number) => {
    setMasterVolume(val);
    engineRef.current?.setMasterVolume(val);
    void updatePreferences({ masterVolume: val });
  };

  const handleSelectSleepTimer = (minutes: number) => {
    setSleepMinutes(minutes);
    setSleepRemainingSec(minutes * 60);
  };

  const handleStopAll = () => {
    engineRef.current?.stopAllWithFade();
    setSleepMinutes(0);
    setSleepRemainingSec(0);
  };

  useEffect(() => {
    if (!rainMenuOpen && !bambooMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rainMenuOpen && rainMenuRef.current && !rainMenuRef.current.contains(target)) {
        setRainMenuOpen(false);
      }
      if (bambooMenuOpen && bambooMenuRef.current && !bambooMenuRef.current.contains(target)) {
        setBambooMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRainMenuOpen(false);
        setBambooMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [rainMenuOpen, bambooMenuOpen]);

  const handleSelectRainShade = (shadeId: RainShadeId) => {
    setSelectedRainShade(shadeId);
    rainHoverAtRef.current = 0;
    setRainMenuOpen(false);
    const cfg = getRainShadeConfig(shadeId);
    void engineRef.current?.setChannelSource('rain', cfg.audioSrc);
  };

  const handleSelectBambooShade = (shadeId: BambooShadeId) => {
    setSelectedBambooShade(shadeId);
    bambooHoverAtRef.current = 0;
    setBambooMenuOpen(false);
    const cfg = getBambooShadeConfig(shadeId);
    void engineRef.current?.setChannelSource('bamboo-night', cfg.audioSrc);
  };

  const toggleTrackExpanded = (id: string) => {
    setExpandedTracks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const collapseTrack = (id: string) => {
    setExpandedTracks((prev) => ({ ...prev, [id]: false }));
  };

  const toggleUtilityPanel = (panel: 'volume' | 'timer') => {
    setActiveUtilityPanel((prev) => (prev === panel ? null : panel));
  };

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useLayoutEffect(() => {
    const el = utilityInnerRef.current;
    if (!activeUtilityPanel || !el) {
      setUtilityDrawerHeight(0);
      return;
    }

    const updateHeight = () => {
      setUtilityDrawerHeight(el.scrollHeight);
    };

    updateHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeUtilityPanel, sleepRemainingSec, sleepMinutes]);

  const activeCount = Object.values(trackStates).filter((s) => s.status === 'playing').length;
  const anyAudioLoadingOrPlaying = Object.values(trackStates).some(
    (s) => s.status === 'playing' || s.status === 'loading'
  );
  useMindfulnessBellDeferral('sanctuary-audio', anyAudioLoadingOrPlaying || sleepRemainingSec > 0);
  const activeRainShade = getRainShadeConfig(selectedRainShade);
  const activeBambooShade = getBambooShadeConfig(selectedBambooShade);

  return (
    <div className="animate-view-enter space-y-7 sm:space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-serif-zen text-[2rem] font-medium text-ink sm:text-4xl">
            {VI_COPY.sanctuary.title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft sm:mt-2 sm:text-base">
            {VI_COPY.sanctuary.subtitle}
          </p>
        </div>

        {/* Switch between Soundscape Mixer and Lazy-loaded Hồ Koi */}
        <div
          role="tablist"
          aria-label="Không gian Bình yên"
          className="zen-btn-glass grid w-full grid-cols-2 items-center gap-1 p-1 sm:inline-flex sm:w-fit"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sanctuaryTab === 'sounds'}
            onClick={() => {
              setSanctuaryTab('sounds');
              setSearchParams({ tab: 'sounds' });
            }}
            className={`min-h-[42px] whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-[40px] sm:px-4 ${
              sanctuaryTab === 'sounds'
                ? 'zen-btn-glass-active'
                : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
            }`}
          >
            Âm thanh tĩnh lặng
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sanctuaryTab === 'koi'}
            onClick={() => {
              setSanctuaryTab('koi');
              setSearchParams({ tab: 'koi' });
            }}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-[40px] sm:px-4 ${
              sanctuaryTab === 'koi'
                ? 'zen-btn-glass-active'
                : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>Hồ Koi</span>
          </button>
        </div>
      </header>

      {sanctuaryTab === 'koi' && (
        <Suspense
          fallback={
            <div
              role="status"
              className="fixed inset-0 z-[35] flex items-center justify-center bg-paper text-ink"
            >
              <div className="space-y-2 text-center">
                <p className="font-serif-zen text-2xl">Đang mở Hồ Koi...</p>
                <p className="text-xs text-ink-soft">Một khoảng lặng đang hiện ra</p>
              </div>
            </div>
          }
        >
          <KoiPondView
            onClose={() => {
              setSanctuaryTab('sounds');
              setSearchParams({ tab: 'sounds' });
            }}
          />
        </Suspense>
      )}

      {/* Master Volume & Sleep Timer Bar (Responsive across Mobile / Tablet / Desktop) */}
      <section
        aria-label="Điều khiển chung và hẹn giờ tắt"
        className="zen-card p-3.5 sm:px-5 sm:py-4 lg:px-6"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="grid w-full grid-cols-2 gap-2 sm:inline-flex sm:w-auto sm:flex-nowrap sm:items-center sm:gap-2.5 lg:gap-3">
            <button
              type="button"
              onClick={() => toggleUtilityPanel('volume')}
              aria-expanded={activeUtilityPanel === 'volume'}
              aria-controls="sanctuary-utility-drawer"
              className={`inline-flex min-h-[42px] min-w-0 items-center justify-between gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-[40px] sm:min-w-[154px] sm:gap-2.5 sm:px-4 ${
                activeUtilityPanel === 'volume'
                  ? 'zen-btn-glass-active'
                  : 'zen-btn-glass text-ink-soft hover:text-ink'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                <span className="truncate">Âm lượng</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 sm:gap-1.5">
                <span className="font-mono-tabular text-[11px] opacity-75">
                  {Math.round(masterVolume * 100)}%
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    activeUtilityPanel === 'volume' ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleUtilityPanel('timer')}
              aria-expanded={activeUtilityPanel === 'timer'}
              aria-controls="sanctuary-utility-drawer"
              className={`inline-flex min-h-[42px] min-w-0 items-center justify-between gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-[40px] sm:min-w-[146px] sm:gap-2.5 sm:px-4 ${
                activeUtilityPanel === 'timer'
                  ? 'zen-btn-glass-active'
                  : 'zen-btn-glass text-ink-soft hover:text-ink'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Timer className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                <span className="truncate">Hẹn giờ</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 sm:gap-1.5">
                {sleepRemainingSec > 0 && (
                  <span className="font-mono-tabular text-[11px] text-sage-deep">
                    {formatPracticeTime(sleepRemainingSec)}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    activeUtilityPanel === 'timer' ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </span>
            </button>
          </div>

          {activeCount > 0 && (
            <div className="flex w-full items-center justify-between gap-2.5 sm:w-auto sm:justify-end">
              <span className="hidden text-xs text-ink-soft md:inline">
                Đang phát {activeCount} âm thanh
              </span>
              <button
                type="button"
                onClick={handleStopAll}
                className="zen-btn-secondary !min-h-[40px] w-full justify-center whitespace-nowrap px-3.5 py-1 text-xs sm:w-auto"
              >
                <Square className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                <span>Dừng tất cả</span>
              </button>
            </div>
          )}
        </div>

        <motion.div
          id="sanctuary-utility-drawer"
          initial={false}
          animate={{
            height: activeUtilityPanel ? utilityDrawerHeight : 0,
            opacity: activeUtilityPanel ? 1 : 0,
          }}
          transition={{
            duration: prefersReduced ? 0 : 0.28,
            ease: [0.22, 1, 0.36, 1],
          }}
          aria-hidden={activeUtilityPanel === null}
          className={`overflow-hidden ${
            activeUtilityPanel === null ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <div ref={utilityInnerRef} className="pt-3.5">
            <div className="relative border-t border-hairline/80 pt-3.5">
              <AnimatePresence mode="popLayout" initial={false}>
                {activeUtilityPanel === 'volume' && (
                  <motion.div
                    key="volume-panel"
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: prefersReduced ? 0 : 0.24,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="w-full"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 lg:max-w-2xl">
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-soft sm:shrink-0">
                        <label htmlFor="master-volume-slider" className="whitespace-nowrap font-medium text-ink">
                          Âm lượng tổng
                        </label>
                        <span className="font-mono-tabular whitespace-nowrap sm:hidden">
                          {Math.round(masterVolume * 100)}%
                        </span>
                      </div>
                      <input
                        id="master-volume-slider"
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={masterVolume}
                        onChange={(e) => handleMasterVolume(Number(e.target.value))}
                        className="zen-slider w-full sm:flex-1"
                      />
                      <span className="hidden w-10 shrink-0 text-right font-mono-tabular text-xs text-ink-soft sm:inline">
                        {Math.round(masterVolume * 100)}%
                      </span>
                    </div>
                  </motion.div>
                )}

                {activeUtilityPanel === 'timer' && (
                  <motion.div
                    key="timer-panel"
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: prefersReduced ? 0 : 0.24,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                          <Timer className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                          <span>Hẹn giờ tắt:</span>
                        </span>
                        {sleepRemainingSec > 0 && (
                          <span className="font-mono-tabular text-xs font-medium text-sage-deep sm:hidden">
                            Còn {formatPracticeTime(sleepRemainingSec)}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
                        {SLEEP_TIMER_OPTIONS.map((mins) => {
                          const selected = sleepMinutes === mins;
                          return (
                            <button
                              key={mins}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => handleSelectSleepTimer(mins)}
                              className={`min-h-[40px] justify-center px-2 py-1 text-xs font-medium sm:px-3.5 ${
                                selected ? 'zen-btn-glass-active' : 'zen-btn-glass'
                              }`}
                            >
                              {selected && (
                                <span className="hidden h-1.5 w-1.5 rounded-full bg-current opacity-70 sm:inline-block" aria-hidden="true" />
                              )}
                              <span>{mins === 0 ? 'Tắt' : `${mins}p`}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {sleepRemainingSec > 0 && (
                      <span className="hidden font-mono-tabular text-xs font-medium text-sage-deep sm:inline">
                        Còn {formatPracticeTime(sleepRemainingSec)}
                      </span>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Four Soundscape Cards (Frosted Glass Player Aesthetic) */}
      <section className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 sm:gap-6">
        {VI_COPY.sanctuary.tracks.map((track) => {
          const state = trackStates[track.id] || { status: 'idle', volume: 0.7 };
          const isPlaying = state.status === 'playing';
          const isLoading = state.status === 'loading';
          const hasError = state.status === 'error';
          const imgFailed = brokenImages[track.id];
          const isExpanded = Boolean(expandedTracks[track.id]);

          const isRainCard = track.id === 'rain';
          const isBambooCard = track.id === 'bamboo-night';
          const isMenuOpen =
            isExpanded && ((isRainCard && rainMenuOpen) || (isBambooCard && bambooMenuOpen));
          const displaySubtitle = isRainCard
            ? activeRainShade.description
            : isBambooCard
              ? activeBambooShade.description
              : track.subtitle;
          const displayCredit = isRainCard
            ? activeRainShade.credit
            : isBambooCard
              ? activeBambooShade.credit
              : track.credit;

          return (
            <article
              key={track.id}
              id={`sanctuary-track-${track.id}`}
              className={`relative flex flex-col rounded-[24px] border border-white/75 bg-[linear-gradient(155deg,rgba(255,253,248,0.74)_0%,rgba(232,222,207,0.50)_55%,rgba(218,207,190,0.46)_100%)] p-4 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.88),0_20px_44px_-16px_rgba(70,56,38,0.22)] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 fresh:border-white/85 fresh:bg-[linear-gradient(155deg,rgba(255,255,255,0.88)_0%,rgba(233,242,249,0.70)_55%,rgba(218,232,243,0.62)_100%)] fresh:shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.96),0_20px_44px_-16px_rgba(15,28,46,0.14)] dark:border-white/15 dark:bg-[linear-gradient(155deg,rgba(56,53,46,0.76)_0%,rgba(34,32,27,0.78)_100%)] dark:shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.16),0_20px_44px_-16px_rgba(0,0,0,0.55)] sm:rounded-[30px] sm:p-6 ${
                isPlaying || trackParam === track.id ? 'ring-1 ring-sage/45 dark:ring-sage/40' : ''
              } ${isMenuOpen ? 'z-30' : 'z-0'}`}
            >
              {/* Subtle frosted glass ambient aura & diagonal specular sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[30px]"
              >
                {!imgFailed && (
                  <img
                    src={resolveAssetSrc(track.imageSrc)}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full scale-125 object-cover opacity-[0.15] blur-2xl dark:opacity-[0.18]"
                  />
                )}
                <div className="absolute inset-0 bg-[linear-gradient(130deg,rgba(255,255,255,0.34)_0%,transparent_44%,rgba(255,255,255,0.10)_100%)] dark:bg-[linear-gradient(130deg,rgba(255,255,255,0.08)_0%,transparent_45%)]" />
              </div>

              {/* Minimal top glass bar indicator */}
              <div
                aria-hidden="true"
                className="relative z-10 mx-auto mb-4 h-1 w-9 rounded-full bg-ink/15 dark:bg-white/20"
              />

              {/* Framed Cream Mat with Oval Artwork Cutout + Bottom-Right Play Button */}
              <div className="relative z-10 mx-auto w-full max-w-[248px] rounded-[18px] bg-[#EFE3CF] px-4 py-3.5 shadow-[0_14px_30px_-10px_rgba(48,38,24,0.28)] fresh:bg-[#E2ECF4] fresh:shadow-[0_14px_30px_-10px_rgba(15,28,46,0.18)] dark:bg-[#2C2922] dark:shadow-[0_14px_30px_-10px_rgba(0,0,0,0.55)] sm:max-w-[270px] sm:px-5 sm:py-4">
                <p className="text-center font-serif-zen text-[10px] uppercase tracking-[0.22em] text-[#4B4337]/80 fresh:text-[#334155]/85 dark:text-[#D9D0C1]/75">
                  An Tâm
                </p>

                <div className="relative mx-auto mt-2.5 aspect-[4/4.8] w-[76%] overflow-hidden rounded-full bg-[var(--media-bg)] shadow-[inset_0_4px_12px_rgba(0,0,0,0.28)] ring-1 ring-black/10 dark:ring-white/10">
                  {!imgFailed ? (
                    <img
                      src={resolveAssetSrc(track.imageSrc)}
                      alt={track.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [track.id]: true }))
                      }
                      className={`h-full w-full object-cover transition-transform duration-700 ${
                        isPlaying ? 'scale-[1.04]' : 'scale-100'
                      }`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--media-bg-from)] to-[var(--media-bg)] p-4 text-center text-[var(--media-ink)]">
                      <span className="font-serif-zen text-lg">{track.title}</span>
                    </div>
                  )}
                </div>

                <p className="mt-2.5 text-center font-serif-zen text-[10px] tracking-[0.05em] text-[#4B4337]/75 fresh:text-[#334155]/80 dark:text-[#D9D0C1]/70">
                  Âm thanh tĩnh lặng
                </p>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleToggleTrack(track.id)}
                  aria-label={isPlaying ? `Tạm dừng ${track.title}` : `Phát ${track.title}`}
                  className="absolute bottom-2.5 right-2.5 flex h-11 w-11 items-center justify-center rounded-full border border-[#8CB396]/60 bg-[linear-gradient(155deg,#DCEEE0_0%,#B7D7BF_100%)] text-[#213626] shadow-[0_6px_16px_-4px_rgba(68,98,76,0.32),inset_0_1px_1.5px_rgba(255,255,255,0.88)] transition-all duration-200 hover:scale-[1.06] hover:bg-[linear-gradient(155deg,#E5F3E8_0%,#C3E0C9_100%)] active:scale-[0.96] disabled:opacity-60 fresh:border-[#7EAAB8]/60 fresh:bg-[linear-gradient(155deg,#E3F1F8_0%,#BDDAE8_100%)] fresh:text-[#0F2130] fresh:hover:bg-[linear-gradient(155deg,#ECF6FB_0%,#CBE3EE_100%)] dark:border-[#9EC4A7]/45 dark:bg-[linear-gradient(155deg,#9BC4A6_0%,#79A685_100%)] dark:text-[#152018]"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-0.5" strokeWidth={1.9} aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Lower Glass Player Controls (Collapsible behind title arrow, collapsed by default) */}
              <div className="relative z-10 mt-4 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => toggleTrackExpanded(track.id)}
                  aria-expanded={isExpanded}
                  aria-controls={`sanctuary-track-panel-${track.id}`}
                  className="flex w-full cursor-pointer items-center gap-2.5 text-left"
                >
                  <h2 className="font-serif-zen text-xl font-medium leading-tight text-ink sm:text-[1.375rem]">
                    {track.title}
                  </h2>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper/80 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink">
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {!isExpanded && hasError && (
                  <p role="alert" className="text-xs text-seal-text">
                    {state.errorMessage || 'Không thể phát âm thanh này.'}
                  </p>
                )}

                {isExpanded && (
                  <div
                    id={`sanctuary-track-panel-${track.id}`}
                    className="space-y-3.5 border-t border-hairline/75 pt-3.5"
                  >
                    <p className="text-xs leading-relaxed text-ink-soft">{displaySubtitle}</p>

                    <div>
                      <div className="flex items-center justify-between text-xs text-ink-soft">
                        <label htmlFor={`volume-${track.id}`}>Âm lượng riêng</label>
                        <span className="font-mono-tabular">
                          {isPlaying ? 'Đang phát' : isLoading ? 'Đang tải...' : 'Đã dừng'} ·{' '}
                          {Math.round(state.volume * 100)}%
                        </span>
                      </div>
                      <input
                        id={`volume-${track.id}`}
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={state.volume}
                        onChange={(e) => handleTrackVolume(track.id, Number(e.target.value))}
                        className="zen-slider mt-1.5 w-full"
                      />
                    </div>

                    {isRainCard && (
                      <div
                        ref={rainMenuRef}
                        onMouseEnter={() => {
                          rainHoverAtRef.current = Date.now();
                          setRainMenuOpen(true);
                        }}
                        onMouseLeave={() => {
                          rainHoverAtRef.current = 0;
                          setRainMenuOpen(false);
                        }}
                        className="relative border-t border-hairline pt-3"
                      >
                        <button
                          type="button"
                          aria-expanded={rainMenuOpen}
                          aria-haspopup="listbox"
                          aria-controls="rain-shade-menu"
                          onClick={() => {
                            setRainMenuOpen((prev) => {
                              if (prev && Date.now() - rainHoverAtRef.current < 450) {
                                return true;
                              }
                              return !prev;
                            });
                          }}
                          className="zen-btn-glass min-h-[44px] w-full !justify-between !rounded-2xl px-3.5 py-2 text-left text-xs"
                        >
                          <span className="shrink-0 text-ink-soft">Sắc thái mưa</span>
                          <span className="inline-flex min-w-0 items-center justify-end gap-1.5 text-right font-medium text-sage-deep">
                            <span className="truncate">{activeRainShade.label}</span>
                            <ChevronDown
                              strokeWidth={1.5}
                              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                                rainMenuOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                        </button>

                        {rainMenuOpen && (
                          <div
                            id="rain-shade-menu"
                            role="listbox"
                            aria-label="Chọn sắc thái Mưa bên hiên"
                            className="absolute left-0 right-0 top-full z-20 pt-1.5"
                          >
                            <div className="zen-card-sm space-y-1 p-1.5 shadow-lg">
                              {RAIN_SHADES.map((shade) => {
                                const active = selectedRainShade === shade.id;
                                return (
                                  <button
                                    key={shade.id}
                                    type="button"
                                    role="option"
                                    aria-selected={active}
                                    onClick={() => handleSelectRainShade(shade.id)}
                                    className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                                      active
                                        ? 'bg-mist font-medium text-ink'
                                        : 'text-ink hover:bg-mist/50'
                                    }`}
                                  >
                                    <span>{shade.label}</span>
                                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-leaf" strokeWidth={1.75} aria-hidden="true" />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {isBambooCard && (
                      <div
                        ref={bambooMenuRef}
                        onMouseEnter={() => {
                          bambooHoverAtRef.current = Date.now();
                          setBambooMenuOpen(true);
                        }}
                        onMouseLeave={() => {
                          bambooHoverAtRef.current = 0;
                          setBambooMenuOpen(false);
                        }}
                        className="relative border-t border-hairline pt-3"
                      >
                        <button
                          type="button"
                          aria-expanded={bambooMenuOpen}
                          aria-haspopup="listbox"
                          aria-controls="bamboo-shade-menu"
                          onClick={() => {
                            setBambooMenuOpen((prev) => {
                              if (prev && Date.now() - bambooHoverAtRef.current < 450) {
                                return true;
                              }
                              return !prev;
                            });
                          }}
                          className="zen-btn-glass min-h-[44px] w-full !justify-between !rounded-2xl px-3.5 py-2 text-left text-xs"
                        >
                          <span className="shrink-0 text-ink-soft">Sắc thái rừng trúc</span>
                          <span className="inline-flex min-w-0 items-center justify-end gap-1.5 text-right font-medium text-sage-deep">
                            <span className="truncate">{activeBambooShade.label}</span>
                            <ChevronDown
                              strokeWidth={1.5}
                              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                                bambooMenuOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                        </button>

                        {bambooMenuOpen && (
                          <div
                            id="bamboo-shade-menu"
                            role="listbox"
                            aria-label="Chọn sắc thái Rừng trúc đêm"
                            className="absolute left-0 right-0 top-full z-20 pt-1.5"
                          >
                            <div className="zen-card-sm space-y-1 p-1.5 shadow-lg">
                              {BAMBOO_SHADES.map((shade) => {
                                const active = selectedBambooShade === shade.id;
                                return (
                                  <button
                                    key={shade.id}
                                    type="button"
                                    role="option"
                                    aria-selected={active}
                                    onClick={() => handleSelectBambooShade(shade.id)}
                                    className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                                      active
                                        ? 'bg-mist font-medium text-ink'
                                        : 'text-ink hover:bg-mist/50'
                                    }`}
                                  >
                                    <span>{shade.label}</span>
                                    {active && (
                                      <Check
                                        className="h-3.5 w-3.5 shrink-0 text-leaf"
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {hasError && (
                      <p role="alert" className="text-xs text-seal-text">
                        {state.errorMessage || 'Không thể phát âm thanh này.'}
                      </p>
                    )}

                    {displayCredit && (
                      <p className="text-[11px] leading-relaxed text-ink-faint">
                        {displayCredit}
                      </p>
                    )}

                    <div className="flex justify-end border-t border-hairline/70 pt-3">
                      <button
                        type="button"
                        onClick={() => collapseTrack(track.id)}
                        aria-label={`Thu gọn ${track.title}`}
                        title="Thu gọn"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper/80 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
                      >
                        <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
