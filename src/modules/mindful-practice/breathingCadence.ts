export interface BreathingCycleTimings {
  inhaleSeconds: number;
  exhaleSeconds: number;
  totalSeconds: number;
}

export interface BreathingPhaseState {
  phase: 'inhale' | 'exhale';
  label: 'Thở vào' | 'Thở ra';
  phaseElapsedSeconds: number;
  phaseDurationSeconds: number;
  phaseRemainingSeconds: number;
}

export function getBreathingCycleTimings(cycleSeconds = 10): BreathingCycleTimings {
  const safeTotal = Math.max(4, Math.round(cycleSeconds));
  if (safeTotal === 10) {
    return { inhaleSeconds: 4, exhaleSeconds: 6, totalSeconds: 10 };
  }
  const inhaleSeconds = Math.max(2, Math.round(safeTotal * 0.4));
  const exhaleSeconds = Math.max(2, safeTotal - inhaleSeconds);
  return {
    inhaleSeconds,
    exhaleSeconds,
    totalSeconds: inhaleSeconds + exhaleSeconds,
  };
}

export function getBreathingPhaseState(
  elapsedSeconds: number,
  inhaleSeconds = 4,
  exhaleSeconds = 6
): BreathingPhaseState {
  const safeInhale = Math.max(1, inhaleSeconds);
  const safeExhale = Math.max(1, exhaleSeconds);
  const total = safeInhale + safeExhale;
  const pos = ((Math.floor(elapsedSeconds) % total) + total) % total;

  if (pos < safeInhale) {
    return {
      phase: 'inhale',
      label: 'Thở vào',
      phaseElapsedSeconds: pos,
      phaseDurationSeconds: safeInhale,
      phaseRemainingSeconds: safeInhale - pos,
    };
  }

  const exhaleElapsed = pos - safeInhale;
  return {
    phase: 'exhale',
    label: 'Thở ra',
    phaseElapsedSeconds: exhaleElapsed,
    phaseDurationSeconds: safeExhale,
    phaseRemainingSeconds: safeExhale - exhaleElapsed,
  };
}
