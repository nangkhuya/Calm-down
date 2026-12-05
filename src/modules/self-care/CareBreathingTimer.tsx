import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Pause, Play, Plus, RotateCcw, Wind } from 'lucide-react';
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
  readBreathingTimerConfig,
  saveBreathingTimerConfig,
  type BreathingTimerConfig,
} from './breathingTimerUtils.ts';

const SVG_SIZE = 220;
const RING_RADIUS = 96;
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

  useEffect(() => {
    if (!isRunning) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    startedAtRef.current = Date.now();

    const tick = () => {
      const start = startedAtRef.current ?? Date.now();
      const nextElapsed = accumulatedMsRef.current + (Date.now() - start);
      const nextState = computeBreathingPhaseState(nextElapsed, config);

      if (nextState.isComplete && config.targetCycles > 0) {
        const finalMs = config.targetCycles * totalCycleMs;
        accumulatedMsRef.current = finalMs;
        startedAtRef.current = null;
        setElapsedMs(finalMs);
        setIsRunning(false);
        return;
      }

      setElapsedMs(nextElapsed);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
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
      setConfig((prev) => {
        const next = saveBreathingTimerConfig(updater(prev));
        return next;
      });
    },
    [stopAndResetTimer]
  );

  const handleTogglePlayPause = () => {
    if (phaseState.isComplete) {
      accumulatedMsRef.current = 0;
      startedAtRef.current = null;
      setElapsedMs(0);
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
      className="zen-card p-5 sm:p-7"
    >
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 md:gap-8">
        {/* Visual Breathing Orb + Ring */}
        <div className="flex flex-col items-center justify-center md:col-span-5">
          <div className="relative flex h-[220px] w-[220px] shrink-0 items-center justify-center sm:h-[232px] sm:w-[232px]">
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={SVG_SIZE / 2}
                cy={SVG_SIZE / 2}
                r={RING_RADIUS}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth={4}
              />
              <circle
                cx={SVG_SIZE / 2}
                cy={SVG_SIZE / 2}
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

            {/* Expanding/Contracting Visual Breath Sphere */}
            <div
              aria-hidden="true"
              style={{
                transform: `scale(${visualOrbScale.toFixed(4)})`,
              }}
              className={`pointer-events-none absolute inset-4 rounded-full border border-sage/25 bg-mist/90 shadow-[inset_0_0_24px_rgba(95,122,107,0.12)] origin-center ${
                isRunning || prefersReduced ? '' : 'transition-transform duration-300 ease-out'
              }`}
            >
              <div
                className={`absolute inset-4 rounded-full border border-sage/20 ${
                  phaseState.phase === 'inhale' && !isIdleAtZero && !phaseState.isComplete
                    ? 'bg-sage/20'
                    : 'bg-sage/12'
                }`}
              />
            </div>

            {/* Central Readout */}
            <div className="pointer-events-none relative z-10 flex flex-col items-center justify-center px-4 text-center">
              <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
                {displayTitle}
              </span>
              <span className="mt-1 font-mono-tabular text-4xl font-semibold leading-none tracking-tight text-ink">
                {displayCountdown}
              </span>
              <span className="mt-1.5 whitespace-nowrap font-mono-tabular text-xs text-ink-soft">
                {cycleSubLabel}
              </span>
            </div>
          </div>

          <p className="mt-2 font-mono-tabular text-xs text-ink-faint">
            Hít {config.inhaleSeconds}s · Thở {config.exhaleSeconds}s
          </p>
        </div>

        {/* Custom Controls */}
        <div className="space-y-5 md:col-span-7">
          <div className="space-y-1.5">
            <p className="zen-label inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-[#7D1E2E] dark:text-[#DF7A84]">
              <Wind className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Tiếp đất nhanh</span>
            </p>
            <h2
              id="care-breathing-heading"
              className="font-serif-zen text-2xl font-medium text-ink sm:text-[1.625rem]"
            >
              Nhịp thở tùy chỉnh
            </h2>
            <p className="text-sm leading-relaxed text-ink-soft">
              Điều chỉnh số giây hít vào và thở ra để ổn định nhịp tim và đưa tâm trí trở về hiện tại.
            </p>
          </div>

          {/* Quick Presets */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-soft">Nhịp gợi ý</span>
            <div className="flex flex-wrap gap-2">
              {BREATHING_PRESETS.map((preset) => {
                const isSelected =
                  config.inhaleSeconds === preset.inhaleSeconds &&
                  config.exhaleSeconds === preset.exhaleSeconds;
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
                    className={`min-h-[40px] cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-sage-deep bg-mist text-sage-deep'
                        : 'border-hairline bg-paper text-ink-soft hover:border-sage/50 hover:text-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Inhale / Exhale Steppers */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-hairline bg-paper px-3.5 py-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">Hít vào</span>
                <span className="font-mono-tabular text-ink-faint">
                  {BREATHING_INHALE_MIN}–{BREATHING_INHALE_MAX}s
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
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
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-surface text-ink transition-colors hover:border-sage/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <span className="font-mono-tabular text-lg font-semibold text-ink">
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
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-surface text-ink transition-colors hover:border-sage/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-hairline bg-paper px-3.5 py-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">Thở ra</span>
                <span className="font-mono-tabular text-ink-faint">
                  {BREATHING_EXHALE_MIN}–{BREATHING_EXHALE_MAX}s
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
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
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-surface text-ink transition-colors hover:border-sage/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <span className="font-mono-tabular text-lg font-semibold text-ink">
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
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-surface text-ink transition-colors hover:border-sage/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Cycle Count Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-soft">Số nhịp thực hành</span>
            <div className="grid grid-cols-4 gap-2">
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
                    className={`min-h-[40px] cursor-pointer rounded-xl border px-2 py-1.5 font-mono-tabular text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-sage-deep bg-mist text-sage-deep'
                        : 'border-hairline bg-paper text-ink-soft hover:border-sage/50 hover:text-ink'
                    }`}
                  >
                    {target === 0 ? 'Tự do' : `${target} nhịp`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Start / Pause / Reset */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleTogglePlayPause}
              className="zen-btn-primary min-h-[44px] flex-1 justify-center px-5 text-sm sm:flex-none"
            >
              {phaseState.isComplete ? (
                <>
                  <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Thở lại từ đầu</span>
                </>
              ) : isRunning ? (
                <>
                  <Pause className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Tạm dừng</span>
                </>
              ) : elapsedMs > 0 ? (
                <>
                  <Play className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Tiếp tục</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Bắt đầu</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={stopAndResetTimer}
              disabled={isIdleAtZero}
              className="zen-btn-secondary min-h-[44px] px-4 text-sm disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-4 w-4 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
              <span>Đặt lại</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
