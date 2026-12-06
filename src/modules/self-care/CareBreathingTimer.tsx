import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Wind,
} from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  BREATHING_CYCLE_TARGETS,
  BREATHING_EXHALE_MAX,
  BREATHING_EXHALE_MIN,
  BREATHING_INHALE_MAX,
  BREATHING_INHALE_MIN,
  BREATHING_PRESETS,
  clampExhaleSeconds,
  clampInhaleSeconds,
  computeBreathingPhaseState,
  formatBreathingSummary,
  formatBreathingTotalDuration,
  readBreathingTimerConfig,
  saveBreathingTimerConfig,
  type BreathingTimerConfig,
} from './breathingTimerUtils.ts';

const SVG_SIZE = 220;
const SVG_CENTER = SVG_SIZE / 2;
const RING_RADIUS = 96;
const INNER_GUIDE_RADIUS = 82;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const CareBreathingTimer: React.FC = () => {
  const { preferences } = usePreferences();
  const osReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prefersReduced = preferences.reducedOtherMotion || osReducedMotion;

  const [config, setConfig] = useState<BreathingTimerConfig>(() => readBreathingTimerConfig());
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const accumulatedMsRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastPhaseKeyRef = useRef<string>('idle');

  const phaseState = useMemo(
    () => computeBreathingPhaseState(elapsedMs, config),
    [elapsedMs, config]
  );

  const isIdleAtZero = !isRunning && elapsedMs === 0;
  const totalCycleMs = (config.inhaleSeconds + config.exhaleSeconds) * 1000;
  const totalDurationLabel = useMemo(() => formatBreathingTotalDuration(config), [config]);
  const summaryLabel = useMemo(() => formatBreathingSummary(config), [config]);

  const activePreset = useMemo(
    () =>
      BREATHING_PRESETS.find(
        (preset) =>
          preset.inhaleSeconds === config.inhaleSeconds &&
          preset.exhaleSeconds === config.exhaleSeconds
      ) ?? null,
    [config.exhaleSeconds, config.inhaleSeconds]
  );

  useEffect(() => {
    if (!isRunning) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    startedAtRef.current = Date.now();

    const syncElapsed = () => {
      const start = startedAtRef.current ?? Date.now();
      const nextElapsed = accumulatedMsRef.current + (Date.now() - start);
      const nextState = computeBreathingPhaseState(nextElapsed, config);

      if (nextState.isComplete && config.targetCycles > 0) {
        const finalMs = config.targetCycles * totalCycleMs;
        accumulatedMsRef.current = finalMs;
        startedAtRef.current = null;
        setElapsedMs(finalMs);
        setIsRunning(false);
        return false;
      }

      setElapsedMs(nextElapsed);
      return true;
    };

    const tick = () => {
      if (syncElapsed()) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        syncElapsed();
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isRunning, config, totalCycleMs]);

  useEffect(() => {
    if (isIdleAtZero) {
      lastPhaseKeyRef.current = 'idle';
      return;
    }
    if (phaseState.isComplete) {
      if (lastPhaseKeyRef.current !== 'complete') {
        lastPhaseKeyRef.current = 'complete';
        setAnnouncement(`Đã hoàn thành ${phaseState.completedCycles} nhịp thở.`);
      }
      return;
    }
    const key = `${phaseState.phase}-${phaseState.currentCycle}`;
    if (lastPhaseKeyRef.current !== key) {
      lastPhaseKeyRef.current = key;
      setAnnouncement(`${phaseState.phaseLabel}, nhịp ${phaseState.currentCycle}.`);
    }
  }, [isIdleAtZero, phaseState]);

  const stopAndResetTimer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    accumulatedMsRef.current = 0;
    startedAtRef.current = null;
    setIsRunning(false);
    setElapsedMs(0);
    setAnnouncement('');
  }, []);

  const updateConfig = useCallback(
    (updater: (prev: BreathingTimerConfig) => BreathingTimerConfig) => {
      stopAndResetTimer();
      setConfig((prev) => saveBreathingTimerConfig(updater(prev)));
    },
    [stopAndResetTimer]
  );

  const handleTogglePlayPause = () => {
    if (phaseState.isComplete) {
      accumulatedMsRef.current = 0;
      startedAtRef.current = null;
      setElapsedMs(0);
      setControlsOpen(false);
      setIsRunning(true);
      return;
    }

    if (isRunning) {
      if (startedAtRef.current !== null) {
        accumulatedMsRef.current += Date.now() - startedAtRef.current;
        startedAtRef.current = null;
      }
      setElapsedMs(accumulatedMsRef.current);
      setIsRunning(false);
      return;
    }

    setControlsOpen(false);
    setIsRunning(true);
  };

  const ringProgress = isIdleAtZero
    ? 0
    : phaseState.isComplete
      ? 1
      : phaseState.phaseProgress;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - ringProgress);
  const ringStrokeColor =
    phaseState.isComplete || phaseState.phase === 'inhale' || isIdleAtZero
      ? 'var(--sage-deep)'
      : 'var(--sage)';

  const visualOrbScale = prefersReduced
    ? 0.86
    : isIdleAtZero
      ? 0.66
      : phaseState.orbScale;

  const displayTitle = isIdleAtZero ? 'Sẵn sàng' : phaseState.phaseLabel;
  const displayCountdown = isIdleAtZero
    ? `${config.inhaleSeconds}s`
    : phaseState.isComplete
      ? `${phaseState.completedCycles}/${config.targetCycles}`
      : `${phaseState.remainingSeconds}s`;

  const cycleSubLabel = phaseState.isComplete
    ? `Xong ${phaseState.completedCycles} nhịp`
    : config.targetCycles > 0
      ? `Nhịp ${phaseState.currentCycle} / ${config.targetCycles}`
      : `Nhịp ${phaseState.currentCycle} · Tự do`;

  return (
    <section
      aria-labelledby="care-breathing-heading"
      className="zen-card p-4 sm:p-5 lg:p-6"
    >
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center md:gap-x-7 md:gap-y-4 lg:gap-x-9">
        {/* Header Zone */}
        <div className="min-w-0 space-y-1.5 text-center md:col-span-7 md:col-start-6 md:row-start-1 md:text-left">
          <div className="flex flex-col items-center gap-1 md:flex-row md:flex-wrap md:items-center md:gap-x-2">
            <p className="zen-label inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.14em] text-[#7D1E2E] dark:text-[#DF7A84] sm:text-[11px]">
              <Wind className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Tiếp đất nhanh</span>
            </p>
            <span aria-hidden="true" className="hidden text-ink-faint md:inline">
              ·
            </span>
            <span className="font-mono-tabular text-[11px] text-ink-soft sm:text-xs">
              {summaryLabel}
            </span>
          </div>

          <h2
            id="care-breathing-heading"
            className="font-serif-zen text-[1.3rem] font-medium leading-tight text-ink sm:text-[1.45rem] lg:text-[1.6rem]"
          >
            Nhịp thở tùy chỉnh
          </h2>

          <p className="mx-auto max-w-md text-xs leading-relaxed text-ink-soft sm:text-[13px] md:mx-0">
            Theo dõi vòng thở nhẹ nhàng để ổn định nhịp tim; mở phần tùy chỉnh khi bạn muốn đổi nhịp.
          </p>
        </div>

        {/* Dominant Visual Anchor: Breathing Orb Stage */}
        <div className="flex flex-col items-center justify-center md:col-span-5 md:col-start-1 md:row-span-2 md:row-start-1 md:self-center">
          <div className="relative flex h-[176px] w-[176px] shrink-0 items-center justify-center sm:h-[196px] sm:w-[196px] lg:h-[214px] lg:w-[214px]">
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={SVG_CENTER}
                cy={SVG_CENTER}
                r={RING_RADIUS}
                fill="none"
                stroke="var(--hairline)"
                strokeWidth={3.5}
              />
              <circle
                cx={SVG_CENTER}
                cy={SVG_CENTER}
                r={INNER_GUIDE_RADIUS}
                fill="none"
                stroke="var(--hairline)"
                strokeWidth={1}
                strokeDasharray="2 6"
                opacity={0.65}
              />
              <line x1={SVG_CENTER} y1={4} x2={SVG_CENTER} y2={11} stroke="var(--ink-faint)" strokeWidth={1.5} strokeLinecap="round" opacity={0.45} />
              <line x1={SVG_SIZE - 4} y1={SVG_CENTER} x2={SVG_SIZE - 11} y2={SVG_CENTER} stroke="var(--ink-faint)" strokeWidth={1.5} strokeLinecap="round" opacity={0.45} />
              <line x1={SVG_CENTER} y1={SVG_SIZE - 4} x2={SVG_CENTER} y2={SVG_SIZE - 11} stroke="var(--ink-faint)" strokeWidth={1.5} strokeLinecap="round" opacity={0.45} />
              <line x1={4} y1={SVG_CENTER} x2={11} y2={SVG_CENTER} stroke="var(--ink-faint)" strokeWidth={1.5} strokeLinecap="round" opacity={0.45} />

              <circle
                cx={SVG_CENTER}
                cy={SVG_CENTER}
                r={RING_RADIUS}
                fill="none"
                stroke={ringStrokeColor}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                className={isRunning ? '' : 'transition-[stroke-dashoffset] duration-300 ease-out'}
              />
            </svg>

            <div
              aria-hidden="true"
              style={{
                transform: `scale(${visualOrbScale.toFixed(4)})`,
              }}
              className={`pointer-events-none absolute inset-3.5 origin-center rounded-full border border-sage/30 bg-mist/90 shadow-[inset_0_0_22px_rgba(95,122,107,0.14)] sm:inset-4 ${
                isRunning ? 'will-change-transform' : prefersReduced ? '' : 'transition-transform duration-300 ease-out'
              }`}
            >
              <div
                className={`absolute inset-3.5 rounded-full border border-sage/20 sm:inset-4 ${
                  phaseState.phase === 'inhale' && !isIdleAtZero && !phaseState.isComplete
                    ? 'bg-sage/22'
                    : 'bg-sage/12'
                }`}
              />
            </div>

            <div className="pointer-events-none relative z-10 flex flex-col items-center justify-center px-3 text-center">
              <span className="whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sage-deep sm:text-[11px]">
                {displayTitle}
              </span>
              <span className="mt-0.5 font-mono-tabular text-[2rem] font-semibold leading-none tracking-tight text-ink sm:mt-1 sm:text-[2.3rem] lg:text-[2.5rem]">
                {displayCountdown}
              </span>
              <span className="mt-1 whitespace-nowrap font-mono-tabular text-[11px] text-ink-soft sm:text-xs">
                {cycleSubLabel}
              </span>
            </div>
          </div>

          {config.targetCycles > 0 && (
            <div
              aria-hidden="true"
              className="mt-2.5 flex w-32 items-center gap-1 sm:w-36"
            >
              {Array.from({ length: config.targetCycles }, (_, index) => {
                const isDone =
                  phaseState.isComplete || index < phaseState.completedCycles;
                const isCurrent =
                  !isIdleAtZero &&
                  !phaseState.isComplete &&
                  index === phaseState.completedCycles;
                return (
                  <span
                    key={index}
                    className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                      isDone
                        ? 'bg-sage-deep'
                        : isCurrent
                          ? 'bg-sage/55'
                          : 'bg-hairline'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Actions + Collapsible Controls Zone */}
        <div className="min-w-0 space-y-3.5 md:col-span-7 md:col-start-6 md:row-start-2">
          {/* Primary Action Bar + Quiet Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlayPause}
              className="zen-btn-primary min-h-[44px] flex-1 justify-center whitespace-nowrap px-5 text-sm sm:flex-none sm:min-w-[148px]"
            >
              {phaseState.isComplete ? (
                <>
                  <RotateCcw className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Thở lại từ đầu</span>
                </>
              ) : isRunning ? (
                <>
                  <Pause className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Tạm dừng</span>
                </>
              ) : elapsedMs > 0 ? (
                <>
                  <Play className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Tiếp tục</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Bắt đầu</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={stopAndResetTimer}
              disabled={isIdleAtZero}
              aria-label="Đặt lại nhịp thở"
              className="zen-btn-secondary min-h-[44px] shrink-0 whitespace-nowrap px-3.5 text-xs sm:px-4 sm:text-sm disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-4 w-4 shrink-0 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
              <span>Đặt lại</span>
            </button>

            <button
              type="button"
              onClick={() => setControlsOpen((prev) => !prev)}
              aria-expanded={controlsOpen}
              aria-controls="care-breathing-controls"
              className={`inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-medium whitespace-nowrap transition-colors sm:w-auto ${
                controlsOpen
                  ? 'border-sage-deep/40 bg-mist text-sage-deep'
                  : 'border-hairline bg-paper/75 text-ink-soft hover:border-sage/40 hover:text-ink'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{controlsOpen ? 'Ẩn tùy chỉnh' : 'Tùy chỉnh'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                  controlsOpen ? 'rotate-180' : ''
                }`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Collapsible Options Panel (hidden by default so breath stage stays calm & uncluttered) */}
          {controlsOpen && (
            <div
              id="care-breathing-controls"
              className="animate-view-enter space-y-3.5 border-t border-hairline pt-3.5"
            >
              {/* Quick Presets Segmented Control */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-ink-soft">Nhịp gợi ý</span>
                  <span className="text-[11px] text-ink-faint">
                    {activePreset ? activePreset.label : 'Tùy chỉnh riêng'}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Nhịp gợi ý"
                  className="grid grid-cols-3 gap-1 rounded-xl bg-paper/80 p-1"
                >
                  {BREATHING_PRESETS.map((preset) => {
                    const isSelected = activePreset?.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            inhaleSeconds: preset.inhaleSeconds,
                            exhaleSeconds: preset.exhaleSeconds,
                          }))
                        }
                        className={`min-h-[44px] min-w-0 cursor-pointer truncate rounded-lg px-1 text-[10.5px] font-medium whitespace-nowrap transition-colors sm:px-2 sm:text-xs ${
                          isSelected
                            ? 'bg-surface text-sage-deep shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-sage-deep/30'
                            : 'text-ink-soft hover:text-ink'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inhale / Exhale Steppers separated cleanly by whitespace & hairline */}
              <div className="grid grid-cols-2 gap-3 border-t border-hairline/70 pt-3">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
                    <span className="font-medium text-ink">Hít vào</span>
                    <span className="font-mono-tabular text-ink-faint">
                      {BREATHING_INHALE_MIN}–{BREATHING_INHALE_MAX}s
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 rounded-xl bg-paper/80 p-1">
                    <button
                      type="button"
                      aria-label="Giảm thời gian hít vào"
                      disabled={config.inhaleSeconds <= BREATHING_INHALE_MIN}
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          inhaleSeconds: clampInhaleSeconds(prev.inhaleSeconds - 1),
                        }))
                      }
                      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:text-sage-deep disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <span className="min-w-[3ch] text-center font-mono-tabular text-base font-semibold text-ink sm:text-lg">
                      {config.inhaleSeconds}s
                    </span>
                    <button
                      type="button"
                      aria-label="Tăng thời gian hít vào"
                      disabled={config.inhaleSeconds >= BREATHING_INHALE_MAX}
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          inhaleSeconds: clampInhaleSeconds(prev.inhaleSeconds + 1),
                        }))
                      }
                      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:text-sage-deep disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
                    <span className="font-medium text-ink">Thở ra</span>
                    <span className="font-mono-tabular text-ink-faint">
                      {BREATHING_EXHALE_MIN}–{BREATHING_EXHALE_MAX}s
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 rounded-xl bg-paper/80 p-1">
                    <button
                      type="button"
                      aria-label="Giảm thời gian thở ra"
                      disabled={config.exhaleSeconds <= BREATHING_EXHALE_MIN}
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          exhaleSeconds: clampExhaleSeconds(prev.exhaleSeconds - 1),
                        }))
                      }
                      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:text-sage-deep disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <span className="min-w-[3ch] text-center font-mono-tabular text-base font-semibold text-ink sm:text-lg">
                      {config.exhaleSeconds}s
                    </span>
                    <button
                      type="button"
                      aria-label="Tăng thời gian thở ra"
                      disabled={config.exhaleSeconds >= BREATHING_EXHALE_MAX}
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          exhaleSeconds: clampExhaleSeconds(prev.exhaleSeconds + 1),
                        }))
                      }
                      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:text-sage-deep disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Cycle Target Segmented Control */}
              <div className="space-y-1.5 border-t border-hairline/70 pt-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-ink-soft">Số nhịp thực hành</span>
                  <span className="font-mono-tabular text-[11px] text-ink-faint">
                    {totalDurationLabel ? `Khoảng ${totalDurationLabel}` : 'Không giới hạn'}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Số nhịp thực hành"
                  className="grid grid-cols-4 gap-1 rounded-xl bg-paper/80 p-1"
                >
                  {BREATHING_CYCLE_TARGETS.map((target) => {
                    const isSelected = config.targetCycles === target;
                    return (
                      <button
                        key={target}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            targetCycles: target,
                          }))
                        }
                        className={`min-h-[44px] min-w-0 cursor-pointer truncate rounded-lg px-1.5 font-mono-tabular text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
                          isSelected
                            ? 'bg-surface text-sage-deep shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-sage-deep/30'
                            : 'text-ink-soft hover:text-ink'
                        }`}
                      >
                        {target === 0 ? 'Tự do' : `${target} nhịp`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
