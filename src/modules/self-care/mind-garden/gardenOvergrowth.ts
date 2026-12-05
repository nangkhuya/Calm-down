export const MIND_GARDEN_OVERGROWTH_STORAGE_KEY = 'antam_mind_garden_overgrowth_v1';

export const ONE_REAL_DAY_MS = 24 * 60 * 60 * 1000;
export const OVERGROWTH_THRESHOLD_DAYS = 7;
export const OVERGROWTH_THRESHOLD_MS = OVERGROWTH_THRESHOLD_DAYS * ONE_REAL_DAY_MS;

export const OVERGROWTH_GRID_SIZE = 8;
export const OVERGROWTH_CELL_COUNT = OVERGROWTH_GRID_SIZE * OVERGROWTH_GRID_SIZE; // 64
export const MEADOW_PLAY_SPAN = 6.56; // Covers meadow interior inside stone rim (-3.28..3.28)
export const MEADOW_HALF_SPAN = MEADOW_PLAY_SPAN / 2;
export const MEADOW_CELL_STEP = MEADOW_PLAY_SPAN / OVERGROWTH_GRID_SIZE;

/** Auto-finish remaining stray blades once user clears 94% so trimming stays joyful, never tedious */
export const OVERGROWTH_AUTO_CLEAR_RATIO = 0.94;

export interface GardenOvergrowthState {
  schemaVersion: 1;
  /** Timestamp (ms) of the last click into the rabbit/squirrel gateway to enter Mind Garden */
  lastEnteredAt: number | null;
  /** Whether wild weeds + insects are currently covering the garden meadow */
  active: boolean;
  /** Deterministic seed controlling weed height patches & insect starting offsets */
  seed: number;
  /** Number of real days absent that triggered the current overgrowth */
  absentDays: number;
  /** Timestamp when overgrowth became active */
  triggeredAt: number | null;
  /** Timestamp when user last finished clearing overgrowth */
  lastClearedAt: number | null;
  /**
   * 64-length array (row-major z * 8 + x).
   * 0 = clean / trimmed (or outside rounded meadow corner), 1 = overgrown.
   */
  cellMask: number[];
}

export interface OvergrowthProgress {
  totalActiveCells: number;
  remainingCells: number;
  clearedCells: number;
  /** 0..1 fraction remaining uncut */
  remainingRatio: number;
  /** 0..1 fraction trimmed */
  clearedRatio: number;
  /** 0..100 rounded integer percent cleared */
  clearedPercent: number;
}

export interface CellWorldCenter {
  index: number;
  gx: number;
  gz: number;
  x: number;
  z: number;
}

/** Deterministic fast PRNG (Mulberry32) */
export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise in [0, 1] for organic tall/short wild weed patch heights */
export function sampleWeedPatchNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz, seed);
  const b = hash2D(ix + 1, iz, seed);
  const c = hash2D(ix, iz + 1, seed);
  const d = hash2D(ix + 1, iz + 1, seed);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function getCellWorldCenter(index: number): CellWorldCenter {
  const gx = index % OVERGROWTH_GRID_SIZE;
  const gz = Math.floor(index / OVERGROWTH_GRID_SIZE);
  const x = -MEADOW_HALF_SPAN + (gx + 0.5) * MEADOW_CELL_STEP;
  const z = -MEADOW_HALF_SPAN + (gz + 0.5) * MEADOW_CELL_STEP;
  return { index, gx, gz, x, z };
}

/** Returns grid cell index for a world (x, z) point inside the meadow */
export function worldToCellIndex(x: number, z: number): number {
  const gx = Math.max(
    0,
    Math.min(OVERGROWTH_GRID_SIZE - 1, Math.floor((x + MEADOW_HALF_SPAN) / MEADOW_CELL_STEP))
  );
  const gz = Math.max(
    0,
    Math.min(OVERGROWTH_GRID_SIZE - 1, Math.floor((z + MEADOW_HALF_SPAN) / MEADOW_CELL_STEP))
  );
  return gz * OVERGROWTH_GRID_SIZE + gx;
}

/** True if the cell sits inside the valid meadow footprint (all 64 cells fit inside 6.95 rounded square) */
export function isPlayableMeadowCell(index: number): boolean {
  return index >= 0 && index < OVERGROWTH_CELL_COUNT;
}

export function createFullCellMask(): number[] {
  return Array.from({ length: OVERGROWTH_CELL_COUNT }, (_, idx) =>
    isPlayableMeadowCell(idx) ? 1 : 0
  );
}

export function createEmptyCellMask(): number[] {
  return Array.from({ length: OVERGROWTH_CELL_COUNT }, () => 0);
}

