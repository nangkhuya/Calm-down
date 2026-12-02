import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Feather,
  Pause,
  Play,
  RotateCcw,
  Square,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import { KoiPondIcon, TeaIcon } from '../../components/artwork/index.ts';
import {
  ONE_SUTRA_PAGE_CONFIG,
  type OneSutraMode,
} from '../../config/oneSutraPageConfig.ts';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';
import { useOneSutraPage } from '../../hooks/useOneSutraPage.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { OneSutraInlineView } from './OneSutraInlineView.tsx';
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
import { ZEN_CALLIGRAPHY_ITEMS, type ZenCalligraphyItem } from '../../data/zenCalligraphy.ts';
import { formatPracticeTime } from '../mindful-practice/practiceEngine.ts';
import {
  consumeContinuitySection,
  useSaveContinuitySnapshot,
  useSystemRefreshPause,
  writeContinuitySection,
} from '../../services/app/activityContinuityService.ts';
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

  const restoredSanctuaryRef = useRef(consumeContinuitySection('sanctuary'));
  const restoredSanctuary = restoredSanctuaryRef.current;

  const [sanctuaryTab, setSanctuaryTab] = useState<'sutra' | 'calligraphy' | 'sounds' | 'koi'>(() =>
    restoredSanctuary?.tab
      ? restoredSanctuary.tab
      : tabParam === 'sutra'
        ? 'sutra'
        : tabParam === 'koi'
          ? 'koi'
          : tabParam === 'calligraphy'
            ? 'calligraphy'
            : 'sounds'
  );
  const [trackStates, setTrackStates] = useState<Record<string, TrackRuntimeState>>({});
  const [masterVolume, setMasterVolume] = useState(preferences.masterVolume);
  const [sleepMinutes, setSleepMinutes] = useState(() => restoredSanctuary?.sleepMinutes ?? 0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(
    () => restoredSanctuary?.sleepRemainingSec ?? 0
  );
  const [sleepTimerPaused, setSleepTimerPaused] = useState(false);
  const pausedBySystemTracksRef = useRef<string[]>([]);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [activeUtilityPanel, setActiveUtilityPanel] = useState<'volume' | 'timer' | null>(null);
  const utilityInnerRef = useRef<HTMLDivElement | null>(null);
  const [utilityDrawerHeight, setUtilityDrawerHeight] = useState(0);
  const [selectedRainShade, setSelectedRainShade] = useState<RainShadeId>(() => {
    const shade = (restoredSanctuary?.rainShade as RainShadeId | undefined) ?? rainShadeParam;
    return shade && RAIN_SHADES.some((s) => s.id === shade) ? shade : 'mix';
  });
  const [selectedBambooShade, setSelectedBambooShade] = useState<BambooShadeId>(() => {
    const shade =
      (restoredSanctuary?.bambooShade as BambooShadeId | undefined) ?? bambooShadeParam;
    return shade && BAMBOO_SHADES.some((s) => s.id === shade) ? shade : 'default';
  });
  const pausedTracksBySutraRef = useRef<string[]>([]);
  const [restoreAudioToastTracks, setRestoreAudioToastTracks] = useState<string[] | null>(() =>
    restoredSanctuary?.playingTrackIds && restoredSanctuary.playingTrackIds.length > 0
      ? restoredSanctuary.playingTrackIds
      : null
  );
  const restoreToastTimerRef = useRef<number | null>(null);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const calligraphyCarouselRef = useRef<HTMLDivElement | null>(null);
  const calligraphyCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const scrollRafRef = useRef<number | null>(null);
  const mouseDragRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const suppressNextCardClickRef = useRef(false);
  const [isDraggingCarousel, setIsDraggingCarousel] = useState(false);
  const getDefaultDesktopCardIndex = (total: number) => {
    if (total < 2 || typeof window === 'undefined') return 0;
    return window.matchMedia('(min-width: 768px)').matches ? 1 : 0;
  };

  const [activeCardIndex, setActiveCardIndex] = useState<number>(() => {
    if (typeof restoredSanctuary?.activeCardIndex === 'number') {
      return restoredSanctuary.activeCardIndex;
    }
    if (trackParam) {
      const idx = VI_COPY.sanctuary.tracks.findIndex((t) => t.id === trackParam);
      if (idx >= 0) return idx;
    }
    return getDefaultDesktopCardIndex(VI_COPY.sanctuary.tracks.length);
  });
  const [activeCalligraphyIndex, setActiveCalligraphyIndex] = useState<number>(() =>
    typeof restoredSanctuary?.activeCalligraphyIndex === 'number'
      ? restoredSanctuary.activeCalligraphyIndex
      : getDefaultDesktopCardIndex(ZEN_CALLIGRAPHY_ITEMS.length)
  );

  useEffect(() => {
    if (tabParam === 'sutra') {
      setSanctuaryTab('sutra');
    } else if (tabParam === 'koi') {
      setSanctuaryTab('koi');
    } else if (tabParam === 'calligraphy') {
      setSanctuaryTab('calligraphy');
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
    const idx = VI_COPY.sanctuary.tracks.findIndex((t) => t.id === trackParam);
    if (idx >= 0) {
      setActiveCardIndex(idx);
    }
    const cardEl = idx >= 0 ? cardRefs.current[idx] : document.getElementById(`sanctuary-track-${trackParam}`);
    if (cardEl) {
      cardEl.scrollIntoView({
        behavior: preferences.reducedOtherMotion ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [trackParam, sanctuaryTab, preferences.reducedOtherMotion]);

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
    if (sleepRemainingSec <= 0 || sleepTimerPaused) return;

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
  }, [sleepRemainingSec, sleepTimerPaused]);

  useSystemRefreshPause({
    isActive: () => {
      const states = engineRef.current?.getTrackStates() ?? trackStates;
      const anyPlaying = Object.values(states).some(
        (s) => s.status === 'playing' || s.status === 'loading'
      );
      return anyPlaying || sleepRemainingSec > 0;
    },
    onPause: () => {
      pausedBySystemTracksRef.current = engineRef.current?.pauseAllActive() ?? [];
      setSleepTimerPaused(true);
    },
    onResume: () => {
      setSleepTimerPaused(false);
      const tracks = pausedBySystemTracksRef.current;
      pausedBySystemTracksRef.current = [];
      if (tracks.length > 0) {
        void engineRef.current?.resumeTracks(tracks);
      }
    },
  });

  useSaveContinuitySnapshot(() => {
    const states = engineRef.current?.getTrackStates() ?? trackStates;
    const playingTrackIds = Object.entries(states)
      .filter(([, s]) => s.status === 'playing' || s.status === 'loading')
      .map(([id]) => id);
    writeContinuitySection('sanctuary', {
      tab: sanctuaryTab,
      activeCardIndex,
      activeCalligraphyIndex,
      playingTrackIds,
      sleepMinutes,
      sleepRemainingSec,
      rainShade: selectedRainShade,
      bambooShade: selectedBambooShade,
    });
  });

  const clearRestoreToastTimer = () => {
    if (restoreToastTimerRef.current !== null) {
      window.clearTimeout(restoreToastTimerRef.current);
      restoreToastTimerRef.current = null;
    }
  };

  useEffect(() => clearRestoreToastTimer, []);

  const handleToggleTrack = (id: string) => {
    clearRestoreToastTimer();
    setRestoreAudioToastTracks(null);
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
    clearRestoreToastTimer();
    setRestoreAudioToastTracks(null);
    pausedTracksBySutraRef.current = [];
    engineRef.current?.stopAllWithFade();
    setSleepMinutes(0);
    setSleepRemainingSec(0);
  };

  const { registerAudioBridge } = useOneSutraPage();

  const handleSutraModeSelected = (mode: OneSutraMode) => {
    clearRestoreToastTimer();
    setRestoreAudioToastTracks(null);
    if (mode !== 'listen' || !engineRef.current) return;
    const states = engineRef.current.getTrackStates();
    const playingIds = Object.entries(states)
      .filter(([, runtime]) => runtime.status === 'playing' || runtime.status === 'loading')
      .map(([id]) => id);

    if (playingIds.length > 0) {
      pausedTracksBySutraRef.current = playingIds;
      for (const id of playingIds) {
        engineRef.current.pauseTrack(id, ONE_SUTRA_PAGE_CONFIG.audio.fadeOutMs);
      }
    }
  };

  const handleSutraCloseAfterSession = () => {
    const pausedIds = pausedTracksBySutraRef.current;
    pausedTracksBySutraRef.current = [];

    if (pausedIds.length > 0) {
      clearRestoreToastTimer();
      setRestoreAudioToastTracks(pausedIds);
      restoreToastTimerRef.current = window.setTimeout(() => {
        restoreToastTimerRef.current = null;
        setRestoreAudioToastTracks(null);
      }, ONE_SUTRA_PAGE_CONFIG.audio.restoreToastAutoHideMs);
    }
  };

  const sutraBridgeRef = useRef({
    onModeSelected: handleSutraModeSelected,
    onCloseAfterSession: handleSutraCloseAfterSession,
  });
  sutraBridgeRef.current = {
    onModeSelected: handleSutraModeSelected,
    onCloseAfterSession: handleSutraCloseAfterSession,
  };

  useEffect(() => {
    registerAudioBridge({
      onModeSelected: (mode) => sutraBridgeRef.current.onModeSelected(mode),
      onCloseAfterSession: () => sutraBridgeRef.current.onCloseAfterSession(),
    });
    return () => registerAudioBridge(null);
  }, [registerAudioBridge]);

  const handleSelectSanctuaryTab = (nextTab: 'sutra' | 'calligraphy' | 'sounds' | 'koi') => {
    setSanctuaryTab(nextTab);
    setSearchParams({ tab: nextTab });
  };

  const handleRestoreBackgroundAudio = () => {
    if (!restoreAudioToastTracks || restoreAudioToastTracks.length === 0) return;
    const tracksToResume = restoreAudioToastTracks;
    clearRestoreToastTimer();
    setRestoreAudioToastTracks(null);
    for (const id of tracksToResume) {
      void engineRef.current?.playTrack(id, ONE_SUTRA_PAGE_CONFIG.audio.fadeInMs);
    }
  };

  const handleDismissRestoreToast = () => {
    clearRestoreToastTimer();
    setRestoreAudioToastTracks(null);
  };

  const handleSelectRainShade = (shadeId: RainShadeId) => {
    setSelectedRainShade(shadeId);
    const cfg = getRainShadeConfig(shadeId);
    void engineRef.current?.setChannelSource('rain', cfg.audioSrc);
  };

  const handleSelectBambooShade = (shadeId: BambooShadeId) => {
    setSelectedBambooShade(shadeId);
    const cfg = getBambooShadeConfig(shadeId);
    void engineRef.current?.setChannelSource('bamboo-night', cfg.audioSrc);
  };

  const toggleUtilityPanel = (panel: 'volume' | 'timer') => {
    setActiveUtilityPanel((prev) => (prev === panel ? null : panel));
  };

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const scrollToCard = (index: number, instant = false) => {
    const clamped = Math.max(0, Math.min(VI_COPY.sanctuary.tracks.length - 1, index));
    setActiveCardIndex(clamped);
    const container = carouselRef.current;
    const targetCard = cardRefs.current[clamped];
    if (!container || !targetCard) return;

    const targetLeft = Math.max(
      0,
      targetCard.offsetLeft - (container.clientWidth - targetCard.offsetWidth) / 2
    );
    if (instant || prefersReduced) {
      container.scrollLeft = targetLeft;
      return;
    }
    container.scrollTo({
      left: targetLeft,
      behavior: 'smooth',
    });
  };

  const scrollToCalligraphyCard = (index: number, instant = false) => {
    const clamped = Math.max(0, Math.min(ZEN_CALLIGRAPHY_ITEMS.length - 1, index));
    setActiveCalligraphyIndex(clamped);
    const container = calligraphyCarouselRef.current;
    const targetCard = calligraphyCardRefs.current[clamped];
    if (!container || !targetCard) return;

    const targetLeft = Math.max(
      0,
      targetCard.offsetLeft - (container.clientWidth - targetCard.offsetWidth) / 2
    );
    if (instant || prefersReduced) {
      container.scrollLeft = targetLeft;
      return;
    }
    container.scrollTo({
      left: targetLeft,
      behavior: 'smooth',
    });
  };

  useLayoutEffect(() => {
    if (sanctuaryTab === 'sounds') {
      scrollToCard(activeCardIndex, true);
    } else if (sanctuaryTab === 'calligraphy') {
      scrollToCalligraphyCard(activeCalligraphyIndex, true);
    }
    // Sync initial card alignment synchronously before paint when switching inline carousels
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sanctuaryTab]);

  const syncNearestCardFromScroll = (mode: 'sounds' | 'calligraphy') => {
    const container =
      mode === 'calligraphy' ? calligraphyCarouselRef.current : carouselRef.current;
    const cards = mode === 'calligraphy' ? calligraphyCardRefs.current : cardRefs.current;
    if (!container) return;
    const viewportCenter = container.scrollLeft + container.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;

    cards.forEach((cardEl, idx) => {
      if (!cardEl) return;
      const cardCenter = cardEl.offsetLeft + cardEl.offsetWidth / 2;
      const dist = Math.abs(cardCenter - viewportCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    if (mode === 'calligraphy') {
      setActiveCalligraphyIndex((prev) => (prev === bestIdx ? prev : bestIdx));
    } else {
      setActiveCardIndex((prev) => (prev === bestIdx ? prev : bestIdx));
    }
  };

  const handleCarouselScroll = (mode: 'sounds' | 'calligraphy') => {
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      syncNearestCardFromScroll(mode);
    });
  };

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const handleCarouselMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, input, a, label, [role="listbox"], [role="option"]')) return;
    const container =
      sanctuaryTab === 'calligraphy' ? calligraphyCarouselRef.current : carouselRef.current;
    if (!container) return;

    mouseDragRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: container.scrollLeft,
      moved: false,
    };
  };

  useEffect(() => {
    const handleWindowMouseMove = (event: MouseEvent) => {
      const drag = mouseDragRef.current;
      const container =
        sanctuaryTab === 'calligraphy' ? calligraphyCarouselRef.current : carouselRef.current;
      if (!drag.active || !container) return;

      const deltaX = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(deltaX) > 6) {
        drag.moved = true;
        setIsDraggingCarousel(true);
      }
      if (drag.moved) {
        container.scrollLeft = drag.startScrollLeft - deltaX;
      }
    };

    const handleWindowMouseUp = () => {
      const drag = mouseDragRef.current;
      if (!drag.active) return;
      const didMove = drag.moved;
      mouseDragRef.current.active = false;
      mouseDragRef.current.moved = false;
      setIsDraggingCarousel(false);

      if (didMove) {
        suppressNextCardClickRef.current = true;
        window.setTimeout(() => {
          suppressNextCardClickRef.current = false;
        }, 80);

        const isCalligraphy = sanctuaryTab === 'calligraphy';
        const container = isCalligraphy ? calligraphyCarouselRef.current : carouselRef.current;
        const cards = isCalligraphy ? calligraphyCardRefs.current : cardRefs.current;
        if (container) {
          const viewportCenter = container.scrollLeft + container.clientWidth / 2;
          let bestIdx = 0;
          let bestDist = Number.POSITIVE_INFINITY;
          cards.forEach((cardEl, idx) => {
            if (!cardEl) return;
            const dist = Math.abs(cardEl.offsetLeft + cardEl.offsetWidth / 2 - viewportCenter);
            if (dist < bestDist) {
              bestDist = dist;
              bestIdx = idx;
            }
          });
          if (isCalligraphy) {
            scrollToCalligraphyCard(bestIdx);
          } else {
            scrollToCard(bestIdx);
          }
        }
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefersReduced, sanctuaryTab]);

  const activeCount = Object.values(trackStates).filter((s) => s.status === 'playing').length;
  const anyAudioLoadingOrPlaying = Object.values(trackStates).some(
    (s) => s.status === 'playing' || s.status === 'loading'
  );
  useMindfulnessBellDeferral('sanctuary-audio', anyAudioLoadingOrPlaying || sleepRemainingSec > 0);

  const showUtilityCard = activeUtilityPanel !== null;

  useLayoutEffect(() => {
    const el = utilityInnerRef.current;
    if (!showUtilityCard || !el) {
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
  }, [showUtilityCard, activeUtilityPanel, sleepRemainingSec, sleepMinutes]);

  return (
    <div className="animate-view-enter space-y-4 sm:space-y-5">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl lg:pt-1">
          <h1 className="font-serif-zen inline-flex items-center gap-2.5 text-[2rem] font-medium text-ink sm:text-4xl">
            <TeaIcon className="h-7 w-7 shrink-0 text-sage-deep sm:h-8 sm:w-8" />
            <span>{VI_COPY.sanctuary.title}</span>
          </h1>
        </div>

        {/* Sanctuary space switchers + inline volume/timer icons under Thanh âm đất trời */}
        <div className="pb-5 sm:pb-4">
          <div
            role="tablist"
            aria-label="Không gian Bình yên"
            className="grid w-full grid-cols-2 items-center gap-1 rounded-[22px] border border-[var(--glass-neutral-border)] bg-[image:var(--glass-neutral-bg)] p-1 shadow-[var(--glass-neutral-shadow)] backdrop-blur-md sm:inline-flex sm:w-fit sm:rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sanctuaryTab === 'sutra'}
              onClick={() => handleSelectSanctuaryTab('sutra')}
              className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-[40px] sm:px-4 ${
                sanctuaryTab === 'sutra'
                  ? 'zen-btn-glass-active'
                  : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span>{VI_COPY.sanctuary.oneSutraPage.buttonLabel}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={sanctuaryTab === 'calligraphy'}
              onClick={() => handleSelectSanctuaryTab('calligraphy')}
              className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-[40px] sm:px-4 ${
                sanctuaryTab === 'calligraphy'
                  ? 'zen-btn-glass-active'
                  : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
              }`}
            >
              <Feather className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span>Thư pháp</span>
            </button>

            <div role="presentation" className="relative flex min-w-0 items-center justify-center">
              <button
                type="button"
                role="tab"
                aria-selected={sanctuaryTab === 'sounds'}
                onClick={() => handleSelectSanctuaryTab('sounds')}
                className={`inline-flex min-h-[42px] w-full items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-[40px] sm:w-auto sm:px-4 ${
                  sanctuaryTab === 'sounds'
                    ? 'zen-btn-glass-active'
                    : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
                }`}
              >
                Thanh âm đất trời
              </button>

              {/* Backgroundless, titleless Volume, Stop-all (when playing) & Timer controls aligned directly under "Thanh âm đất trời" */}
              <div className="absolute left-1/2 top-full z-10 mt-2 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleUtilityPanel('volume')}
                  aria-label={`Âm lượng ${Math.round(masterVolume * 100)}%`}
                  aria-expanded={activeUtilityPanel === 'volume'}
                  aria-controls="sanctuary-utility-drawer"
                  className={`inline-flex cursor-pointer items-center gap-1 bg-transparent px-1 py-1 text-xs font-medium transition-colors ${
                    activeUtilityPanel === 'volume'
                      ? 'text-sage-deep'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                  {activeCount === 0 && (
                    <span className="font-mono-tabular text-[11px] leading-none">
                      {Math.round(masterVolume * 100)}%
                    </span>
                  )}
                </button>

                {activeCount > 0 && (
                  <button
                    type="button"
                    onClick={handleStopAll}
                    aria-label={`Dừng tất cả (${activeCount} âm thanh đang phát)`}
                    className="inline-flex cursor-pointer items-center bg-transparent px-1 py-1 text-seal-text transition-opacity hover:opacity-80"
                  >
                    <Square className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleUtilityPanel('timer')}
                  aria-label={
                    sleepRemainingSec > 0
                      ? `Hẹn giờ tắt còn ${Math.ceil(sleepRemainingSec / 60)} phút`
                      : 'Hẹn giờ tắt'
                  }
                  aria-expanded={activeUtilityPanel === 'timer'}
                  aria-controls="sanctuary-utility-drawer"
                  className={`inline-flex cursor-pointer items-center gap-1 bg-transparent px-1 py-1 text-xs font-medium transition-colors ${
                    activeUtilityPanel === 'timer' || sleepRemainingSec > 0
                      ? 'text-sage-deep'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  <Timer className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                  {sleepRemainingSec > 0 && (
                    <span className="font-mono-tabular text-[11px] leading-none text-sage-deep">
                      {Math.ceil(sleepRemainingSec / 60)}&apos;
                    </span>
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              role="tab"
              aria-selected={sanctuaryTab === 'koi'}
              onClick={() => handleSelectSanctuaryTab('koi')}
              className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:min-h-[40px] sm:px-4 ${
                sanctuaryTab === 'koi'
                  ? 'zen-btn-glass-active'
                  : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
              }`}
            >
              <KoiPondIcon className="h-4 w-4 shrink-0" />
              <span>Hồ Koi</span>
            </button>
          </div>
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

      {/* Collapsible Master Volume / Sleep Timer Drawer & Active Playback Stop Bar */}
      <motion.section
        id="sanctuary-utility-drawer"
        aria-label="Điều khiển chung và hẹn giờ tắt"
        initial={false}
        animate={{
          height: showUtilityCard ? utilityDrawerHeight : 0,
          opacity: showUtilityCard ? 1 : 0,
          marginTop: showUtilityCard ? undefined : 0,
          marginBottom: showUtilityCard ? undefined : 0,
        }}
        transition={{
          duration: prefersReduced ? 0 : 0.28,
          ease: [0.22, 1, 0.36, 1],
        }}
        aria-hidden={!showUtilityCard}
        className={`overflow-hidden ${
          showUtilityCard ? 'pointer-events-auto' : 'pointer-events-none !m-0'
        }`}
      >
        <div ref={utilityInnerRef}>
          <div className="zen-card space-y-3.5 p-3.5 sm:px-5 sm:py-4 lg:px-6">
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
      </motion.section>

      {/* Inline "1 trang kinh" OR Calligraphy Cards OR Four Soundscape Cards */}
      {sanctuaryTab === 'sutra' ? (
        <OneSutraInlineView prefersReduced={prefersReduced} />
      ) : sanctuaryTab === 'calligraphy' ? (
        <section aria-label="Thư pháp" className="space-y-3 sm:space-y-4">
          <div
            key="calligraphy-carousel"
            ref={calligraphyCarouselRef}
            onScroll={() => handleCarouselScroll('calligraphy')}
            onMouseDown={handleCarouselMouseDown}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') {
                event.preventDefault();
                scrollToCalligraphyCard(activeCalligraphyIndex + 1);
              } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                scrollToCalligraphyCard(activeCalligraphyIndex - 1);
              }
            }}
            tabIndex={0}
            aria-roledescription="carousel"
            aria-label="Bộ sưu tập thư pháp tĩnh tâm — vuốt ngang để chuyển"
            className={`no-scrollbar relative -mx-4 flex items-start gap-3.5 overflow-x-auto overscroll-x-contain py-3 pb-6 pl-[16%] focus-visible:outline-none sm:-mx-6 sm:gap-5 sm:pl-[25%] md:mx-0 md:pl-[28%] lg:gap-6 lg:pl-[32%] ${
              isDraggingCarousel ? 'cursor-grabbing select-none snap-none' : 'snap-x snap-mandatory cursor-grab'
            }`}
          >
            {ZEN_CALLIGRAPHY_ITEMS.map((item, idx) => {
              const isActiveSlide = activeCalligraphyIndex === idx;

              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    calligraphyCardRefs.current[idx] = el;
                  }}
                  onClick={(event) => {
                    if (suppressNextCardClickRef.current) {
                      event.stopPropagation();
                      return;
                    }
                    if (!isActiveSlide) {
                      scrollToCalligraphyCard(idx);
                    }
                  }}
                  className={`w-[68%] shrink-0 snap-center transition-[transform,opacity] ${
                    prefersReduced ? 'duration-0' : 'duration-300 ease-out'
                  } sm:w-[50%] md:w-[44%] lg:w-[36%] ${
                    isActiveSlide
                      ? 'scale-100 opacity-100'
                      : 'scale-[0.95] opacity-85 hover:opacity-95 sm:scale-[0.97] sm:opacity-90'
                  }`}
                >
                  <CalligraphyCard
                    item={item}
                    index={idx}
                    total={ZEN_CALLIGRAPHY_ITEMS.length}
                    isActive={isActiveSlide}
                    imgFailed={Boolean(brokenImages[`calligraphy-${item.id}`])}
                    onImageError={() =>
                      setBrokenImages((prev) => ({
                        ...prev,
                        [`calligraphy-${item.id}`]: true,
                      }))
                    }
                  />
                </div>
              );
            })}

            {/* Symmetric trailing spacer so the last card also snaps dead-center */}
            <div
              aria-hidden="true"
              className="w-[calc(16%-0.875rem)] shrink-0 sm:w-[calc(25%-1.25rem)] md:w-[calc(28%-1.25rem)] lg:w-[calc(32%-1.5rem)]"
            />
          </div>

          {/* Pagination Dots + Desktop Prev/Next Arrows */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => scrollToCalligraphyCard(activeCalligraphyIndex - 1)}
              disabled={activeCalligraphyIndex <= 0}
              aria-label="Thư pháp trước"
              className="zen-btn-glass hidden !min-h-[36px] !min-w-[36px] !p-0 text-ink-soft hover:text-ink disabled:pointer-events-none disabled:opacity-30 sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </button>

            <div
              role="tablist"
              aria-label="Chọn bức thư pháp"
              className="flex flex-wrap items-center justify-center gap-0.5 sm:gap-1"
            >
              {ZEN_CALLIGRAPHY_ITEMS.map((item, idx) => {
                const selected = activeCalligraphyIndex === idx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-label={`Chuyển đến ${item.title}`}
                    onClick={() => scrollToCalligraphyCard(idx)}
                    className="inline-flex h-8 cursor-pointer items-center justify-center px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] sm:px-1"
                  >
                    <span
                      aria-hidden="true"
                      className={`block h-2 rounded-full transition-all duration-300 ${
                        selected
                          ? 'w-7 bg-sage-deep'
                          : 'w-2 bg-ink/20 hover:bg-ink/40'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollToCalligraphyCard(activeCalligraphyIndex + 1)}
              disabled={activeCalligraphyIndex >= ZEN_CALLIGRAPHY_ITEMS.length - 1}
              aria-label="Thư pháp tiếp theo"
              className="zen-btn-glass hidden !min-h-[36px] !min-w-[36px] !p-0 text-ink-soft hover:text-ink disabled:pointer-events-none disabled:opacity-30 sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        <section aria-label="Âm thanh tĩnh lặng" className="space-y-3 sm:space-y-4">
          <div
            key="sounds-carousel"
            ref={carouselRef}
            onScroll={() => handleCarouselScroll('sounds')}
            onMouseDown={handleCarouselMouseDown}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') {
                event.preventDefault();
                scrollToCard(activeCardIndex + 1);
              } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                scrollToCard(activeCardIndex - 1);
              }
            }}
            tabIndex={0}
            aria-roledescription="carousel"
            aria-label="Danh sách âm thanh tĩnh lặng — vuốt ngang để chuyển"
            className={`no-scrollbar relative -mx-4 flex items-start gap-3.5 overflow-x-auto overscroll-x-contain py-3 pb-6 pl-[calc(50%-129px)] focus-visible:outline-none sm:-mx-6 sm:gap-5 sm:pl-[calc(50%-136px)] md:mx-0 lg:gap-6 lg:pl-[calc(50%-140px)] ${
              isDraggingCarousel ? 'cursor-grabbing select-none snap-none' : 'snap-x snap-mandatory cursor-grab'
            }`}
          >
            {VI_COPY.sanctuary.tracks.map((track, idx) => {
              const state = trackStates[track.id] || { status: 'idle', volume: 0.7 };
              const isRainCard = track.id === 'rain';
              const isBambooCard = track.id === 'bamboo-night';
              const isActiveSlide = activeCardIndex === idx;

              return (
                <div
                  key={track.id}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  onClick={(event) => {
                    if (suppressNextCardClickRef.current) {
                      event.stopPropagation();
                      return;
                    }
                    if (!isActiveSlide) {
                      scrollToCard(idx);
                    }
                  }}
                  className={`w-[258px] shrink-0 snap-center transition-[transform,opacity] ${
                    prefersReduced ? 'duration-0' : 'duration-300 ease-out'
                  } sm:w-[272px] lg:w-[280px] ${
                    isActiveSlide
                      ? 'scale-100 opacity-100'
                      : 'scale-[0.95] opacity-85 hover:opacity-95 sm:scale-[0.97] sm:opacity-90'
                  }`}
                >
                  <SoundTrackCard
                    track={track}
                    state={state}
                    isHighlighted={trackParam === track.id}
                    imgFailed={Boolean(brokenImages[track.id])}
                    onImageError={() =>
                      setBrokenImages((prev) => ({ ...prev, [track.id]: true }))
                    }
                    onToggleTrack={() => {
                      if (!isActiveSlide) scrollToCard(idx);
                      handleToggleTrack(track.id);
                    }}
                    onTrackVolume={(val) => handleTrackVolume(track.id, val)}
                    onFocusCard={() => scrollToCard(idx)}
                    prefersReduced={prefersReduced}
                    shades={
                      isRainCard ? RAIN_SHADES : isBambooCard ? BAMBOO_SHADES : undefined
                    }
                    selectedShadeId={
                      isRainCard
                        ? selectedRainShade
                        : isBambooCard
                          ? selectedBambooShade
                          : undefined
                    }
                    onSelectShade={
                      isRainCard
                        ? (shadeId) => handleSelectRainShade(shadeId as RainShadeId)
                        : isBambooCard
                          ? (shadeId) => handleSelectBambooShade(shadeId as BambooShadeId)
                          : undefined
                    }
                  />
                </div>
              );
            })}

            {/* Symmetric trailing spacer so the last card also snaps dead-center */}
            <div
              aria-hidden="true"
              className="w-[max(0px,calc(50%-129px-0.875rem))] shrink-0 sm:w-[max(0px,calc(50%-136px-1.25rem))] lg:w-[max(0px,calc(50%-140px-1.5rem))]"
            />
          </div>

          {/* Pagination Dots + Optional Desktop Prev/Next Arrows */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => scrollToCard(activeCardIndex - 1)}
              disabled={activeCardIndex <= 0}
              aria-label="Âm thanh trước"
              className="zen-btn-glass hidden !min-h-[36px] !min-w-[36px] !p-0 text-ink-soft hover:text-ink disabled:pointer-events-none disabled:opacity-30 sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </button>

            <div
              role="tablist"
              aria-label="Chọn thẻ âm thanh"
              className="flex items-center gap-1"
            >
              {VI_COPY.sanctuary.tracks.map((track, idx) => {
                const selected = activeCardIndex === idx;
                return (
                  <button
                    key={track.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-label={`Chuyển đến ${track.title}`}
                    onClick={() => scrollToCard(idx)}
                    className="inline-flex h-8 cursor-pointer items-center justify-center px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)]"
                  >
                    <span
                      aria-hidden="true"
                      className={`block h-2 rounded-full transition-all duration-300 ${
                        selected
                          ? 'w-7 bg-sage-deep'
                          : 'w-2 bg-ink/20 hover:bg-ink/40'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollToCard(activeCardIndex + 1)}
              disabled={activeCardIndex >= VI_COPY.sanctuary.tracks.length - 1}
              aria-label="Âm thanh tiếp theo"
              className="zen-btn-glass hidden !min-h-[36px] !min-w-[36px] !p-0 text-ink-soft hover:text-ink disabled:pointer-events-none disabled:opacity-30 sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Restore Background Audio Prompt Toast after closing "Nghe" */}
      <AnimatePresence>
        {restoreAudioToastTracks && restoreAudioToastTracks.length > 0 && (
          <motion.div
            key="sutra-audio-restore-toast"
            role="status"
            aria-live="polite"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-3 z-[90] w-[min(324px,calc(100vw-1.5rem))] md:bottom-6 md:right-6"
          >
            <div className="zen-notification-surface flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 shadow-[0_16px_38px_-12px_rgba(43,42,38,0.22)] backdrop-blur-xl dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.68)]">
              <span className="text-xs font-medium text-ink">
                {VI_COPY.sanctuary.oneSutraPage.audioRestore.prompt}
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRestoreBackgroundAudio}
                  className="zen-btn-primary !min-h-[36px] whitespace-nowrap px-3 py-1 text-xs"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.7} aria-hidden="true" />
                  <span>{VI_COPY.sanctuary.oneSutraPage.audioRestore.action}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissRestoreToast}
                  aria-label={VI_COPY.sanctuary.oneSutraPage.audioRestore.dismiss}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-surface/70 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface CalligraphyCardProps {
  item: ZenCalligraphyItem;
  index: number;
  total: number;
  isActive: boolean;
  imgFailed: boolean;
  onImageError: () => void;
}

const CalligraphyCard: React.FC<CalligraphyCardProps> = ({
  item,
  index,
  total,
  isActive,
  imgFailed,
  onImageError,
}) => {
  return (
    <article
      id={`sanctuary-calligraphy-${item.id}`}
      className={`relative flex flex-col rounded-[20px] border border-white/75 bg-[linear-gradient(155deg,rgba(255,253,248,0.74)_0%,rgba(232,222,207,0.50)_55%,rgba(218,207,190,0.46)_100%)] p-2.5 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.88),0_20px_44px_-16px_rgba(70,56,38,0.22)] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 fresh:border-white/85 fresh:bg-[linear-gradient(155deg,rgba(255,255,255,0.88)_0%,rgba(233,242,249,0.70)_55%,rgba(218,232,243,0.62)_100%)] fresh:shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.96),0_20px_44px_-16px_rgba(15,28,46,0.14)] dark:border-white/15 dark:bg-[linear-gradient(155deg,rgba(56,53,46,0.76)_0%,rgba(34,32,27,0.78)_100%)] dark:shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.16),0_20px_44px_-16px_rgba(0,0,0,0.55)] sm:rounded-[24px] sm:p-3.5 ${
        isActive ? 'ring-1 ring-sage/45 dark:ring-sage/40' : ''
      }`}
    >
      {/* Subtle frosted glass ambient aura & diagonal specular sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px] sm:rounded-[24px]"
      >
        {!imgFailed && (
          <img
            src={resolveAssetSrc(item.imageSrc)}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full scale-125 object-cover opacity-[0.15] blur-2xl dark:opacity-[0.18]"
          />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(130deg,rgba(255,255,255,0.34)_0%,transparent_44%,rgba(255,255,255,0.10)_100%)] dark:bg-[linear-gradient(130deg,rgba(255,255,255,0.08)_0%,transparent_45%)]" />
      </div>

      {/* Top index counter replacing the horizontal dash */}
      <div className="relative z-10 mb-2 text-center font-mono-tabular text-[11px] tracking-wider text-ink-faint sm:mb-2.5">
        {index + 1}/{total}
      </div>

      {/* Full-size Framed Artwork matching outer mat dimensions */}
      <div className="relative z-10 mx-auto aspect-[4/4.5] w-full overflow-hidden rounded-[14px] bg-[#FAF7F0] p-1 shadow-[0_14px_30px_-10px_rgba(48,38,24,0.28)] ring-1 ring-black/10 fresh:shadow-[0_14px_30px_-10px_rgba(15,28,46,0.18)] dark:bg-[#24221E] dark:shadow-[0_14px_30px_-10px_rgba(0,0,0,0.55)] dark:ring-white/10 sm:rounded-[16px]">
        {!imgFailed ? (
          <img
            src={resolveAssetSrc(item.imageSrc)}
            alt={item.imageAlt}
            loading="lazy"
            draggable={false}
            onError={onImageError}
            className="h-full w-full select-none rounded-[11px] object-contain transition-[filter] duration-300 dark:brightness-[0.9] dark:contrast-[1.03] sm:rounded-[13px]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-gradient-to-br from-[var(--media-bg-from)] to-[var(--media-bg)] p-4 text-center text-[var(--media-ink)] sm:rounded-[13px]">
            <span className="font-serif-zen text-lg">{item.title}</span>
          </div>
        )}
      </div>

      {/* Centered Title & Parenthesized Subtitle */}
      <div className="relative z-10 mt-2.5 flex flex-col items-center text-center sm:mt-3">
        <h2 className="font-serif-zen text-[1rem] font-medium leading-snug text-ink sm:text-lg lg:text-[1.1875rem]">
          {item.title}
        </h2>
        {item.subtitle && (
          <p className="mt-0.5 text-xs text-ink-soft">
            ({item.subtitle.charAt(0).toLowerCase() + item.subtitle.slice(1)})
          </p>
        )}
      </div>
    </article>
  );
};

interface ShadeOption {
  id: string;
  label: string;
  description: string;
  credit: string;
}

interface SoundTrackCardProps {
  track: (typeof VI_COPY.sanctuary.tracks)[number];
  state: TrackRuntimeState;
  isHighlighted: boolean;
  imgFailed: boolean;
  onImageError: () => void;
  onToggleTrack: () => void;
  onTrackVolume: (value: number) => void;
  onFocusCard?: () => void;
  prefersReduced: boolean;
  shades?: readonly ShadeOption[];
  selectedShadeId?: string;
  onSelectShade?: (shadeId: string) => void;
}

const SoundTrackCard: React.FC<SoundTrackCardProps> = ({
  track,
  state,
  isHighlighted,
  imgFailed,
  onImageError,
  onToggleTrack,
  onTrackVolume,
  onFocusCard,
  prefersReduced,
  shades,
  selectedShadeId,
  onSelectShade,
}) => {
  const [activePanel, setActivePanel] = useState<'details' | 'shades' | null>(null);
  const drawerInnerRef = useRef<HTMLDivElement | null>(null);
  const [drawerHeight, setDrawerHeight] = useState(0);

  const isPlaying = state.status === 'playing';
  const isLoading = state.status === 'loading';
  const hasError = state.status === 'error';

  const activeShade =
    shades && shades.length > 0
      ? shades.find((s) => s.id === selectedShadeId) ?? shades[0]
      : null;

  const displaySubtitle = activeShade ? activeShade.description : track.subtitle;
  const displayCredit = activeShade ? activeShade.credit : track.credit;

  const togglePanel = (panel: 'details' | 'shades') => {
    onFocusCard?.();
    setActivePanel((prev) => (prev === panel ? null : panel));
  };

  useLayoutEffect(() => {
    const el = drawerInnerRef.current;
    if (!activePanel || !el) {
      setDrawerHeight(0);
      return;
    }

    const updateHeight = () => {
      setDrawerHeight(el.scrollHeight);
    };

    updateHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [activePanel, selectedShadeId, state.errorMessage]);

  return (
    <article
      id={`sanctuary-track-${track.id}`}
      className={`relative flex flex-col rounded-[20px] border border-white/75 bg-[linear-gradient(155deg,rgba(255,253,248,0.74)_0%,rgba(232,222,207,0.50)_55%,rgba(218,207,190,0.46)_100%)] p-2.5 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.88),0_20px_44px_-16px_rgba(70,56,38,0.22)] backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 fresh:border-white/85 fresh:bg-[linear-gradient(155deg,rgba(255,255,255,0.88)_0%,rgba(233,242,249,0.70)_55%,rgba(218,232,243,0.62)_100%)] fresh:shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.96),0_20px_44px_-16px_rgba(15,28,46,0.14)] dark:border-white/15 dark:bg-[linear-gradient(155deg,rgba(56,53,46,0.76)_0%,rgba(34,32,27,0.78)_100%)] dark:shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.16),0_20px_44px_-16px_rgba(0,0,0,0.55)] sm:rounded-[24px] sm:p-3.5 ${
        isPlaying || isHighlighted ? 'ring-1 ring-sage/45 dark:ring-sage/40' : ''
      }`}
    >
      {/* Subtle frosted glass ambient aura & diagonal specular sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px] sm:rounded-[24px]"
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

      {/* Top Centered Title Cluster + Minimal Collapse/Expand Arrow (replaces top dash) */}
      <div className="relative z-10 mb-1.5 flex justify-center sm:mb-2">
        <button
          type="button"
          onClick={() => togglePanel('details')}
          aria-expanded={activePanel === 'details'}
          aria-controls={`sanctuary-track-panel-${track.id}`}
          className="group inline-flex min-h-[36px] max-w-full cursor-pointer items-center justify-center gap-1.5 bg-transparent px-2 py-0.5 text-center transition-colors"
        >
          <h2 className="inline-flex min-w-0 items-center gap-1.5 truncate font-serif-zen text-[1.0625rem] font-medium leading-tight text-ink sm:text-[1.125rem] lg:text-[1.1875rem]">
            {track.id === 'tea-room' && (
              <TeaIcon className="h-4 w-4 shrink-0 text-tea-deep dark:text-tea" />
            )}
            <span className="truncate">{track.title}</span>
          </h2>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-[transform,color] duration-200 ${
              activePanel === 'details'
                ? 'rotate-180 text-sage-deep'
                : 'text-ink-soft group-hover:text-ink'
            }`}
            strokeWidth={1.7}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Framed Cream Mat with Oval Artwork Cutout + Bottom-Right Play Button */}
      <div className="relative z-10 mx-auto w-full rounded-[15px] bg-[#EFE3CF] px-3.5 py-3 shadow-[0_14px_30px_-10px_rgba(48,38,24,0.28)] fresh:bg-[#E2ECF4] fresh:shadow-[0_14px_30px_-10px_rgba(15,28,46,0.18)] dark:bg-[#2C2922] dark:shadow-[0_14px_30px_-10px_rgba(0,0,0,0.55)] sm:rounded-[18px] sm:px-4 sm:py-3.5">
        <p className="text-center font-serif-zen text-[10px] uppercase tracking-[0.22em] text-[#4B4337]/80 fresh:text-[#334155]/85 dark:text-[#D9D0C1]/75">
          An Tâm
        </p>

        <div className="relative mx-auto mt-2 aspect-[4/4.6] w-[76%] overflow-hidden rounded-full bg-[var(--media-bg)] shadow-[inset_0_4px_12px_rgba(0,0,0,0.28)] ring-1 ring-black/10 dark:ring-white/10">
          {!imgFailed ? (
            <img
              src={resolveAssetSrc(track.imageSrc)}
              alt={track.imageAlt}
              referrerPolicy="no-referrer"
              onError={onImageError}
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
          onClick={onToggleTrack}
          aria-label={isPlaying ? `Tạm dừng ${track.title}` : `Phát ${track.title}`}
          className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full border border-[#8CB396]/60 bg-[linear-gradient(155deg,#DCEEE0_0%,#B7D7BF_100%)] text-[#213626] shadow-[0_6px_16px_-4px_rgba(68,98,76,0.32),inset_0_1px_1.5px_rgba(255,255,255,0.88)] transition-all duration-200 hover:scale-[1.06] hover:bg-[linear-gradient(155deg,#E5F3E8_0%,#C3E0C9_100%)] active:scale-[0.96] disabled:opacity-60 fresh:border-[#7EAAB8]/60 fresh:bg-[linear-gradient(155deg,#E3F1F8_0%,#BDDAE8_100%)] fresh:text-[#0F2130] fresh:hover:bg-[linear-gradient(155deg,#ECF6FB_0%,#CBE3EE_100%)] dark:border-[#9EC4A7]/45 dark:bg-[linear-gradient(155deg,#9BC4A6_0%,#79A685_100%)] dark:text-[#152018] sm:bottom-2.5 sm:right-2.5 sm:h-10 sm:w-10"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4 translate-x-0.5" strokeWidth={1.9} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Centered Shade Trigger (below mat) + Expandable Details/Shades Drawer */}
      <div className="relative z-10 flex flex-col">
        {activeShade && (
          <div className="mt-1.5 flex justify-center sm:mt-2">
            <button
              type="button"
              onClick={() => togglePanel('shades')}
              aria-expanded={activePanel === 'shades'}
              aria-controls={`sanctuary-track-panel-${track.id}`}
              aria-label={`Chọn sắc thái ${track.title}: ${activeShade.label}`}
              className={`inline-flex min-h-[36px] max-w-full cursor-pointer items-center justify-center gap-1 whitespace-nowrap bg-transparent px-2 py-0.5 text-xs font-medium transition-colors ${
                activePanel === 'shades'
                  ? 'text-sage-deep'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              <span className="truncate">{activeShade.label}</span>
              <ChevronDown
                strokeWidth={1.7}
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                  activePanel === 'shades' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        )}

        {activePanel !== 'details' && hasError && (
          <p role="alert" className="mt-2 text-center text-xs text-seal-text">
            {state.errorMessage || 'Không thể phát âm thanh này.'}
          </p>
        )}

        <motion.div
          id={`sanctuary-track-panel-${track.id}`}
          initial={false}
          animate={{
            height: activePanel ? drawerHeight : 0,
            opacity: activePanel ? 1 : 0,
          }}
          transition={{
            duration: prefersReduced ? 0 : 0.28,
            ease: [0.22, 1, 0.36, 1],
          }}
          aria-hidden={activePanel === null}
          className={`overflow-hidden ${
            activePanel === null ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <div ref={drawerInnerRef} className="pt-2.5 sm:pt-3">
            <div className="relative border-t border-hairline/75 pt-3">
              <AnimatePresence mode="popLayout" initial={false}>
                {activePanel === 'details' && (
                  <motion.div
                    key="details-panel"
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: prefersReduced ? 0 : 0.24,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="w-full space-y-3.5"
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
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) => onTrackVolume(Number(e.target.value))}
                        className="zen-slider mt-1.5 w-full"
                      />
                    </div>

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
                        onClick={() => setActivePanel(null)}
                        aria-label={`Thu gọn ${track.title}`}
                        title="Thu gọn"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper/80 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
                      >
                        <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {activePanel === 'shades' && shades && activeShade && onSelectShade && (
                  <motion.div
                    key="shades-panel"
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: prefersReduced ? 0 : 0.24,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="w-full space-y-3"
                  >
                    <div
                      role="listbox"
                      aria-label={`Chọn sắc thái ${track.title}`}
                      className="rounded-2xl border border-hairline/85 bg-paper/75 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] backdrop-blur-md dark:bg-surface/75 dark:shadow-none"
                    >
                      <div className="space-y-0.5">
                        {shades.map((shade) => {
                          const selected = activeShade.id === shade.id;
                          return (
                            <button
                              key={shade.id}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => onSelectShade(shade.id)}
                              className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors sm:min-h-[42px] sm:px-3.5 ${
                                selected
                                  ? 'bg-mist font-medium text-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--sage)_28%,transparent)]'
                                  : 'text-ink-soft hover:bg-mist/55 hover:text-ink'
                              }`}
                            >
                              <span className="truncate">{shade.label}</span>
                              {selected && (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0 text-sage-deep"
                                  strokeWidth={1.9}
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-end justify-between gap-3 border-t border-hairline/70 pt-3">
                      <p className="text-xs leading-relaxed text-ink-soft">{displaySubtitle}</p>
                      <button
                        type="button"
                        onClick={() => setActivePanel(null)}
                        aria-label={`Đóng chọn sắc thái ${track.title}`}
                        title="Thu gọn"
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper/80 text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
                      >
                        <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>
    </article>
  );
};
