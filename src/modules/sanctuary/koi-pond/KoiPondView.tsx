import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Moon,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { KoiPondIcon } from '../../../components/artwork/index.ts';
import { useMindfulnessBellDeferral } from '../../../hooks/useMindfulnessBell.tsx';
import { useNarrationSettings } from '../../../hooks/useNarrationSettings.ts';
import { usePreferences } from '../../../hooks/usePreferences.tsx';
import {
  CONFIG,
  resolveDefaultLightingPreset,
  type BreathCadence,
  type KoiLightingPreset,
  type KoiMode,
} from './koiConfig.ts';
import { KoiPondEngine } from './KoiPondEngine.ts';

interface KoiPondViewProps {
  onClose: () => void;
}

const KoiPondView: React.FC<KoiPondViewProps> = ({ onClose }) => {
  const { preferences, resolvedTheme } = usePreferences();
  const { settings: narrationSettings } = useNarrationSettings();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KoiPondEngine | null>(null);
  const timerMenuRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<KoiMode>('sit');
  const [preset, setPreset] = useState<KoiLightingPreset>(() =>
    resolveDefaultLightingPreset(resolvedTheme)
  );
  const [hasManualPreset, setHasManualPreset] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [breathEnabled, setBreathEnabled] = useState(false);
  const [breathCadence, setBreathCadence] = useState<BreathCadence>('4-6');
  const [breathPhase, setBreathPhase] = useState<'in' | 'out'>('in');

  const [timerMinutes, setTimerMinutes] = useState<number>(0);
  const [timerMenuOpen, setTimerMenuOpen] = useState(false);
  const [timerCompletionMessage, setTimerCompletionMessage] = useState<string | null>(null);

  const [pelletsUsed, setPelletsUsed] = useState(0);
  const [sessionFull, setSessionFull] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState(
    'Một hồ cá koi yên tĩnh, cá bơi chậm.'
  );

  const timerPopoverId = useId();
  const isNight = preset === 'night';

  useMindfulnessBellDeferral(
    'koi-pond-session',
    breathEnabled || timerMinutes > 0 || soundEnabled
  );

  // Follow app theme automatically unless user picked a manual pond preset
  useEffect(() => {
    if (!hasManualPreset) {
      setPreset(resolveDefaultLightingPreset(resolvedTheme));
    }
  }, [resolvedTheme, hasManualPreset]);

  // Mount Three.js engine once; clean full disposal on unmount
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new KoiPondEngine(el, preset, preferences.reducedOtherMotion, {
      onModeStateUpdate: (patch) => {
        if (typeof patch.pelletsUsedInSession === 'number') {
          setPelletsUsed(patch.pelletsUsedInSession);
        }
        if (typeof patch.sessionFull === 'boolean') {
          setSessionFull(patch.sessionFull);
          if (patch.sessionFull) {
            setLiveAnnouncement('Các bạn ấy no rồi. Bạn có thể chuyển sang Ngồi tĩnh lặng.');
          }
        }
        if (patch.breathPhase) {
          setBreathPhase(patch.breathPhase);
        }
      },
      onWebGLUnavailable: () => {
        setWebglUnavailable(true);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync engine reactive props
  useEffect(() => {
    engineRef.current?.setMode(mode);
    setLiveAnnouncement(
      mode === 'sit'
        ? 'Chế độ Ngồi tĩnh lặng. Một hồ cá koi yên tĩnh, cá bơi chậm.'
        : 'Chế độ Cho cá ăn. Chạm mặt nước hoặc dùng phím mũi tên và Space để thả hạt.'
    );
  }, [mode]);

  useEffect(() => {
    engineRef.current?.setLightingPreset(preset);
  }, [preset]);

  useEffect(() => {
    engineRef.current?.setReducedMotion(preferences.reducedOtherMotion);
  }, [preferences.reducedOtherMotion]);

  useEffect(() => {
    engineRef.current?.setBreathingGuide(breathEnabled, breathCadence);
  }, [breathEnabled, breathCadence]);

  useEffect(() => {
    engineRef.current?.audio.setGlobalMuted(narrationSettings.muted);
    if (narrationSettings.muted && soundEnabled) {
      setSoundEnabled(false);
    }
  }, [narrationSettings.muted, soundEnabled]);

  // Quiet optional timer (no loud countdown display; gentle bell + calm note on finish)
  useEffect(() => {
    if (timerMinutes <= 0) return;

    const ms = timerMinutes * 60 * 1000;
    const timeoutId = window.setTimeout(() => {
      setTimerMinutes(0);
      setTimerCompletionMessage('Hồ vẫn ở đây khi bạn cần.');
      setLiveAnnouncement('Hồ vẫn ở đây khi bạn cần.');
      void engineRef.current?.audio.playCompletionBell();
    }, ms);

    return () => window.clearTimeout(timeoutId);
  }, [timerMinutes]);

  // Close timer popover on outside click or Escape
  useEffect(() => {
    if (!timerMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (timerMenuRef.current && !timerMenuRef.current.contains(e.target as Node)) {
        setTimerMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTimerMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [timerMenuOpen]);

  const handleToggleSound = useCallback(async () => {
    if (narrationSettings.muted) return;
    const next = !soundEnabled;
    setSoundEnabled(next);
    await engineRef.current?.audio.setEnabled(next);
  }, [soundEnabled, narrationSettings.muted]);

  const handleTogglePreset = useCallback(() => {
    setHasManualPreset(true);
    setPreset((prev) => (prev === 'day' ? 'night' : 'day'));
  }, []);

  const handleSelectTimer = useCallback((mins: number) => {
    setTimerCompletionMessage(null);
    setTimerMinutes(mins);
    setTimerMenuOpen(false);
    if (mins > 0) {
      setLiveAnnouncement(`Đã đặt khoảng lặng ${mins} phút.`);
    }
  }, []);

  const handleResetFeedSession = useCallback(() => {
    engineRef.current?.resetFeedingSession();
    setPelletsUsed(0);
    setSessionFull(false);
    setLiveAnnouncement('Đã mở lượt cho cá ăn mới.');
  }, []);

  const handleCanvasKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    const eng = engineRef.current;
    if (!eng) return;

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        eng.moveKeyboardReticle(0, -1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        eng.moveKeyboardReticle(0, 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        eng.moveKeyboardReticle(-1, 0);
        break;
      case 'ArrowRight':
        e.preventDefault();
        eng.moveKeyboardReticle(1, 0);
        break;
      case ' ':
      case 'Enter':
        e.preventDefault();
        eng.triggerKeyboardDrop();
        break;
    }
  }, []);

  const remainingPellets = Math.max(0, CONFIG.feeding.maxPelletsPerSession - pelletsUsed);

  // Frosted liquid-glass pill style harmonized for day & evening pond water
  const pillSurfaceClass = isNight
    ? 'border border-[#EDE6D8]/20 [background-image:linear-gradient(155deg,rgba(44,42,37,0.78)_0%,rgba(24,23,20,0.68)_100%)] text-[#EDE6D8] shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.16),inset_0_-2px_5px_rgba(0,0,0,0.35),0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md'
    : 'border border-white/70 [background-image:linear-gradient(155deg,rgba(255,255,255,0.86)_0%,rgba(244,238,226,0.66)_100%)] text-[#2B2A26] shadow-[inset_0_1.5px_2.5px_rgba(255,255,255,0.95),inset_0_-2px_5px_rgba(90,75,50,0.10),0_8px_24px_rgba(25,38,32,0.18)] backdrop-blur-md';

  const subtleBtnHoverClass = isNight
    ? 'hover:brightness-110'
    : 'hover:brightness-[1.03]';

  const activePillItemClass = isNight
    ? 'border border-[#B6D6BC]/30 [background-image:linear-gradient(155deg,rgba(152,190,160,0.45)_0%,rgba(74,104,82,0.58)_100%)] text-[#F6F1E7] shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.25),inset_0_-2px_5px_rgba(0,0,0,0.38),0_6px_18px_rgba(0,0,0,0.40)] backdrop-blur-md'
    : 'border border-[#86AC91]/55 [background-image:linear-gradient(155deg,rgba(214,236,221,0.88)_0%,rgba(138,176,150,0.72)_100%)] text-[#1B241E] shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.90),inset_0_-2px_5px_rgba(64,94,72,0.20),0_8px_20px_rgba(45,70,52,0.24)] backdrop-blur-md';

  const viewContent = (
    <section
      aria-label="Hồ Koi tĩnh lặng"
      className="fixed inset-0 z-[35] h-[100dvh] w-full select-none overflow-hidden"
      style={{
        backgroundColor: isNight ? '#151b18' : '#35483d',
      }}
    >
      {/* Screen-reader scene summary & polite status updates */}
      <p className="sr-only">Một hồ cá koi yên tĩnh, cá bơi chậm.</p>
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* WebGL Canvas OR Static Calm Fallback */}
      {webglUnavailable ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center px-6 text-center"
          style={{
            background: isNight
              ? 'radial-gradient(circle at 50% 42%, #244038 0%, #14221d 55%, #0e1411 100%)'
              : 'radial-gradient(circle at 50% 42%, #68998c 0%, #37675d 58%, #264840 100%)',
          }}
        >
          <div className="max-w-sm rounded-3xl border border-[#EDE6D8]/20 bg-[#1C1B18]/75 p-7 text-[#EDE6D8]">
            <p className="font-serif-zen text-2xl font-medium">
              Hồ đang nghỉ ngơi, hãy thử lại sau.
            </p>
            <p className="mt-2 text-sm text-[#EDE6D8]/80">
              Trình duyệt hiện chưa hỗ trợ WebGL để hiển thị mặt hồ 3D.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="zen-btn-primary mt-5 text-sm"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              <span>Quay lại Bình yên</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          tabIndex={0}
          role="application"
          aria-roledescription="Hồ cá koi tương tác"
          aria-label="Một hồ cá koi yên tĩnh, cá bơi chậm. Dùng phím mũi tên để di chuyển điểm thả và Space để thả hạt."
          onKeyDown={handleCanvasKeyDown}
          style={{ touchAction: mode === 'feed' ? 'none' : 'pan-y' }}
          className="h-full w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8FA391]"
        />
      )}

      {/* Top Minimal Floating Bar */}
      <div className="pointer-events-none fixed left-0 right-0 top-0 z-10 flex items-start justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Quay lại trang Bình yên"
          className={`pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${pillSurfaceClass} ${subtleBtnHoverClass}`}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span>Bình yên</span>
        </button>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          {/* Day / Evening Lighting Preset Switch */}
          <button
            type="button"
            onClick={handleTogglePreset}
            aria-label={isNight ? 'Chuyển ánh sáng hồ sang Ban ngày' : 'Chuyển ánh sáng hồ sang Chiều tối'}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-colors ${pillSurfaceClass} ${subtleBtnHoverClass}`}
          >
            {isNight ? (
              <Moon className="h-3.5 w-3.5 text-[#E8A85A]" strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[#7A6246]" strokeWidth={1.6} aria-hidden="true" />
            )}
            <span>{isNight ? 'Chiều tối' : 'Ban ngày'}</span>
          </button>

          {/* Koi Pond Water Ambience Toggle (Default OFF) */}
          <button
            type="button"
            onClick={() => void handleToggleSound()}
            disabled={narrationSettings.muted}
            aria-pressed={soundEnabled && !narrationSettings.muted}
            title="Tiếng nước Hồ Koi · Freesound: Bee09 (#326630 · CC BY-NC 3.0)"
            aria-label={
              narrationSettings.muted
                ? 'Âm thanh đang tắt ở thanh điều hướng trên'
                : soundEnabled
                  ? 'Tắt tiếng nước hồ Koi'
                  : 'Bật tiếng nước hồ Koi'
            }
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-colors disabled:opacity-55 ${
              soundEnabled && !narrationSettings.muted
                ? `${activePillItemClass} border border-transparent shadow-sm`
                : `${pillSurfaceClass} ${subtleBtnHoverClass}`
            }`}
          >
            {soundEnabled && !narrationSettings.muted ? (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {soundEnabled && !narrationSettings.muted ? 'Tiếng nước' : 'Tĩnh âm'}
            </span>
          </button>

          {/* Optional Quiet Timer (Mode 1) */}
          {mode === 'sit' && (
            <div ref={timerMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={timerMenuOpen}
                aria-controls={timerPopoverId}
                aria-label="Hẹn giờ ngồi tĩnh lặng"
                onClick={() => setTimerMenuOpen((prev) => !prev)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-colors ${
                  timerMinutes > 0
                    ? `${activePillItemClass} border border-transparent shadow-sm`
                    : `${pillSurfaceClass} ${subtleBtnHoverClass}`
                }`}
              >
                <Timer className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>{timerMinutes > 0 ? `${timerMinutes}p` : 'Hẹn giờ'}</span>
                {timerMinutes > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#A3BE97]" aria-hidden="true" />
                )}
              </button>

              {timerMenuOpen && (
                <div
                  id={timerPopoverId}
                  role="menu"
                  aria-label="Chọn thời lượng ngồi tĩnh lặng"
                  className={`absolute right-0 top-full z-20 mt-2 w-44 rounded-2xl p-2 ${pillSurfaceClass}`}
                >
                  <p className="px-2.5 pb-1.5 pt-1 text-[11px] opacity-75">
                    Khoảng lặng (không đếm ngược)
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {[0, ...CONFIG.breath.timerOptionsMinutes].map((mins) => {
                      const active = timerMinutes === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => handleSelectTimer(mins)}
                          className={`min-h-[38px] rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            active ? activePillItemClass : subtleBtnHoverClass
                          }`}
                        >
                          {mins === 0 ? 'Không hẹn' : `${mins} phút`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mode 1: Breath-with-the-pond gentle controls & subtle breath phrase */}
      {mode === 'sit' && (
        <>
          <div className="pointer-events-none fixed left-3 top-[max(4.15rem,calc(env(safe-area-inset-top)+3.35rem))] z-10 flex flex-wrap items-center gap-2 sm:left-5">
            <button
              type="button"
              aria-pressed={breathEnabled}
              onClick={() => setBreathEnabled((prev) => !prev)}
              className={`pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                breathEnabled
                  ? `${activePillItemClass} border border-transparent shadow-sm`
                  : `${pillSurfaceClass} ${subtleBtnHoverClass}`
              }`}
            >
              <Wind className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>Thở cùng hồ</span>
            </button>

            {breathEnabled && (
              <div
                role="group"
                aria-label="Chọn nhịp thở"
                className={`pointer-events-auto inline-flex items-center rounded-full p-0.5 ${pillSurfaceClass}`}
              >
                {(['4-6', '5-5'] as BreathCadence[]).map((cadence) => {
                  const active = breathCadence === cadence;
                  return (
                    <button
                      key={cadence}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBreathCadence(cadence)}
                      className={`min-h-[34px] rounded-full px-2.5 text-[11px] font-medium transition-colors ${
                        active ? activePillItemClass : subtleBtnHoverClass
                      }`}
                    >
                      {CONFIG.breath.cadences[cadence].label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Very faint breath cue text */}
          {breathEnabled && (
            <div className="pointer-events-none fixed inset-x-0 top-[21%] z-10 flex justify-center sm:top-[16%]">
              <p
                className="font-serif-zen text-lg tracking-widest transition-opacity duration-700 sm:text-xl"
                style={{
                  color: isNight ? 'rgba(237, 230, 216, 0.42)' : 'rgba(246, 241, 231, 0.72)',
                  textShadow: '0 1px 12px rgba(15, 28, 24, 0.38)',
                }}
              >
                {breathPhase === 'in' ? 'Thở vào' : 'Thở ra'}
              </p>
            </div>
          )}

          {/* Gentle timer ending message */}
          {timerCompletionMessage && (
            <div className="pointer-events-none fixed inset-x-4 top-24 z-10 flex justify-center">
              <div
                role="status"
                className={`pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-sm ${pillSurfaceClass}`}
              >
                <span className="font-serif-zen text-base">{timerCompletionMessage}</span>
                <button
                  type="button"
                  onClick={() => setTimerCompletionMessage(null)}
                  className="min-h-[36px] rounded-full px-3 text-xs font-medium opacity-80 hover:opacity-100"
                >
                  Đóng
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Mode 2: Feed Koi calm guidance & 12-pellet gentle completion */}
      {mode === 'feed' && (
        <div className="pointer-events-none fixed left-3 right-3 top-[max(4.15rem,calc(env(safe-area-inset-top)+3.35rem))] z-10 flex flex-col items-start gap-2 sm:left-5 sm:right-5">
          <div
            className={`pointer-events-auto inline-flex flex-wrap items-center gap-2 rounded-full px-3.5 py-1.5 text-xs ${pillSurfaceClass}`}
          >
            <span>Chạm mặt nước để thả hạt · Vuốt nhẹ để tạo sóng</span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span className="font-mono-tabular font-medium">
              Còn {remainingPellets}/{CONFIG.feeding.maxPelletsPerSession}
            </span>
          </div>

          {sessionFull && (
            <div
              role="status"
              className={`pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl px-4 py-3 text-xs sm:text-sm ${pillSurfaceClass}`}
            >
              <span className="font-serif-zen text-base font-medium">
                Các bạn ấy no rồi 🌿
              </span>
              <button
                type="button"
                onClick={() => setMode('sit')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium ${activePillItemClass}`}
              >
                <KoiPondIcon className="h-4 w-4 shrink-0" />
                <span>Ngồi tĩnh lặng cùng hồ</span>
              </button>
              <button
                type="button"
                onClick={handleResetFeedSession}
                className={`inline-flex min-h-[38px] items-center rounded-full px-3 py-1.5 text-xs font-medium ${subtleBtnHoverClass}`}
              >
                Thả lượt mới
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bottom-center frosted mode switcher pill (avoids bottom-right DistressFloatingButton on all viewports) */}
      <div className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2 md:bottom-6 md:left-6 md:translate-x-0 lg:left-1/2 lg:-translate-x-1/2">
        <div
          role="tablist"
          aria-label="Chế độ Hồ Koi"
          className={`pointer-events-auto inline-flex items-center gap-1 rounded-full p-1 ${pillSurfaceClass}`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sit'}
            onClick={() => setMode('sit')}
            className={`min-h-[42px] whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium transition-colors sm:text-sm ${
              mode === 'sit' ? activePillItemClass : subtleBtnHoverClass
            }`}
          >
            Ngồi tĩnh lặng
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'feed'}
            onClick={() => setMode('feed')}
            className={`min-h-[42px] whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium transition-colors sm:text-sm ${
              mode === 'feed' ? activePillItemClass : subtleBtnHoverClass
            }`}
          >
            Cho cá ăn
          </button>
        </div>
      </div>
    </section>
  );

  if (typeof document === 'undefined') return viewContent;
  return createPortal(viewContent, document.body);
};

export default KoiPondView;
