import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, X } from 'lucide-react';
import {
  ONE_SUTRA_PAGE_CONFIG,
  type OneSutraMode,
} from '../config/oneSutraPageConfig.ts';
import { VI_COPY } from '../i18n/vi-VN.ts';
import { useMindfulnessBellDeferral } from './useMindfulnessBell.tsx';
import { useNarrationSettings } from './useNarrationSettings.ts';
import { useOneSutraPage } from './useOneSutraPage.tsx';
import { usePreferences } from './usePreferences.tsx';
import {
  mergeContinuitySection,
  peekContinuitySection,
  useSaveContinuitySnapshot,
  useSystemRefreshPause,
} from '../services/app/activityContinuityService.ts';
import { BAMBOO_SHADES, type BambooShadeId } from '../services/audio/bambooLayers.ts';
import { RAIN_SHADES, type RainShadeId } from '../services/audio/rainLayers.ts';
import {
  SanctuaryAudioEngine,
  type TrackRuntimeState,
  type TrackStatus,
} from '../services/audio/sanctuaryEngine.ts';
import {
  buildYouTubeEmbedUrl,
  createCustomSanctuaryShadeRecord,
  createCustomSanctuaryTrackRecord,
  loadCustomSanctuaryShadesMap,
  loadCustomSanctuaryTracks,
  loadSelectedShadesMap,
  mergeSanctuaryTracks,
  saveCustomSanctuaryShadesMap,
  saveCustomSanctuaryTracks,
  saveSelectedShadesMap,
  type CustomSanctuaryShade,
  type CustomSanctuaryTrack,
  type UnifiedShadeOption,
} from '../services/audio/customSanctuaryAudio.ts';
import type { SanctuaryTrackConfig } from '../types/index.ts';

interface YouTubeChannelRuntime {
  videoId: string;
  status: TrackStatus;
  volume: number;
  errorMessage?: string;
}

interface SanctuaryAudioContextValue {
  tracks: SanctuaryTrackConfig[];
  customTracks: CustomSanctuaryTrack[];
  trackStates: Record<string, TrackRuntimeState>;
  masterVolume: number;
  isMuted: boolean;
  activeCount: number;
  pausedCount: number;
  hasAnyPlaying: boolean;
  hasAnyPaused: boolean;
  hasActiveOrPausedSession: boolean;
  sleepMinutes: number;
  sleepRemainingSec: number;
  toggleTrack: (trackId: string) => void;
  playTrack: (trackId: string) => void;
  pauseTrack: (trackId: string) => void;
  setTrackVolume: (trackId: string, volume: number) => void;
  setMasterVolume: (volume: number) => void;
  setSleepTimer: (minutes: number) => void;
  pauseAllForSession: () => void;
  resumeSession: () => void;
  stopAll: () => void;
  getShadesForTrack: (trackId: string) => UnifiedShadeOption[];
  getSelectedShadeId: (trackId: string) => string | undefined;
  selectShade: (trackId: string, shadeId: string) => void;
  addCustomTrack: (input: {
    title?: string;
    mediaUrl: string;
    imageUrl?: string;
  }) => { ok: boolean; track?: CustomSanctuaryTrack; error?: string };
  removeCustomTrack: (trackId: string) => void;
  addCustomShade: (input: {
    trackId: string;
    label?: string;
    mediaUrl: string;
  }) => { ok: boolean; shade?: CustomSanctuaryShade; error?: string };
  removeCustomShade: (trackId: string, shadeId: string) => void;
  setRainShadeExternal: (shadeId: RainShadeId) => void;
  setBambooShadeExternal: (shadeId: BambooShadeId) => void;
}

const SanctuaryAudioContext = createContext<SanctuaryAudioContextValue | null>(null);

function getDefaultShadeIdForTrack(trackId: string): string {
  if (trackId === 'rain') return 'mix';
  return 'default';
}

function getBuiltInShadesForTrack(track: SanctuaryTrackConfig): UnifiedShadeOption[] {
  if (track.id === 'rain') {
    return RAIN_SHADES.map((s) => ({
      id: s.id,
      label: s.label,
      description: s.description,
      audioSrc: s.audioSrc,
      credit: s.credit,
      mediaKind: 'audio',
      isCustom: false,
    }));
  }
  if (track.id === 'bamboo-night') {
    return BAMBOO_SHADES.map((s) => ({
      id: s.id,
      label: s.label,
      description: s.description,
      audioSrc: s.audioSrc,
      credit: s.credit,
      mediaKind: 'audio',
      isCustom: false,
    }));
  }
  return [];
}

