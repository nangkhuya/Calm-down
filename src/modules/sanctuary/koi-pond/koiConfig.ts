import type { ResolvedTheme } from '../../../config/themeConfig.ts';

export type KoiPatternId = 'kohaku' | 'sanke' | 'showa' | 'ogon' | 'platinum';

export interface KoiRosterSpec {
  variant: KoiPatternId;
  seed: number;
  scale: number;
  depth: number;
  finScale: number;
}

/**
 * Centralized Koi simulation & rendering constants (all distances/speeds in BL = Body Length of each fish).
 */
export const KOI_CONFIG = {
  geometry: {
    baseBodyLength: 1.0,
    headPivotS: 0.2,
    bodyLengthSegments: 28,
    bodyRadialSegments: 10,
    maxWidthBL: 0.22,
    peakWidthS: 0.3,
    peduncleWidthBL: 0.05,
    peduncleS: 0.72,
    tailTipWidthBL: 0.032,
    heightToWidthRatio: 0.85,
    caudalLengthBL: 0.22,
    caudalWidthBL: 0.3,
    caudalSegmentsSpan: 6,
    caudalSegmentsLength: 4,
    pectoralLengthBL: 0.18,
    pectoralHingeS: 0.22,
    pelvicLengthBL: 0.1,
    pelvicHingeS: 0.48,
    dorsalLengthBL: 0.3,
    dorsalStartS: 0.34,
    dorsalHeightBL: 0.105,
    butterflyFinScale: 1.4,
    finAlphaBase: 0.84,
  },
  atlas: {
    width: 1024,
    height: 512,
    cols: 4,
    rows: 2,
    tileInsetPx: 2,
  },
  swim: {
    wavelengthBL: 1.1,
    ampHeadCoeff: 0.08,
    ampMidCoeff: 0.12,
    ampTailCoeff: 0.8,
    kappaStartS: 0.15,
    kappaClampPerBL: 1.6,
    speedPulseAmp: 0.06,
    rollGain: 0.12,
    rollMaxRad: 0.25,
    yawJitterMaxRad: 0.04,
    jitterPercent: 0.1,
    caudalPhaseLagRad: 0.5,
    pectoralIdleFreqHz: 0.9,
    pectoralIdleAmpRad: (18 * Math.PI) / 180,
    smoothTau: {
      ampSec: 0.24,
      freqSec: 0.26,
      kappaSec: 0.22,
      rollSec: 0.24,
      finSec: 0.22,
    },
    states: {
      IDLE: {
        speedMinBL: 0.05,
        speedMaxBL: 0.25,
        freqHz: 0.5,
        ampMaxBL: 0.03,
        durationMinSec: 2.0,
        durationMaxSec: 5.0,
      },
      CRUISE: {
        speedMinBL: 0.7,
        speedMaxBL: 1.1,
        freqMinHz: 1.2,
        freqMaxHz: 1.8,
        ampMinBL: 0.1,
        ampMaxBL: 0.12,
        durationMinSec: 6.0,
        durationMaxSec: 14.0,
      },
      GLIDE: {
        ampMaxBL: 0.02,
        freqHz: 0.65,
        durationMinSec: 0.6,
        durationMaxSec: 1.5,
      },
      BURST: {
        speedMinBL: 3.0,
        speedMaxBL: 4.0,
        freqMinHz: 3.0,
        freqMaxHz: 4.0,
        ampMaxBL: 0.18,
        durationMinSec: 0.4,
        durationMaxSec: 0.6,
        cStartSec: 0.15,
      },
    },
  },
  steering: {
    maxDtSec: 1 / 30,
    turnTauSec: 0.25,
    accelTauSec: 0.5,
    decelTauSec: 1.2,
    maxTurnRateIdle: 0.8,
    maxTurnRateCruise: 1.2,
    maxTurnRateCStart: 5.0,
  },
  roster: [
    { variant: 'kohaku', seed: 1011, scale: 1.16, depth: -0.26, finScale: 1.0 },
    { variant: 'sanke', seed: 2029, scale: 0.96, depth: -0.34, finScale: 1.0 },
    { variant: 'ogon', seed: 3041, scale: 1.08, depth: -0.29, finScale: 1.4 },
    { variant: 'showa', seed: 4073, scale: 1.02, depth: -0.41, finScale: 1.0 },
    { variant: 'platinum', seed: 5099, scale: 0.88, depth: -0.32, finScale: 1.4 },
    { variant: 'kohaku', seed: 6113, scale: 0.84, depth: -0.44, finScale: 1.0 },
    { variant: 'sanke', seed: 7127, scale: 1.12, depth: -0.37, finScale: 1.0 },
  ] as readonly KoiRosterSpec[],
} as const;

