import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Pause, Play, Sparkles, Square, Timer, Volume2 } from 'lucide-react';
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
  const engineRef = useRef<SanctuaryAudioEngine | null>(null);

  const [sanctuaryTab, setSanctuaryTab] = useState<'sounds' | 'koi'>('sounds');
  const [trackStates, setTrackStates] = useState<Record<string, TrackRuntimeState>>({});
  const [masterVolume, setMasterVolume] = useState(preferences.masterVolume);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedRainShade, setSelectedRainShade] = useState<RainShadeId>('mix');
  const [rainMenuOpen, setRainMenuOpen] = useState(false);
  const rainMenuRef = useRef<HTMLDivElement | null>(null);
  const rainHoverAtRef = useRef(0);
  const [selectedBambooShade, setSelectedBambooShade] = useState<BambooShadeId>('default');
  const [bambooMenuOpen, setBambooMenuOpen] = useState(false);
  const bambooMenuRef = useRef<HTMLDivElement | null>(null);
  const bambooHoverAtRef = useRef(0);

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

  const activeCount = Object.values(trackStates).filter((s) => s.status === 'playing').length;
  const anyAudioLoadingOrPlaying = Object.values(trackStates).some(
    (s) => s.status === 'playing' || s.status === 'loading'
  );
  useMindfulnessBellDeferral('sanctuary-audio', anyAudioLoadingOrPlaying || sleepRemainingSec > 0);
  const activeRainShade = getRainShadeConfig(selectedRainShade);
  const activeBambooShade = getBambooShadeConfig(selectedBambooShade);

  return (
    <div className="animate-view-enter space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-serif-zen text-4xl font-medium text-ink">
            {VI_COPY.sanctuary.title}
          </h1>
          <p className="mt-2 text-base text-ink-soft">
            {VI_COPY.sanctuary.subtitle}
          </p>
        </div>

        {/* Switch between Soundscape Mixer and Lazy-loaded Hồ Koi */}
        <div
          role="tablist"
          aria-label="Không gian Bình yên"
          className="inline-flex w-fit items-center gap-1 rounded-full border border-hairline bg-surface p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sanctuaryTab === 'sounds'}
            onClick={() => setSanctuaryTab('sounds')}
            className={`min-h-[40px] whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              sanctuaryTab === 'sounds'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                : 'text-ink-soft hover:bg-mist/60 hover:text-ink'
            }`}
          >
            Âm thanh tĩnh lặng
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sanctuaryTab === 'koi'}
            onClick={() => setSanctuaryTab('koi')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              sanctuaryTab === 'koi'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                : 'text-ink-soft hover:bg-mist/60 hover:text-ink'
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
          <KoiPondView onClose={() => setSanctuaryTab('sounds')} />
        </Suspense>
      )}

      {/* Master Volume & Sleep Timer Bar */}
      <section
        aria-label="Điều khiển chung và hẹn giờ tắt"
        className="zen-card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="flex flex-1 items-center gap-3">
          <Volume2 className="h-5 w-5 shrink-0 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
          <div className="w-full max-w-xs">
            <div className="flex items-center justify-between text-xs text-ink-soft">
              <label htmlFor="master-volume-slider">Âm lượng tổng</label>
              <span className="font-mono-tabular">{Math.round(masterVolume * 100)}%</span>
            </div>
            <input
              id="master-volume-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={masterVolume}
              onChange={(e) => handleMasterVolume(Number(e.target.value))}
              className="zen-slider mt-1.5 w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
            <Timer className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
            <span>Hẹn giờ tắt:</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SLEEP_TIMER_OPTIONS.map((mins) => {
              const selected = sleepMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectSleepTimer(mins)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs transition-colors ${
                    selected
                      ? 'border-sage/50 bg-mist font-medium text-ink'
                      : 'border-hairline bg-paper text-ink hover:bg-mist/60'
                  }`}
                >
                  {selected && (
                    <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                  )}
                  <span>{mins === 0 ? 'Tắt' : `${mins}p`}</span>
                </button>
              );
            })}
          </div>

          {sleepRemainingSec > 0 && (
            <span className="font-mono-tabular text-xs font-medium text-sage-deep">
              Còn {formatPracticeTime(sleepRemainingSec)}
            </span>
          )}

          {activeCount > 0 && (
            <button
              type="button"
              onClick={handleStopAll}
              className="zen-btn-secondary min-h-[40px] px-3.5 py-1 text-xs"
            >
              <Square className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              <span>Dừng tất cả</span>
            </button>
          )}
        </div>
      </section>

      {/* Four Soundscape Cards */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {VI_COPY.sanctuary.tracks.map((track) => {
          const state = trackStates[track.id] || { status: 'idle', volume: 0.7 };
          const isPlaying = state.status === 'playing';
          const isLoading = state.status === 'loading';
          const hasError = state.status === 'error';
          const imgFailed = brokenImages[track.id];

          const isRainCard = track.id === 'rain';
          const isBambooCard = track.id === 'bamboo-night';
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
            <article key={track.id} className="zen-card flex flex-col">
              {/* Atmospheric Visual with Measured Scrim & Fallback */}
              <div className="relative aspect-4/3 w-full overflow-hidden rounded-t-3xl bg-[var(--media-bg)]">
                {!imgFailed ? (
                  <img
                    src={resolveAssetSrc(track.imageSrc)}
                    alt={track.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [track.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--media-bg-from)] to-[var(--media-bg)] p-6 text-center text-[var(--media-ink)]">
                    <span className="font-serif-zen text-2xl">{track.title}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-4 p-5 text-[var(--media-ink)]">
                  <div>
                    <h2 className="font-serif-zen text-2xl font-medium">
                      {track.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--media-ink)]/85">{displaySubtitle}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleToggleTrack(track.id)}
                    aria-label={isPlaying ? `Tạm dừng ${track.title}` : `Phát ${track.title}`}
                    className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full bg-[var(--medallion-paper)] text-[var(--media-bg)] shadow-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
                  >
                    {isPlaying ? (
                      <Pause className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Play className="h-5 w-5 translate-x-0.5" strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Individual Volume, Rain Shade Selector & Attribution */}
              <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div className="space-y-3">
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
                    className="zen-slider w-full"
                  />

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
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-full border border-hairline bg-paper px-4 py-2 text-xs text-ink transition-colors hover:bg-mist/60"
                      >
                        <span className="text-ink-soft">Sắc thái mưa</span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-sage-deep">
                          <span>{activeRainShade.label}</span>
                          <ChevronDown
                            strokeWidth={1.5}
                            className={`h-3.5 w-3.5 transition-transform duration-200 ${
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
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-full border border-hairline bg-paper px-4 py-2 text-xs text-ink transition-colors hover:bg-mist/60"
                      >
                        <span className="text-ink-soft">Sắc thái rừng trúc</span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-sage-deep">
                          <span>{activeBambooShade.label}</span>
                          <ChevronDown
                            strokeWidth={1.5}
                            className={`h-3.5 w-3.5 transition-transform duration-200 ${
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
                </div>

                {displayCredit && (
                  <p className="text-[11px] leading-relaxed text-ink-faint">
                    {displayCredit}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
