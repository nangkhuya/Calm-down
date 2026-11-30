import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Square, Timer, Volume2 } from 'lucide-react';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  SanctuaryAudioEngine,
  type TrackRuntimeState,
} from '../../services/audio/sanctuaryEngine.ts';
import { formatPracticeTime } from '../mindful-practice/practiceEngine.ts';

const SLEEP_TIMER_OPTIONS = [0, 5, 10, 15, 30];

export const SanctuaryPage: React.FC = () => {
  const { preferences, updatePreferences } = usePreferences();
  const engineRef = useRef<SanctuaryAudioEngine | null>(null);

  const [trackStates, setTrackStates] = useState<Record<string, TrackRuntimeState>>({});
  const [masterVolume, setMasterVolume] = useState(preferences.masterVolume);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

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
    // Initialize once on mount; volume updates flow through setMasterVolume
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const activeCount = Object.values(trackStates).filter((s) => s.status === 'playing').length;

  return (
    <div className="space-y-8">
      <header className="max-w-2xl">
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          {VI_COPY.sanctuary.title}
        </h1>
        <p className="mt-2 text-base text-[var(--text-secondary)]">
          {VI_COPY.sanctuary.subtitle}
        </p>
      </header>

      {/* Master Volume & Sleep Timer Bar */}
      <section
        aria-label="Điều khiển chung và hẹn giờ tắt"
        className="flex flex-col gap-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="flex flex-1 items-center gap-3">
          <Volume2 className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
          <div className="w-full max-w-xs">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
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
              className="mt-1.5 w-full accent-[var(--accent-primary)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <Timer className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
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
                  className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs transition-colors ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)] font-medium'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  {mins === 0 ? 'Tắt' : `${mins}p`}
                </button>
              );
            })}
          </div>

          {sleepRemainingSec > 0 && (
            <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
              Còn {formatPracticeTime(sleepRemainingSec)}
            </span>
          )}

          {activeCount > 0 && (
            <button
              type="button"
              onClick={handleStopAll}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-3 py-1 text-xs text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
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

          return (
            <article
              key={track.id}
              className="overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            >
              {/* Atmospheric Visual with Measured Scrim & Fallback */}
              <div className="relative aspect-4/3 w-full overflow-hidden bg-[#22221E]">
                {!imgFailed ? (
                  <img
                    src={track.imageSrc}
                    alt={track.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [track.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#34362D] to-[#22221E] p-6 text-center text-[#E7DFD1]">
                    <span className="font-serif-zen text-2xl">{track.title}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-4 p-5 text-[#E7DFD1]">
                  <div>
                    <h2 className="font-serif-zen text-2xl font-medium">
                      {track.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#E7DFD1]/80">{track.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleToggleTrack(track.id)}
                    aria-label={isPlaying ? `Tạm dừng ${track.title}` : `Phát ${track.title}`}
                    className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full bg-[#E7DFD1] text-[#22221E] shadow-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
                  >
                    {isPlaying ? (
                      <Pause className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Play className="h-5 w-5 translate-x-0.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Individual Volume & Explicit Error Handling */}
              <div className="space-y-3 p-5">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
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
                  className="w-full accent-[var(--accent-primary)]"
                />
                {hasError && (
                  <p role="alert" className="text-xs text-[#B85454]">
                    {state.errorMessage || 'Không thể phát âm thanh này.'}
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