export type KoiMode = 'sit' | 'feed';
export type KoiLightingPreset = 'day' | 'night';
export type BreathCadence = '4-6' | '5-5';

export interface LightingPalette {
  id: KoiLightingPreset;
  label: string;
  pondShallowHex: string;
  pondDeepHex: string;
  floorStoneHex: string;
  floorMossHex: string;
  causticColorHex: string;
  causticIntensity: number;
  skyReflectionHex: string;
  fresnelStrength: number;
  glintColorHex: string;
  glintIntensity: number;
  lanternGlowHex: string;
  lanternGlowIntensity: number;
  ambientLightHex: string;
  ambientLightIntensity: number;
  keyLightHex: string;
  keyLightIntensity: number;
  fogHex: string;
  vignetteStrength: number;
}

export interface QualityTierConfig {
  tier: number;
  label: string;
  causticOctaves: 1 | 2;
  maxRipples: number;
  fishCount: number;
  renderTargetScale: number;
  maxDprScale: number;
}

export const CONFIG = {
  pond: {
    halfWidth: 5.6,
    halfDepth: 3.6,
    cornerRadius: 1.45,
    waterY: 0,
    floorY: -0.78,
    dockOffsetDesktop: { x: -3.95, z: 0.1 },
    dockOffsetMobile: { x: -1.45, z: 2.35 },
    dockWidth: 2.05,
    dockLength: 2.95,
    pebbleCount: 84,
    boulderCount: 28,
  },
  fish: {
    count: 7,
    speedMin: 0.42,
    speedMax: 0.72,
    feedSpeedMax: 1.18,
    turnRateRadPerSec: 1.9,
    arriveRadius: 0.14,
    arriveSlowRadius: 1.15,
    peckDurationSec: 0.32,
    avoidRadius: 1.35,
    avoidForce: 0.68,
    separationRadius: 0.65,
    separationForce: 0.55,
    sizeMin: 0.8,
    sizeMax: 1.2,
    spineSegments: 14,
    swimWaveFreqBase: 5.2,
    swimWaveAmpBase: 0.085,
    shadowOffset: { x: 0.24, z: 0.28 },
    shadowOpacity: 0.32,
  },
  ripples: {
    maxActive: 24,
    lifeSec: 3.6,
    waveSpeed: 1.45,
    wavelength: 0.44,
    strength: 0.052,
    ambientIntervalMinSec: 2.8,
    ambientIntervalMaxSec: 6.2,
    swipeThrottleMs: 75,
  },
  water: {
    refractionStrength: 0.024,
    microWaveAmp: 0.004,
    microWaveSpeed: 0.24,
    renderTargetScale: 0.5,
  },
  breath: {
    defaultCadence: '4-6' as BreathCadence,
    cadences: {
      '4-6': { inSec: 4, outSec: 6, label: '4–6' },
      '5-5': { inSec: 5, outSec: 5, label: '5–5' },
    },
    figureScaleAmp: 0.015,
    timerOptionsMinutes: [1, 3, 5, 10] as const,
  },
  feeding: {
    maxActivePellets: 6,
    maxPelletsPerSession: 12,
    dropCooldownMs: 300,
    pelletDissolveSec: 22,
    maxFishPerPellet: 2,
    pelletColorHex: '#c8723a',
  },
  performance: {
    dprCapMobile: 1.5,
    dprCapDesktop: 2,
    dprCapSoftwareGl: 1,
    qualityCheckIntervalSec: 2,
    fpsLowThreshold: 45,
    weakDeviceFpsCap: 30,
    parallaxMaxDeg: 2.4,
    presetTransitionSec: 1.2,
  },
  audio: {
    ambientWaterGain: 0.72,
    plopGain: 0.18,
    peckGain: 0.11,
    bellGain: 0.22,
  },
  presets: {
    day: {
      id: 'day',
      label: 'Ban ngày',
      pondShallowHex: '#73cbb9',
      pondDeepHex: '#2f8c80',
      floorStoneHex: '#a7b09d',
      floorMossHex: '#638f69',
      causticColorHex: '#e2faef',
      causticIntensity: 0.34,
      skyReflectionHex: '#dff0e7',
      fresnelStrength: 0.26,
      glintColorHex: '#fff9eb',
      glintIntensity: 0.26,
      lanternGlowHex: '#e6c289',
      lanternGlowIntensity: 0.03,
      ambientLightHex: '#f4f8f4',
      ambientLightIntensity: 1.48,
      keyLightHex: '#fff8ea',
      keyLightIntensity: 1.52,
      fogHex: '#425245',
      vignetteStrength: 0.14,
    } satisfies LightingPalette,
    night: {
      id: 'night',
      label: 'Chiều tối',
      pondShallowHex: '#254a42',
      pondDeepHex: '#0d231f',
      floorStoneHex: '#424c42',
      floorMossHex: '#283d2e',
      causticColorHex: '#79a898',
      causticIntensity: 0.16,
      skyReflectionHex: '#2c3d3c',
      fresnelStrength: 0.22,
      glintColorHex: '#f0ce93',
      glintIntensity: 0.22,
      lanternGlowHex: '#e8a85a',
      lanternGlowIntensity: 0.3,
      ambientLightHex: '#8da398',
      ambientLightIntensity: 0.72,
      keyLightHex: '#f3d1a4',
      keyLightIntensity: 0.94,
      fogHex: '#151b18',
      vignetteStrength: 0.3,
    } satisfies LightingPalette,
  },
  qualityTiers: [
    {
      tier: 0,
      label: 'Đầy đủ',
      causticOctaves: 2,
      maxRipples: 24,
      fishCount: 7,
      renderTargetScale: 0.5,
      maxDprScale: 1,
    },
    {
      tier: 1,
      label: 'Mượt vừa',
      causticOctaves: 1,
      maxRipples: 20,
      fishCount: 7,
      renderTargetScale: 0.5,
      maxDprScale: 1,
    },
    {
      tier: 2,
      label: 'Tiết kiệm',
      causticOctaves: 1,
      maxRipples: 14,
      fishCount: 5,
      renderTargetScale: 0.42,
      maxDprScale: 0.85,
    },
    {
      tier: 3,
      label: 'Tĩnh tối giản',
      causticOctaves: 1,
      maxRipples: 10,
      fishCount: 4,
      renderTargetScale: 0.35,
      maxDprScale: 0.72,
    },
  ] satisfies QualityTierConfig[],
} as const;