function postYouTubeCommand(
  iframe: HTMLIFrameElement | null,
  func: string,
  args: unknown[] = []
): void {
  if (!iframe?.contentWindow) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({
        event: 'command',
        func,
        args,
      }),
      '*'
    );
  } catch {
    // Ignore cross-origin frame postMessage edge errors
  }
}

export const SanctuaryAudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { preferences, loaded: prefsLoaded, updatePreferences } = usePreferences();
  const { settings: narrationSettings, updateSettings: updateNarrationSettings } =
    useNarrationSettings();
  const { registerAudioBridge } = useOneSutraPage();

  const restoredRef = useRef(peekContinuitySection('sanctuary'));
  const restored = restoredRef.current;

  const [customTracks, setCustomTracks] = useState<CustomSanctuaryTrack[]>(() =>
    loadCustomSanctuaryTracks()
  );
  const [customShadesMap, setCustomShadesMap] = useState<Record<string, CustomSanctuaryShade[]>>(
    () => loadCustomSanctuaryShadesMap()
  );
  const [selectedShadesMap, setSelectedShadesMap] = useState<Record<string, string>>(() => {
    const stored = loadSelectedShadesMap();
    if (restored?.rainShade) stored.rain = restored.rainShade;
    if (restored?.bambooShade) stored['bamboo-night'] = restored.bambooShade;
    return stored;
  });

  const tracks = useMemo(
    () => mergeSanctuaryTracks(customTracks, VI_COPY.sanctuary.tracks),
    [customTracks]
  );

  const [masterVolume, setMasterVolumeState] = useState<number>(preferences.masterVolume);
  const userAdjustedVolumeRef = useRef(false);
  const [engineStates, setEngineStates] = useState<Record<string, TrackRuntimeState>>({});
  const [youtubeStates, setYoutubeStates] = useState<Record<string, YouTubeChannelRuntime>>({});
  const [pausedSessionIds, setPausedSessionIds] = useState<string[]>([]);
  const [sleepMinutes, setSleepMinutes] = useState<number>(() => restored?.sleepMinutes ?? 0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(
    () => restored?.sleepRemainingSec ?? 0
  );
  const [sleepTimerPaused, setSleepTimerPaused] = useState(false);

  const [restoreAudioToastTracks, setRestoreAudioToastTracks] = useState<string[] | null>(() =>
    restored?.playingTrackIds && restored.playingTrackIds.length > 0
      ? restored.playingTrackIds
      : null
  );

  const engineRef = useRef<SanctuaryAudioEngine | null>(null);
  const youtubeIframesRef = useRef<Record<string, HTMLIFrameElement | null>>({});
  const youtubeStatesRef = useRef(youtubeStates);
  youtubeStatesRef.current = youtubeStates;
  const masterVolumeRef = useRef(masterVolume);
  masterVolumeRef.current = masterVolume;
  const mutedRef = useRef(narrationSettings.muted);
  mutedRef.current = narrationSettings.muted;
  const pausedTracksBySutraRef = useRef<string[]>([]);
  const pausedBySystemTracksRef = useRef<string[]>([]);
  const restoreToastTimerRef = useRef<number | null>(null);
  const prevMutedRef = useRef(narrationSettings.muted);

  const resolveActiveSourceForTrack = useCallback(
    (
      trackId: string,
      tracksList: readonly SanctuaryTrackConfig[] = tracks,
      shadesMap: Record<string, CustomSanctuaryShade[]> = customShadesMap,
      selMap: Record<string, string> = selectedShadesMap
    ): {
      audioSrc: string;
      mediaKind: 'audio' | 'video' | 'youtube';
      youtubeId?: string;
    } | null => {
      const track = tracksList.find((t) => t.id === trackId);
      if (!track) return null;

      const builtIn = getBuiltInShadesForTrack(track);
      const custom = shadesMap[trackId] ?? [];
      const selectedId = selMap[trackId] ?? getDefaultShadeIdForTrack(trackId);

      const allShades: UnifiedShadeOption[] =
        builtIn.length > 0
          ? [...builtIn, ...custom]
          : [
              {
                id: 'default',
                label: 'Mặc định',
                description: track.subtitle,
                audioSrc: track.audioSrc,
                credit: track.credit ?? '',
                mediaKind: track.mediaKind ?? 'audio',
                youtubeId: track.youtubeId,
                isCustom: false,
              },
              ...custom,
            ];

      const chosen = allShades.find((s) => s.id === selectedId) ?? allShades[0];
      if (!chosen) {
        return {
          audioSrc: track.audioSrc,
          mediaKind: track.mediaKind ?? 'audio',
          youtubeId: track.youtubeId,
        };
      }
      return {
        audioSrc: chosen.audioSrc,
        mediaKind: chosen.mediaKind,
        youtubeId: chosen.youtubeId,
      };
    },
    [tracks, customShadesMap, selectedShadesMap]
  );

  // Initialize single persistent engine at App root
  useEffect(() => {
    const initialConfigs = mergeSanctuaryTracks(
      loadCustomSanctuaryTracks(),
      VI_COPY.sanctuary.tracks
    );
    const engine = new SanctuaryAudioEngine(initialConfigs, preferences.masterVolume);
    engine.setMuted(narrationSettings.muted);
    engineRef.current = engine;
    engine.setListener(() => {
      setEngineStates(engine.getTrackStates());
    });
    setEngineStates(engine.getTrackStates());

    // Apply any saved shade sources on startup
    const initialShadesMap = loadCustomSanctuaryShadesMap();
    const initialSelMap = loadSelectedShadesMap();
    for (const t of initialConfigs) {
      const builtIn = getBuiltInShadesForTrack(t);
      const custom = initialShadesMap[t.id] ?? [];
      const all = [...builtIn, ...custom];
      const chosenId = initialSelMap[t.id];
      const chosen = chosenId ? all.find((s) => s.id === chosenId) : undefined;
      if (chosen && chosen.mediaKind !== 'youtube') {
        void engine.setChannelSource(t.id, chosen.audioSrc);
      }
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount engine once at provider lifecycle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync loaded preferences masterVolume
  useEffect(() => {
    if (!prefsLoaded || userAdjustedVolumeRef.current) return;
    setMasterVolumeState(preferences.masterVolume);
    engineRef.current?.setMasterVolume(preferences.masterVolume);
  }, [prefsLoaded, preferences.masterVolume]);

  // Sync mute state + pause active playback cleanly if user toggles Mute ON
  const syncYouTubeVolumes = useCallback((vol: number, isMuted: boolean) => {
    const percent = Math.round(Math.max(0, Math.min(1, isMuted ? 0 : vol)) * 100);
    for (const [trackId, ytState] of Object.entries(youtubeStatesRef.current)) {
      const iframe = youtubeIframesRef.current[trackId];
      if (!iframe) continue;
      const effective = Math.round(Math.max(0, Math.min(1, ytState.volume)) * percent);
      postYouTubeCommand(iframe, 'setVolume', [effective]);
      if (isMuted) {
        postYouTubeCommand(iframe, 'mute');
      } else {
        postYouTubeCommand(iframe, 'unMute');
      }
    }
  }, []);

  // Combined track states across WebAudio/MediaElement engine and YouTube channels
  const trackStates = useMemo<Record<string, TrackRuntimeState>>(() => {
    const merged: Record<string, TrackRuntimeState> = { ...engineStates };
    for (const track of tracks) {
      const activeSrc = resolveActiveSourceForTrack(track.id);
      if (activeSrc?.mediaKind === 'youtube') {
        const yt = youtubeStates[track.id];
        merged[track.id] = yt
          ? {
              status: yt.status,
              volume: yt.volume,
              errorMessage: yt.errorMessage,
            }
          : {
              status: merged[track.id]?.status === 'error' ? 'error' : 'idle',
              volume: merged[track.id]?.volume ?? 0.7,
            };
      }
    }
    return merged;
  }, [engineStates, youtubeStates, tracks, resolveActiveSourceForTrack]);

  const trackStatesRef = useRef(trackStates);
  trackStatesRef.current = trackStates;

  const getAllPlayingIds = useCallback((): string[] => {
    const out: string[] = [];
    for (const [id, st] of Object.entries(engineRef.current?.getTrackStates() ?? {})) {
      if (st.status === 'playing' || st.status === 'loading') {
        out.push(id);
      }
    }
    for (const [id, yt] of Object.entries(youtubeStatesRef.current)) {
      if ((yt.status === 'playing' || yt.status === 'loading') && !out.includes(id)) {
        out.push(id);
      }
    }
    return out;
  }, []);

  const pauseTrackInternal = useCallback((trackId: string, fadeMs?: number) => {
    const yt = youtubeStatesRef.current[trackId];
    if (yt && (yt.status === 'playing' || yt.status === 'loading')) {
      postYouTubeCommand(youtubeIframesRef.current[trackId], 'pauseVideo');
      setYoutubeStates((prev) => ({
        ...prev,
        [trackId]: {
          ...prev[trackId],
          status: 'paused',
        },
      }));
    }
    const engineState = engineRef.current?.getTrackStates()[trackId];
    if (engineState && (engineState.status === 'playing' || engineState.status === 'loading')) {
      engineRef.current?.pauseTrack(trackId, fadeMs);
    }
  }, []);

  const playTrackInternal = useCallback(
    (trackId: string, fadeMs?: number) => {
      if (mutedRef.current) {
        updateNarrationSettings({ muted: false });
        engineRef.current?.setMuted(false);
      }

      const activeSource = resolveActiveSourceForTrack(trackId);
      if (!activeSource) return;

      if (activeSource.mediaKind === 'youtube' && activeSource.youtubeId) {
        // Ensure non-YouTube engine channel is stopped for this trackId
        engineRef.current?.stopTrack(trackId);
        const videoId = activeSource.youtubeId;
        const currentYt = youtubeStatesRef.current[trackId];
        const fallbackVol = engineRef.current?.getTrackStates()[trackId]?.volume ?? 0.7;
        const volume = currentYt?.volume ?? fallbackVol;

        if (currentYt && currentYt.videoId === videoId && currentYt.status === 'paused') {
          const iframe = youtubeIframesRef.current[trackId];
          const pct = Math.round(volume * masterVolumeRef.current * 100);
          postYouTubeCommand(iframe, 'unMute');
          postYouTubeCommand(iframe, 'setVolume', [pct]);
          postYouTubeCommand(iframe, 'playVideo');
        }

        setYoutubeStates((prev) => ({
          ...prev,
          [trackId]: {
            videoId,
            status: 'playing',
            volume,
            errorMessage: undefined,
          },
        }));
        return;
      }

      // Stop YouTube channel for this trackId if switching to direct MP3/MP4/local audio
      if (youtubeStatesRef.current[trackId]) {
        postYouTubeCommand(youtubeIframesRef.current[trackId], 'stopVideo');
        setYoutubeStates((prev) => {
          const next = { ...prev };
          delete next[trackId];
          return next;
        });
      }

      engineRef.current?.upsertChannel(trackId, activeSource.audioSrc);
      void engineRef.current?.playTrack(trackId, fadeMs);
    },
    [resolveActiveSourceForTrack, updateNarrationSettings]
  );

  // Sync mute toggles
  useEffect(() => {
    const engine = engineRef.current;
    engine?.setMuted(narrationSettings.muted);
    syncYouTubeVolumes(masterVolumeRef.current, narrationSettings.muted);

    if (narrationSettings.muted && !prevMutedRef.current) {
      const playing = getAllPlayingIds();
      if (playing.length > 0) {
        setPausedSessionIds((prev) => Array.from(new Set([...prev, ...playing])));
        for (const id of playing) {
          pauseTrackInternal(id, 150);
        }
      }
    }
    prevMutedRef.current = narrationSettings.muted;
  }, [narrationSettings.muted, getAllPlayingIds, pauseTrackInternal, syncYouTubeVolumes]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepRemainingSec <= 0 || sleepTimerPaused) return;

    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          engineRef.current?.stopAllImmediate();
          for (const id of Object.keys(youtubeStatesRef.current)) {
            postYouTubeCommand(youtubeIframesRef.current[id], 'stopVideo');
          }
          setYoutubeStates({});
          setPausedSessionIds([]);
          setSleepMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [sleepRemainingSec, sleepTimerPaused]);

  const clearRestoreToastTimer = useCallback(() => {
    if (restoreToastTimerRef.current !== null) {
      window.clearTimeout(restoreToastTimerRef.current);
      restoreToastTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearRestoreToastTimer, [clearRestoreToastTimer]);

  const toggleTrack = useCallback(
    (trackId: string) => {
      clearRestoreToastTimer();
      setRestoreAudioToastTracks(null);

      const st = trackStatesRef.current[trackId];
      if (st?.status === 'playing' || st?.status === 'loading') {
        pauseTrackInternal(trackId);
        setPausedSessionIds((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
      } else {
        setPausedSessionIds((prev) => prev.filter((id) => id !== trackId));
        playTrackInternal(trackId);
      }
    },
    [clearRestoreToastTimer, pauseTrackInternal, playTrackInternal]
  );

  const playTrack = useCallback(
    (trackId: string) => {
      clearRestoreToastTimer();
      setRestoreAudioToastTracks(null);
      setPausedSessionIds((prev) => prev.filter((id) => id !== trackId));
      playTrackInternal(trackId);
    },
    [clearRestoreToastTimer, playTrackInternal]
  );

  const pauseTrack = useCallback(
    (trackId: string) => {
      pauseTrackInternal(trackId);
      setPausedSessionIds((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
    },
    [pauseTrackInternal]
  );

  const setTrackVolume = useCallback((trackId: string, volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    engineRef.current?.setTrackVolume(trackId, clamped);

    if (youtubeStatesRef.current[trackId]) {
      const iframe = youtubeIframesRef.current[trackId];
      const pct = Math.round(clamped * (mutedRef.current ? 0 : masterVolumeRef.current) * 100);
      postYouTubeCommand(iframe, 'setVolume', [pct]);
      setYoutubeStates((prev) => ({
        ...prev,
        [trackId]: {
          ...prev[trackId],
          volume: clamped,
        },
      }));
    }
  }, []);

  const setMasterVolume = useCallback(
    (volume: number) => {
      const clamped = Math.max(0, Math.min(1, volume));
      userAdjustedVolumeRef.current = true;
      setMasterVolumeState(clamped);
      engineRef.current?.setMasterVolume(clamped);
      syncYouTubeVolumes(clamped, mutedRef.current);
      void updatePreferences({ masterVolume: clamped });
    },
    [syncYouTubeVolumes, updatePreferences]
  );

  const setSleepTimer = useCallback((minutes: number) => {
    setSleepMinutes(minutes);
    setSleepRemainingSec(minutes * 60);
    setSleepTimerPaused(false);
  }, []);

  const pauseAllForSession = useCallback(() => {
    const playing = getAllPlayingIds();
    if (playing.length === 0) return;
    setPausedSessionIds((prev) => Array.from(new Set([...prev, ...playing])));
    for (const id of playing) {
      pauseTrackInternal(id, 180);
    }
    setSleepTimerPaused(true);
  }, [getAllPlayingIds, pauseTrackInternal]);

  const resumeSession = useCallback(() => {
    const idsFromPaused =
      pausedSessionIds.length > 0
        ? pausedSessionIds
        : Object.entries(trackStatesRef.current)
            .filter(([, st]) => st.status === 'paused')
            .map(([id]) => id);
    if (idsFromPaused.length === 0) return;

    if (mutedRef.current) {
      updateNarrationSettings({ muted: false });
      engineRef.current?.setMuted(false);
    }

    setSleepTimerPaused(false);
    setPausedSessionIds([]);
    for (const id of idsFromPaused) {
      playTrackInternal(id, 250);
    }
  }, [pausedSessionIds, playTrackInternal, updateNarrationSettings]);

  const stopAll = useCallback(() => {
    clearRestoreToastTimer();
    setRestoreAudioToastTracks(null);
    pausedTracksBySutraRef.current = [];
    setPausedSessionIds([]);
    engineRef.current?.stopAllImmediate();
    for (const id of Object.keys(youtubeStatesRef.current)) {
      postYouTubeCommand(youtubeIframesRef.current[id], 'stopVideo');
    }
    setYoutubeStates({});
    setSleepMinutes(0);
    setSleepRemainingSec(0);
    setSleepTimerPaused(false);
  }, [clearRestoreToastTimer]);

  const getShadesForTrack = useCallback(
    (trackId: string): UnifiedShadeOption[] => {
      const track = tracks.find((t) => t.id === trackId);
      if (!track) return [];
      const builtIn = getBuiltInShadesForTrack(track);
      const custom = customShadesMap[trackId] ?? [];

      if (builtIn.length > 0) {
        return [...builtIn, ...custom];
      }
      if (custom.length > 0) {
        return [
          {
            id: 'default',
            label: 'Mặc định',
            description: track.subtitle,
            audioSrc: track.audioSrc,
            credit: track.credit ?? '',
            mediaKind: track.mediaKind ?? 'audio',
            youtubeId: track.youtubeId,
            isCustom: false,
          },
          ...custom,
        ];
      }
      return [];
    },
    [tracks, customShadesMap]
  );

  const getSelectedShadeId = useCallback(
    (trackId: string): string | undefined => {
      const shades = getShadesForTrack(trackId);
      if (shades.length === 0) return undefined;
      const saved = selectedShadesMap[trackId];
      if (saved && shades.some((s) => s.id === saved)) {
        return saved;
      }
      return shades[0].id;
    },
    [getShadesForTrack, selectedShadesMap]
  );

  const selectShade = useCallback(
    (trackId: string, shadeId: string) => {
      const nextSelMap = { ...selectedShadesMap, [trackId]: shadeId };
      setSelectedShadesMap(nextSelMap);
      saveSelectedShadesMap(nextSelMap);

      const resolved = resolveActiveSourceForTrack(trackId, tracks, customShadesMap, nextSelMap);
      if (!resolved) return;

      const currentState = trackStatesRef.current[trackId];
      const wasPlaying =
        currentState?.status === 'playing' || currentState?.status === 'loading';

      if (resolved.mediaKind === 'youtube' && resolved.youtubeId) {
        engineRef.current?.stopTrack(trackId);
        if (wasPlaying) {
          setYoutubeStates((prev) => ({
            ...prev,
            [trackId]: {
              videoId: resolved.youtubeId!,
              status: 'playing',
              volume: currentState?.volume ?? 0.7,
            },
          }));
        } else {
          setYoutubeStates((prev) => {
            const next = { ...prev };
            delete next[trackId];
            return next;
          });
        }
        return;
      }

      if (youtubeStatesRef.current[trackId]) {
        postYouTubeCommand(youtubeIframesRef.current[trackId], 'stopVideo');
        setYoutubeStates((prev) => {
          const next = { ...prev };
          delete next[trackId];
          return next;
        });
      }

      engineRef.current?.upsertChannel(trackId, resolved.audioSrc, currentState?.volume ?? 0.7);
      void engineRef.current?.setChannelSource(trackId, resolved.audioSrc);
      if (wasPlaying) {
        void engineRef.current?.playTrack(trackId);
      }
    },
    [selectedShadesMap, resolveActiveSourceForTrack, tracks, customShadesMap]
  );

  const setRainShadeExternal = useCallback(
    (shadeId: RainShadeId) => {
      selectShade('rain', shadeId);
    },
    [selectShade]
  );

  const setBambooShadeExternal = useCallback(
    (shadeId: BambooShadeId) => {
      selectShade('bamboo-night', shadeId);
    },
    [selectShade]
  );

  const addCustomTrack = useCallback(
    (input: { title?: string; mediaUrl: string; imageUrl?: string }) => {
      const result = createCustomSanctuaryTrackRecord(input);
      if (!result.ok || !result.track) {
        return result;
      }
      const newTrack = result.track;
      const next = [newTrack, ...customTracks];
      setCustomTracks(next);
      saveCustomSanctuaryTracks(next);

      if (newTrack.mediaKind !== 'youtube') {
        engineRef.current?.upsertChannel(newTrack.id, newTrack.audioSrc, 0.7);
      }

      return { ok: true, track: newTrack };
    },
    [customTracks]
  );

  const removeCustomTrack = useCallback(
    (trackId: string) => {
      const exists = customTracks.some((t) => t.id === trackId);
      if (!exists) return;

      engineRef.current?.removeChannel(trackId);
      if (youtubeStatesRef.current[trackId]) {
        postYouTubeCommand(youtubeIframesRef.current[trackId], 'stopVideo');
        setYoutubeStates((prev) => {
          const next = { ...prev };
          delete next[trackId];
          return next;
        });
      }
      setPausedSessionIds((prev) => prev.filter((id) => id !== trackId));

      const nextTracks = customTracks.filter((t) => t.id !== trackId);
      setCustomTracks(nextTracks);
      saveCustomSanctuaryTracks(nextTracks);

      if (customShadesMap[trackId]) {
        const nextShades = { ...customShadesMap };
        delete nextShades[trackId];
        setCustomShadesMap(nextShades);
        saveCustomSanctuaryShadesMap(nextShades);
      }

      if (selectedShadesMap[trackId]) {
        const nextSel = { ...selectedShadesMap };
        delete nextSel[trackId];
        setSelectedShadesMap(nextSel);
        saveSelectedShadesMap(nextSel);
      }
    },
    [customTracks, customShadesMap, selectedShadesMap]
  );

  const addCustomShade = useCallback(
    (input: { trackId: string; label?: string; mediaUrl: string }) => {
      const result = createCustomSanctuaryShadeRecord(input);
      if (!result.ok || !result.shade) {
        return result;
      }
      const newShade = result.shade;
      const existing = customShadesMap[input.trackId] ?? [];
      const nextMap = {
        ...customShadesMap,
        [input.trackId]: [...existing, newShade],
      };
      setCustomShadesMap(nextMap);
      saveCustomSanctuaryShadesMap(nextMap);

      // Select the newly added shade right away
      const nextSelMap = { ...selectedShadesMap, [input.trackId]: newShade.id };
      setSelectedShadesMap(nextSelMap);
      saveSelectedShadesMap(nextSelMap);

      const currentState = trackStatesRef.current[input.trackId];
      const wasPlaying =
        currentState?.status === 'playing' || currentState?.status === 'loading';

      if (newShade.mediaKind === 'youtube' && newShade.youtubeId) {
        engineRef.current?.stopTrack(input.trackId);
        if (wasPlaying) {
          setYoutubeStates((prev) => ({
            ...prev,
            [input.trackId]: {
              videoId: newShade.youtubeId!,
              status: 'playing',
              volume: currentState?.volume ?? 0.7,
            },
          }));
        }
      } else {
        if (youtubeStatesRef.current[input.trackId]) {
          postYouTubeCommand(youtubeIframesRef.current[input.trackId], 'stopVideo');
          setYoutubeStates((prev) => {
            const next = { ...prev };
            delete next[input.trackId];
            return next;
          });
        }
        engineRef.current?.upsertChannel(
          input.trackId,
          newShade.audioSrc,
          currentState?.volume ?? 0.7
        );
        void engineRef.current?.setChannelSource(input.trackId, newShade.audioSrc);
        if (wasPlaying) {
          void engineRef.current?.playTrack(input.trackId);
        }
      }

      return { ok: true, shade: newShade };
    },
    [customShadesMap, selectedShadesMap]
  );

  const removeCustomShade = useCallback(
    (trackId: string, shadeId: string) => {
      const list = customShadesMap[trackId] ?? [];
      if (!list.some((s) => s.id === shadeId)) return;

      const remaining = list.filter((s) => s.id !== shadeId);
      const nextMap = { ...customShadesMap };
      if (remaining.length > 0) {
        nextMap[trackId] = remaining;
      } else {
        delete nextMap[trackId];
      }
      setCustomShadesMap(nextMap);
      saveCustomSanctuaryShadesMap(nextMap);

      if (selectedShadesMap[trackId] === shadeId) {
        const fallbackId = getDefaultShadeIdForTrack(trackId);
        const nextSelMap = { ...selectedShadesMap, [trackId]: fallbackId };
        setSelectedShadesMap(nextSelMap);
        saveSelectedShadesMap(nextSelMap);

        const nextTracks = mergeSanctuaryTracks(customTracks, VI_COPY.sanctuary.tracks);
        const resolved = resolveActiveSourceForTrack(trackId, nextTracks, nextMap, nextSelMap);
        const currentState = trackStatesRef.current[trackId];
        const wasPlaying =
          currentState?.status === 'playing' || currentState?.status === 'loading';

        if (resolved?.mediaKind === 'youtube' && resolved.youtubeId) {
          engineRef.current?.stopTrack(trackId);
          if (wasPlaying) {
            setYoutubeStates((prev) => ({
              ...prev,
              [trackId]: {
                videoId: resolved.youtubeId!,
                status: 'playing',
                volume: currentState?.volume ?? 0.7,
              },
            }));
          }
        } else if (resolved) {
          if (youtubeStatesRef.current[trackId]) {
            postYouTubeCommand(youtubeIframesRef.current[trackId], 'stopVideo');
            setYoutubeStates((prev) => {
              const next = { ...prev };
              delete next[trackId];
              return next;
            });
          }
          engineRef.current?.upsertChannel(trackId, resolved.audioSrc, currentState?.volume ?? 0.7);
          void engineRef.current?.setChannelSource(trackId, resolved.audioSrc);
          if (wasPlaying) {
            void engineRef.current?.playTrack(trackId);
          }
        }
      }
    },
    [customShadesMap, selectedShadesMap, customTracks, resolveActiveSourceForTrack]
  );

  // Coordinate with 1 trang kinh listen mode globally
  const handleSutraModeSelected = useCallback(
    (mode: OneSutraMode) => {
      clearRestoreToastTimer();
      setRestoreAudioToastTracks(null);
      if (mode !== 'listen') return;
      const playingIds = getAllPlayingIds();
      if (playingIds.length > 0) {
        pausedTracksBySutraRef.current = playingIds;
        for (const id of playingIds) {
          pauseTrackInternal(id, ONE_SUTRA_PAGE_CONFIG.audio.fadeOutMs);
        }
      }
    },
    [clearRestoreToastTimer, getAllPlayingIds, pauseTrackInternal]
  );

  const handleSutraCloseAfterSession = useCallback(() => {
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
  }, [clearRestoreToastTimer]);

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

  const handleRestoreBackgroundAudio = () => {
    if (!restoreAudioToastTracks || restoreAudioToastTracks.length === 0) return;
    const tracksToResume = restoreAudioToastTracks;
    clearRestoreToastTimer();
    setRestoreAudioToastTracks(null);
    for (const id of tracksToResume) {
      playTrackInternal(id, ONE_SUTRA_PAGE_CONFIG.audio.fadeInMs);
    }
  };

  const handleDismissRestoreToast = () => {
    clearRestoreToastTimer();
    setRestoreAudioToastTracks(null);
  };

  useSystemRefreshPause({
    isActive: () => getAllPlayingIds().length > 0 || sleepRemainingSec > 0,
    onPause: () => {
      const active = getAllPlayingIds();
      pausedBySystemTracksRef.current = active;
      for (const id of active) {
        pauseTrackInternal(id, 150);
      }
      setSleepTimerPaused(true);
    },
    onResume: () => {
      setSleepTimerPaused(false);
      const tracksToResume = pausedBySystemTracksRef.current;
      pausedBySystemTracksRef.current = [];
      for (const id of tracksToResume) {
        playTrackInternal(id, 250);
      }
    },
  });

  useSaveContinuitySnapshot(() => {
    mergeContinuitySection('sanctuary', {
      playingTrackIds: getAllPlayingIds(),
      sleepMinutes,
      sleepRemainingSec,
      rainShade: selectedShadesMap.rain ?? 'mix',
      bambooShade: selectedShadesMap['bamboo-night'] ?? 'default',
    });
  });

  const activeCount = Object.values(trackStates).filter((s) => s.status === 'playing').length;
  const pausedCount =
    pausedSessionIds.length > 0
      ? pausedSessionIds.length
      : Object.values(trackStates).filter((s) => s.status === 'paused').length;
  const hasAnyPlaying = Object.values(trackStates).some(
    (s) => s.status === 'playing' || s.status === 'loading'
  );
  const hasAnyPaused = !hasAnyPlaying && pausedCount > 0;
  const hasActiveOrPausedSession = hasAnyPlaying || hasAnyPaused;

  useMindfulnessBellDeferral('sanctuary-audio', hasAnyPlaying || sleepRemainingSec > 0);

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const activeYoutubeEntries = Object.entries(youtubeStates).filter(
    ([, st]) => st.status === 'playing' || st.status === 'paused' || st.status === 'loading'
  );

  return (
    <SanctuaryAudioContext.Provider
      value={{
        tracks,
        customTracks,
        trackStates,
        masterVolume,
        isMuted: narrationSettings.muted,
        activeCount,
        pausedCount,
        hasAnyPlaying,
        hasAnyPaused,
        hasActiveOrPausedSession,
        sleepMinutes,
        sleepRemainingSec,
        toggleTrack,
        playTrack,
        pauseTrack,
        setTrackVolume,
        setMasterVolume,
        setSleepTimer,
        pauseAllForSession,
        resumeSession,
        stopAll,
        getShadesForTrack,
        getSelectedShadeId,
        selectShade,
        addCustomTrack,
        removeCustomTrack,
        addCustomShade,
        removeCustomShade,
        setRainShadeExternal,
        setBambooShadeExternal,
      }}
    >
      {children}

      {/* Persistent hidden YouTube embed host so background YouTube sound keeps playing across routes */}
      {activeYoutubeEntries.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -left-[9999px] top-0 h-1 w-1 overflow-hidden opacity-0"
        >
          {activeYoutubeEntries.map(([trackId, ytState]) => (
            <iframe
              key={`${trackId}:${ytState.videoId}`}
              ref={(el) => {
                youtubeIframesRef.current[trackId] = el;
              }}
              src={buildYouTubeEmbedUrl(ytState.videoId)}
              title={`Trình phát nền ${trackId}`}
              allow="autoplay; encrypted-media"
              onLoad={(e) => {
                const iframe = e.currentTarget;
                const pct = Math.round(
                  ytState.volume * (mutedRef.current ? 0 : masterVolumeRef.current) * 100
                );
                try {
                  iframe.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), '*');
                } catch {
                  // Ignore
                }
                if (mutedRef.current) {
                  postYouTubeCommand(iframe, 'mute');
                } else {
                  postYouTubeCommand(iframe, 'unMute');
                }
                postYouTubeCommand(iframe, 'setVolume', [pct]);
                if (ytState.status === 'paused') {
                  postYouTubeCommand(iframe, 'pauseVideo');
                } else {
                  postYouTubeCommand(iframe, 'playVideo');
                }
              }}
            />
          ))}
        </div>
      )}

      {/* Restore Background Audio Prompt Toast after closing "Nghe" in 1 trang kinh */}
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
    </SanctuaryAudioContext.Provider>
  );
};

export function useSanctuaryAudio(): SanctuaryAudioContextValue {
  const ctx = useContext(SanctuaryAudioContext);
  if (!ctx) {
    throw new Error('useSanctuaryAudio must be used within SanctuaryAudioProvider');
  }
  return ctx;
}
