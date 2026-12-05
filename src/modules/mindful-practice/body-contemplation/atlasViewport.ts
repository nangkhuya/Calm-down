export const ATLAS_VIEWBOX_W = 380;
export const ATLAS_VIEWBOX_H = 680;

export const ATLAS_MIN_SCALE = 1;
export const ATLAS_MAX_SCALE = 3.5;
export const ATLAS_FOCUS_SCALE = 2.25;
export const ATLAS_DOUBLE_TAP_SCALE = 2.15;
export const ATLAS_MAX_PITCH_DEG = 16;

export type AtlasAnglePresetId = 'front' | 'oblique' | 'back';

export interface AtlasAnglePreset {
  readonly id: AtlasAnglePresetId;
  readonly label: string;
  readonly yawDeg: number;
  readonly pitchDeg: number;
}

export const ATLAS_ANGLE_PRESETS: readonly AtlasAnglePreset[] = [
  { id: 'front', label: 'Trước', yawDeg: 0, pitchDeg: 0 },
  { id: 'oblique', label: 'Nghiêng', yawDeg: 52, pitchDeg: -3 },
  { id: 'back', label: 'Sau', yawDeg: 180, pitchDeg: 0 },
];

export interface AtlasViewportState {
  scale: number;
  panX: number;
  panY: number;
  /** Continuous horizontal azimuth in degrees [0, 360). 0 = Anterior, 180 = Posterior */
  yawDeg: number;
  /** Subtle vertical tilt in degrees [-ATLAS_MAX_PITCH_DEG, +ATLAS_MAX_PITCH_DEG] */
  pitchDeg: number;
}

export const DEFAULT_ATLAS_VIEWPORT: AtlasViewportState = {
  scale: 1,
  panX: 0,
  panY: 0,
  yawDeg: 0,
  pitchDeg: 0,
};