export interface Vec2 {
  x: number;
  z: number;
}

/**
 * Signed distance to the rounded-rectangle inner pond basin.
 * Negative values are inside open water; positive values are outside / on bank.
 */
export function computePondSdf(
  x: number,
  z: number,
  halfWidth: number = CONFIG.pond.halfWidth,
  halfDepth: number = CONFIG.pond.halfDepth,
  cornerRadius: number = CONFIG.pond.cornerRadius
): number {
  const innerW = Math.max(0.2, halfWidth - cornerRadius);
  const innerD = Math.max(0.2, halfDepth - cornerRadius);
  const qx = Math.abs(x) - innerW;
  const qz = Math.abs(z) - innerD;
  const outX = Math.max(qx, 0);
  const outZ = Math.max(qz, 0);
  const outside = Math.hypot(outX, outZ);
  const inside = Math.min(Math.max(qx, qz), 0);
  return outside + inside - cornerRadius;
}

/**
 * Approximate inward normal from the rounded-rectangle pond boundary.
 */
export function computePondGradient(
  x: number,
  z: number,
  halfWidth: number = CONFIG.pond.halfWidth,
  halfDepth: number = CONFIG.pond.halfDepth,
  cornerRadius: number = CONFIG.pond.cornerRadius
): Vec2 {
  const eps = 0.02;
  const dx =
    computePondSdf(x + eps, z, halfWidth, halfDepth, cornerRadius) -
    computePondSdf(x - eps, z, halfWidth, halfDepth, cornerRadius);
  const dz =
    computePondSdf(x, z + eps, halfWidth, halfDepth, cornerRadius) -
    computePondSdf(x, z - eps, halfWidth, halfDepth, cornerRadius);
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return { x: 0, z: 0 };
  return { x: dx / len, z: dz / len };
}