export function createInitialOvergrowthState(): GardenOvergrowthState {
  return {
    schemaVersion: 1,
    lastEnteredAt: null,
    active: false,
    seed: 108108,
    absentDays: 0,
    triggeredAt: null,
    lastClearedAt: null,
    cellMask: createEmptyCellMask(),
  };
}

export function sanitizeOvergrowthState(raw: unknown): GardenOvergrowthState {
  const fallback = createInitialOvergrowthState();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const lastEnteredAt =
    typeof obj.lastEnteredAt === 'number' && Number.isFinite(obj.lastEnteredAt) && obj.lastEnteredAt > 0
      ? obj.lastEnteredAt
      : null;

  const triggeredAt =
    typeof obj.triggeredAt === 'number' && Number.isFinite(obj.triggeredAt) && obj.triggeredAt > 0
      ? obj.triggeredAt
      : null;

  const lastClearedAt =
    typeof obj.lastClearedAt === 'number' && Number.isFinite(obj.lastClearedAt) && obj.lastClearedAt > 0
      ? obj.lastClearedAt
      : null;

  const seed =
    typeof obj.seed === 'number' && Number.isFinite(obj.seed)
      ? Math.max(1, Math.floor(Math.abs(obj.seed)) >>> 0)
      : fallback.seed;

  const absentDays =
    typeof obj.absentDays === 'number' && Number.isFinite(obj.absentDays)
      ? Math.max(0, Math.floor(obj.absentDays))
      : 0;

  let active = Boolean(obj.active);
  const rawMask = Array.isArray(obj.cellMask) ? obj.cellMask : null;
  const cellMask = Array.from({ length: OVERGROWTH_CELL_COUNT }, (_, idx) => {
    if (!isPlayableMeadowCell(idx)) return 0;
    if (!rawMask) return active ? 1 : 0;
    return rawMask[idx] ? 1 : 0;
  });

  if (active) {
    const progress = computeOvergrowthProgress(cellMask);
    if (progress.remainingCells === 0 || progress.clearedRatio >= OVERGROWTH_AUTO_CLEAR_RATIO) {
      active = false;
      for (let i = 0; i < cellMask.length; i += 1) cellMask[i] = 0;
    }
  }

  return {
    schemaVersion: 1,
    lastEnteredAt,
    active,
    seed,
    absentDays: active ? Math.max(OVERGROWTH_THRESHOLD_DAYS, absentDays) : absentDays,
    triggeredAt: active ? triggeredAt : null,
    lastClearedAt,
    cellMask,
  };
}

export function loadGardenOvergrowthState(): GardenOvergrowthState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialOvergrowthState();
  }
  try {
    const raw = window.localStorage.getItem(MIND_GARDEN_OVERGROWTH_STORAGE_KEY);
    if (!raw) return createInitialOvergrowthState();
    return sanitizeOvergrowthState(JSON.parse(raw) as unknown);
  } catch {
    return createInitialOvergrowthState();
  }
}