export interface AtlasOrientation {
  yawDeg: number;
  cosYaw: number;
  sinYaw: number;
  isPosterior: boolean;
  /** 0 when facing straight front/back, approaches 1 when viewed edge-on at ±90° */
  lateralWeight: number;
  /** Graceful CSS rotateY angle kept away from 90° singularity so figure stays tangible */
  visualRotateYDeg: number;
  /** Active preset id when within small angular tolerance */
  presetId: AtlasAnglePresetId | null;
  /** Concise Vietnamese orientation caption */
  label: string;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function clampScale(scale: number): number {
  return clamp(scale, ATLAS_MIN_SCALE, ATLAS_MAX_SCALE);
}

export function clampPitch(pitchDeg: number): number {
  return clamp(pitchDeg, -ATLAS_MAX_PITCH_DEG, ATLAS_MAX_PITCH_DEG);
}

/** Normalizes any finite yaw angle in degrees to [0, 360). */
export function normalizeYaw(yawDeg: number): number {
  if (!Number.isFinite(yawDeg)) return 0;
  const mod = yawDeg % 360;
  const wrapped = mod < 0 ? mod + 360 : mod;
  return wrapped === 360 ? 0 : wrapped;
}

/** Returns shortest signed angle difference (to - from) in (-180, 180]. */
export function getShortestYawDelta(fromDeg: number, toDeg: number): number {
  const from = normalizeYaw(fromDeg);
  const to = normalizeYaw(toDeg);
  let delta = to - from;
  if (delta > 180) delta -= 360;
  if (delta <= -180) delta += 360;
  return delta;
}

export function getAtlasOrientation(yawDeg: number): AtlasOrientation {
  const norm = normalizeYaw(yawDeg);
  const rad = (norm * Math.PI) / 180;
  const cosYaw = Math.cos(rad);
  const sinYaw = Math.sin(rad);
  const absCos = Math.abs(cosYaw);
  const isPosterior = cosYaw < 0;

  // Smooth lateral profile cue around 90° and 270°
  const lateralThreshold = 0.44;
  const lateralWeight =
    absCos < lateralThreshold ? clamp(1 - absCos / lateralThreshold, 0, 1) : 0;

  // Continuous perspective yaw (caps at ±62° so edge-on never collapses to 0px hairline)
  const rawTilt = Math.asin(clamp(sinYaw, -1, 1)) * (180 / Math.PI);
  const visualRotateYDeg = (isPosterior ? -rawTilt : rawTilt) * 0.68;

  let presetId: AtlasAnglePresetId | null = null;
  if (Math.abs(getShortestYawDelta(norm, 0)) <= 10) {
    presetId = 'front';
  } else if (Math.abs(getShortestYawDelta(norm, 180)) <= 10) {
    presetId = 'back';
  } else if (
    Math.abs(getShortestYawDelta(norm, 52)) <= 14 ||
    Math.abs(getShortestYawDelta(norm, 308)) <= 14
  ) {
    presetId = 'oblique';
  }

  let label: string;
  if (Math.abs(getShortestYawDelta(norm, 0)) <= 16) {
    label = 'Mặt trước';
  } else if (Math.abs(getShortestYawDelta(norm, 180)) <= 16) {
    label = 'Mặt sau';
  } else if (absCos < 0.32) {
    label = sinYaw > 0 ? 'Nghiêng phải' : 'Nghiêng trái';
  } else if (isPosterior) {
    label = sinYaw > 0 ? 'Sau · phải' : 'Sau · trái';
  } else {
    label = sinYaw > 0 ? 'Trước · phải' : 'Trước · trái';
  }

  return {
    yawDeg: norm,
    cosYaw,
    sinYaw,
    isPosterior,
    lateralWeight,
    visualRotateYDeg,
    presetId,
    label,
  };
}

/** Clamps pan offset so the anatomical figure stays comfortably reachable in the frame. */
export function clampPan(
  panX: number,
  panY: number,
  scale: number,
  containerW: number,
  containerH: number
): { panX: number; panY: number } {
  const safeScale = clampScale(scale);
  if (safeScale <= 1.005 || containerW <= 0 || containerH <= 0) {
    return { panX: 0, panY: 0 };
  }
  const marginX = Math.min(44, containerW * 0.12);
  const marginY = Math.min(48, containerH * 0.1);
  const maxX = (containerW * (safeScale - 1)) / 2 + marginX;
  const maxY = (containerH * (safeScale - 1)) / 2 + marginY;
  return {
    panX: clamp(panX, -maxX, maxX),
    panY: clamp(panY, -maxY, maxY),
  };
}

/**
 * Computes pan values that keep the point (pointerOffsetX, pointerOffsetY relative to
 * container center) fixed under the cursor or pinch midpoint during a scale transition.
 */
export function computeZoomAroundPoint(
  current: Pick<AtlasViewportState, 'scale' | 'panX' | 'panY'>,
  targetScale: number,
  pointerOffsetX: number,
  pointerOffsetY: number,
  containerW: number,
  containerH: number
): { scale: number; panX: number; panY: number } {
  const nextScale = clampScale(targetScale);
  if (nextScale <= 1.005) {
    return { scale: 1, panX: 0, panY: 0 };
  }
  const ratio = nextScale / Math.max(0.01, current.scale);
  const nextPanX = pointerOffsetX - (pointerOffsetX - current.panX) * ratio;
  const nextPanY = pointerOffsetY - (pointerOffsetY - current.panY) * ratio;
  const clamped = clampPan(nextPanX, nextPanY, nextScale, containerW, containerH);
  return {
    scale: nextScale,
    panX: clamped.panX,
    panY: clamped.panY,
  };
}

/**
 * Computes pan values that smoothly center an anatomical SVG anchor (in 0..380 × 0..680
 * viewBox coordinates) inside the visible viewport at the requested zoom scale.
 */
export function computeFocusPan(
  anchorX: number,
  anchorY: number,
  isPosterior: boolean,
  scale: number,
  containerW: number,
  containerH: number
): { panX: number; panY: number } {
  const safeScale = clampScale(scale);
  if (safeScale <= 1.005 || containerW <= 0 || containerH <= 0) {
    return { panX: 0, panY: 0 };
  }
  const aspect = ATLAS_VIEWBOX_W / ATLAS_VIEWBOX_H;
  const fittedH = Math.min(containerH, containerW / aspect);
  const fittedW = fittedH * aspect;

  const effectiveAnchorX = isPosterior ? ATLAS_VIEWBOX_W - anchorX : anchorX;
  const relX = (effectiveAnchorX / ATLAS_VIEWBOX_W - 0.5) * fittedW;
  const relY = (anchorY / ATLAS_VIEWBOX_H - 0.5) * fittedH;

  return clampPan(-relX * safeScale, -relY * safeScale, safeScale, containerW, containerH);
}

/** Returns subtle per-layer X parallax shift (in SVG viewBox units) from current yaw sine. */
export function computeLayerParallaxX(sinYaw: number, isPosterior: boolean): {
  surface: number;
  muscle: number;
  skeleton: number;
  organs: number;
  fluids: number;
} {
  const dir = isPosterior ? -sinYaw : sinYaw;
  return {
    surface: dir * 5.2,
    muscle: dir * 2.6,
    fluids: dir * 1.1,
    organs: dir * -0.8,
    skeleton: dir * -3.6,
  };
}

export function isDefaultViewport(vp: AtlasViewportState): boolean {
  return (
    Math.abs(vp.scale - 1) < 0.01 &&
    Math.abs(vp.panX) < 1 &&
    Math.abs(vp.panY) < 1 &&
    Math.abs(getShortestYawDelta(vp.yawDeg, 0)) < 1 &&
    Math.abs(vp.pitchDeg) < 0.5
  );
}