/**
 * Smooth "arrive" steering force toward a target point, slowing inside slowRadius.
 */
export function computeArriveVelocity(
  pos: Vec2,
  target: Vec2,
  maxSpeed: number,
  slowRadius: number = CONFIG.fish.arriveSlowRadius,
  stopRadius: number = CONFIG.fish.arriveRadius
): Vec2 {
  const dx = target.x - pos.x;
  const dz = target.z - pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= stopRadius || dist < 1e-6) {
    return { x: 0, z: 0 };
  }
  const desiredSpeed =
    dist < slowRadius ? maxSpeed * ((dist - stopRadius) / Math.max(0.01, slowRadius - stopRadius)) : maxSpeed;
  return {
    x: (dx / dist) * desiredSpeed,
    z: (dz / dist) * desiredSpeed,
  };
}

/**
 * Compute shortest signed angular difference from angle `from` to `to` in [-PI, PI].
 */
export function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export interface BreathCycleState {
  phase: 'in' | 'out';
  progress: number; // 0..1 within current phase
  expansion: number; // 0..1 smooth sinusoidal chest expansion (0 = exhaled, 1 = inhaled)
  cycleTick: number;
  justTransitionedTo: 'in' | 'out' | null;
}

export function computeBreathState(
  elapsedSec: number,
  cadence: BreathCadence,
  prevPhase?: 'in' | 'out'
): BreathCycleState {
  const cfg = CONFIG.breath.cadences[cadence];
  const cycleSec = cfg.inSec + cfg.outSec;
  const safeElapsed = Math.max(0, elapsedSec);
  const cycleTick = Math.floor(safeElapsed / cycleSec);
  const mod = safeElapsed % cycleSec;

  const phase: 'in' | 'out' = mod < cfg.inSec ? 'in' : 'out';
  const progress = phase === 'in' ? mod / cfg.inSec : (mod - cfg.inSec) / cfg.outSec;
  const smooth = 0.5 - 0.5 * Math.cos(Math.PI * progress);
  const expansion = phase === 'in' ? smooth : 1 - smooth;
  const justTransitionedTo = prevPhase && prevPhase !== phase ? phase : null;

  return {
    phase,
    progress,
    expansion,
    cycleTick,
    justTransitionedTo,
  };
}

export function getNextQualityTier(
  currentTier: number,
  avgFps: number,
  thresholdFps: number = CONFIG.performance.fpsLowThreshold
): number {
  const maxTier = CONFIG.qualityTiers.length - 1;
  if (avgFps < thresholdFps && currentTier < maxTier) {
    return currentTier + 1;
  }
  return currentTier;
}

export function resolveDefaultLightingPreset(
  resolvedTheme: ResolvedTheme,
  hour: number = new Date().getHours()
): KoiLightingPreset {
  if (resolvedTheme === 'dark') return 'night';
  return hour >= 18 || hour < 5 ? 'night' : 'day';
}

export function isDockFootprint(
  x: number,
  z: number,
  dockCenter: Vec2,
  dockWidth: number = CONFIG.pond.dockWidth,
  dockLength: number = CONFIG.pond.dockLength,
  margin: number = 0.35
): boolean {
  return (
    Math.abs(x - dockCenter.x) <= dockWidth * 0.5 + margin &&
    Math.abs(z - dockCenter.z) <= dockLength * 0.5 + margin
  );
}