export function saveGardenOvergrowthState(state: GardenOvergrowthState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MIND_GARDEN_OVERGROWTH_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function computeOvergrowthProgress(cellMask: readonly number[]): OvergrowthProgress {
  let totalActiveCells = 0;
  let remainingCells = 0;
  for (let i = 0; i < OVERGROWTH_CELL_COUNT; i += 1) {
    if (!isPlayableMeadowCell(i)) continue;
    totalActiveCells += 1;
    if (cellMask[i]) remainingCells += 1;
  }
  const clearedCells = Math.max(0, totalActiveCells - remainingCells);
  const remainingRatio = totalActiveCells > 0 ? remainingCells / totalActiveCells : 0;
  const clearedRatio = totalActiveCells > 0 ? clearedCells / totalActiveCells : 1;
  return {
    totalActiveCells,
    remainingCells,
    clearedCells,
    remainingRatio,
    clearedRatio,
    clearedPercent: Math.round(clearedRatio * 100),
  };
}

/**
 * Pure transition invoked strictly when the user clicks the rabbit/squirrel gateway
 * to enter Mảnh đất tâm.
 * - First-ever visit (`lastEnteredAt === null`): stays clean and stores `lastEnteredAt = nowMs`.
 * - Absent >= 7 real days (`604_800_000 ms`): triggers dense wild weed & insect overgrowth.
 * - Absent < 7 days: preserves any in-progress trimming (`active === true` stays active with
 *   uncut cells intact), otherwise stays clean.
 */
export function evaluateGardenEntry(
  prev: GardenOvergrowthState,
  nowMs = Date.now()
): { state: GardenOvergrowthState; newlyTriggered: boolean } {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();

  if (prev.lastEnteredAt === null) {
    return {
      state: {
        ...prev,
        lastEnteredAt: safeNow,
      },
      newlyTriggered: false,
    };
  }

  const elapsedMs = Math.max(0, safeNow - prev.lastEnteredAt);
  if (elapsedMs >= OVERGROWTH_THRESHOLD_MS) {
    const absentDays = Math.max(
      OVERGROWTH_THRESHOLD_DAYS,
      Math.floor(elapsedMs / ONE_REAL_DAY_MS)
    );
    const seed = ((Math.floor(safeNow / 1000) ^ (absentDays * 2654435761)) >>> 0) || 70707;
    return {
      state: {
        schemaVersion: 1,
        lastEnteredAt: safeNow,
        active: true,
        seed,
        absentDays,
        triggeredAt: safeNow,
        lastClearedAt: prev.lastClearedAt,
        cellMask: createFullCellMask(),
      },
      newlyTriggered: true,
    };
  }

  return {
    state: {
      ...prev,
      lastEnteredAt: safeNow,
    },
    newlyTriggered: false,
  };
}

/** Convenience wrapper that loads, evaluates entry, persists, and returns updated state */
export function recordGardenGatewayEntry(
  nowMs = Date.now()
): { state: GardenOvergrowthState; newlyTriggered: boolean } {
  const current = loadGardenOvergrowthState();
  const result = evaluateGardenEntry(current, nowMs);
  saveGardenOvergrowthState(result.state);
  return result;
}

/** Creates an overgrown state representing a user returning after `absentDays` (default 7) */
export function createSimulatedOvergrowthState(
  prev: GardenOvergrowthState,
  nowMs = Date.now(),
  absentDays = OVERGROWTH_THRESHOLD_DAYS
): GardenOvergrowthState {
  const days = Math.max(OVERGROWTH_THRESHOLD_DAYS, Math.floor(absentDays));
  const seed = ((Math.floor(nowMs) ^ (days * 99991)) >>> 0) || 77777;
  return {
    schemaVersion: 1,
    lastEnteredAt: nowMs,
    active: true,
    seed,
    absentDays: days,
    triggeredAt: nowMs,
    lastClearedAt: prev.lastClearedAt,
    cellMask: createFullCellMask(),
  };
}

/** Applies a set of newly cleared cell indices and auto-completes once threshold is met */
export function applyTrimmedCells(
  prev: GardenOvergrowthState,
  clearedIndices: readonly number[],
  nowMs = Date.now()
): { state: GardenOvergrowthState; changed: boolean; completed: boolean } {
  if (!prev.active || clearedIndices.length === 0) {
    return { state: prev, changed: false, completed: false };
  }

  let changed = false;
  const nextMask = prev.cellMask.slice();
  for (let i = 0; i < clearedIndices.length; i += 1) {
    const idx = clearedIndices[i];
    if (idx >= 0 && idx < OVERGROWTH_CELL_COUNT && nextMask[idx] === 1) {
      nextMask[idx] = 0;
      changed = true;
    }
  }

  if (!changed) {
    return { state: prev, changed: false, completed: false };
  }

  const progress = computeOvergrowthProgress(nextMask);
  if (progress.remainingCells === 0 || progress.clearedRatio >= OVERGROWTH_AUTO_CLEAR_RATIO) {
    return {
      state: {
        ...prev,
        active: false,
        triggeredAt: null,
        lastClearedAt: nowMs,
        cellMask: createEmptyCellMask(),
      },
      changed: true,
      completed: true,
    };
  }

  return {
    state: {
      ...prev,
      cellMask: nextMask,
    },
    changed: true,
    completed: false,
  };
}

/** Clears a batch of remaining cells (used for 2D fallback step-trimming) */
export function trimNextBatchOfCells(
  prev: GardenOvergrowthState,
  batchSize = 16,
  nowMs = Date.now()
): { state: GardenOvergrowthState; changed: boolean; completed: boolean } {
  if (!prev.active) {
    return { state: prev, changed: false, completed: false };
  }
  const indices: number[] = [];
  for (let i = 0; i < OVERGROWTH_CELL_COUNT && indices.length < batchSize; i += 1) {
    if (prev.cellMask[i] === 1) {
      indices.push(i);
    }
  }
  return applyTrimmedCells(prev, indices, nowMs);
}

export function completeOvergrowthClearing(
  prev: GardenOvergrowthState,
  nowMs = Date.now()
): GardenOvergrowthState {
  return {
    ...prev,
    active: false,
    triggeredAt: null,
    lastClearedAt: nowMs,
    cellMask: createEmptyCellMask(),
  };
}

/** Formats gentle absence duration copy in Vietnamese */
export function formatAbsentDaysNotice(absentDays: number): string {
  const days = Math.max(OVERGROWTH_THRESHOLD_DAYS, Math.floor(absentDays));
  if (days === 7) return '7 ngày qua chưa ghé vườn';
  return `${days} ngày qua chưa ghé vườn`;
}
