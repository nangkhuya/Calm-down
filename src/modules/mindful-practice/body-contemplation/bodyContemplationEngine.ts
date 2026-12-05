import {
  ANATOMY_LAYERS,
  BODY_PARTS_32,
  type AnatomyLayerId,
  type BodyPartGroupId,
  type BodyPartItem,
} from './bodyContemplationData.ts';

export const BODY_CONTEMPLATION_STORAGE_KEY = 'antam_body_contemplation_32_v1';

export type ScanOrderMode =
  | 'head-to-toe'
  | 'outside-to-inside'
  | 'canonical-asc'
  | 'canonical-desc'
  | 'taca-pancaka';

export type GroupFilterMode = 'all' | BodyPartGroupId;

export type GuidedPaceSeconds = 6 | 10 | 15 | 25;

export interface BodyContemplationPersistedState {
  schemaVersion: 2;
  /** Canonical IDs (1..32) marked as contemplated in the current sitting round */
  contemplatedIds: number[];
  /** Number of full 32-part rounds the user has completed */
  completedRounds: number;
  /** Preferred scanning order */
  scanOrder: ScanOrderMode;
  /** Seconds per part in guided contemplation mode */
  paceSeconds: GuidedPaceSeconds;
  /** Whether to show full contemplation prose (false = bare noting name + Pali) */
  bareNoting: boolean;
  /** Optional gentle bell between sections & on completion */
  bellEnabled: boolean;
  /** Timestamp of last contemplation update */
  lastPracticedAt: number | null;
}

export interface ScanOrderOption {
  id: ScanOrderMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const SCAN_ORDER_OPTIONS: readonly ScanOrderOption[] = [
  {
    id: 'canonical-asc',
    label: 'Theo kinh 1 → 32',
    shortLabel: '1 → 32',
    description: 'Trình tự thuận (Anuloma) theo Kinh Đại Niệm Xứ & Thanh Tịnh Đạo (mặc định).',
  },
  {
    id: 'canonical-desc',
    label: 'Quán ngược 32 → 1',
    shortLabel: '32 → 1',
    description: 'Trình tự nghịch (Paṭiloma) từ óc (32) ngược về tóc (1) để định tâm vững chắc.',
  },
  {
    id: 'head-to-toe',
    label: 'Từ đầu → chân',
    shortLabel: 'Đầu → Chân',
    description: 'Quét thân theo vị trí giải phẫu từ đỉnh đầu xuống tận khớp gối và đầu móng.',
  },
  {
    id: 'outside-to-inside',
    label: 'Từ ngoài → trong',
    shortLabel: 'Ngoài → Trong',
    description: 'Bóc tách từng lớp từ bề mặt da → cơ gân → xương tủy → nội tạng sâu.',
  },
  {
    id: 'taca-pancaka',
    label: '5 phần đầu',
    shortLabel: '5 phần đầu',
    description: 'Ngũ phần da (Taca-pañcaka: 1. Tóc, 2. Lông, 3. Móng, 4. Răng, 5. Da).',
  },
];

export const GUIDED_PACE_OPTIONS: readonly GuidedPaceSeconds[] = [6, 10, 15, 25];

const PART_BY_ID = new Map<number, BodyPartItem>(BODY_PARTS_32.map((p) => [p.id, p]));

export function getBodyPartById(id: number): BodyPartItem {
  return PART_BY_ID.get(id) ?? BODY_PARTS_32[0];
}

/** Returns ordered body parts according to the selected contemplative scan sequence */
export function getOrderedBodyParts(mode: ScanOrderMode): BodyPartItem[] {
  switch (mode) {
    case 'head-to-toe':
      return [...BODY_PARTS_32].sort((a, b) => a.headToToeRank - b.headToToeRank);
    case 'outside-to-inside':
      return [...BODY_PARTS_32].sort((a, b) => a.outsideToInsideRank - b.outsideToInsideRank);
    case 'canonical-desc':
      return [...BODY_PARTS_32].sort((a, b) => b.id - a.id);
    case 'taca-pancaka':
      return BODY_PARTS_32.filter((p) => p.id >= 1 && p.id <= 5);
    case 'canonical-asc':
    default:
      return [...BODY_PARTS_32];
  }
}

export function filterBodyPartsByGroup(
  parts: readonly BodyPartItem[],
  groupFilter: GroupFilterMode
): BodyPartItem[] {
  if (groupFilter === 'all') return [...parts];
  return parts.filter((p) => p.group === groupFilter);
}

/** Returns total counts verifying classic 20 Earth + 12 Water decomposition */
export function getElementCounts(parts: readonly BodyPartItem[] = BODY_PARTS_32): {
  earth: number;
  water: number;
  total: number;
} {
  let earth = 0;
  let water = 0;
  for (let i = 0; i < parts.length; i += 1) {
    if (parts[i].element === 'earth') earth += 1;
    else water += 1;
  }
  return { earth, water, total: earth + water };
}

export interface LayerOpacities {
  surface: number;
  muscle: number;
  skeleton: number;
  organs: number;
  fluids: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Computes smooth compositor-only SVG layer opacities from continuous depth slider (0..100).
 * Always preserves a gentle ghost silhouette of outer skin & ribcage for anatomical orientation,
 * and boosts the focused part's primary layer so the active organ is never obscured.
 */
export function computeLayerOpacities(
  depthPercent: number,
  options?: {
    compositeAll?: boolean;
    focusedLayer?: AnatomyLayerId | null;
  }
): LayerOpacities {
  if (options?.compositeAll) {
    return {
      surface: 0.34,
      muscle: 0.28,
      skeleton: 0.56,
      organs: 0.88,
      fluids: 0.72,
    };
  }

  const d = Math.max(0, Math.min(100, Number.isFinite(depthPercent) ? depthPercent : 0));
  const t = d / 25; // 0 = surface, 1 = muscle, 2 = skeleton, 3 = organs, 4 = fluids

  // Outer skin fades into clean contour silhouette as we peel deeper
  const surface = d <= 18 ? 1 - (d / 18) * 0.22 : Math.max(0.14, 0.78 - ((d - 18) / 82) * 0.64);

  // Muscle peaks cleanly at layer 1 (depth 25), fades gracefully afterward
  const muscleDist = Math.abs(t - 1);
  const muscle =
    t < 0.05
      ? 0.08
      : muscleDist <= 1
        ? 0.96 - muscleDist * 0.72
        : Math.max(0.06, 0.24 - (muscleDist - 1) * 0.14);

  // Skeleton peaks at layer 2 (depth 50), stays softly visible as orientation frame behind organs
  const skelDist = Math.abs(t - 2);
  const skeleton =
    t < 0.7
      ? clamp01(t * 0.22)
      : t <= 2
        ? 0.16 + ((t - 0.7) / 1.3) * 0.84
        : Math.max(0.32, 1.0 - (t - 2) * 0.34);

  // Internal organs peak at layer 3 (depth 75), stay softly visible under fluids layer (depth 100)
  const organs =
    t < 1.6
      ? 0.04
      : t <= 3
        ? 0.04 + ((t - 1.6) / 1.4) * 0.96
        : Math.max(0.42, 1.0 - (t - 3) * 0.58);

  // Fluids peak at layer 4 (depth 100), softly hinted in organs/surface views
  const fluids =
    t < 2.2
      ? t < 0.35
        ? 0.2
        : 0.08
      : clamp01(0.08 + ((t - 2.2) / 1.8) * 0.92);

  const result: LayerOpacities = {
    surface: Number(clamp01(surface).toFixed(3)),
    muscle: Number(clamp01(muscle).toFixed(3)),
    skeleton: Number(clamp01(skeleton).toFixed(3)),
    organs: Number(clamp01(organs).toFixed(3)),
    fluids: Number(clamp01(fluids).toFixed(3)),
  };

  // Gently lift focused layer if user clicks a part while manually parked at another depth
  if (options?.focusedLayer) {
    result[options.focusedLayer] = Math.max(result[options.focusedLayer], 0.88);
  }

  return result;
}

/** Finds nearest descriptive layer label for a continuous depth slider value */
export function getNearestAnatomyLayer(depthPercent: number) {
  const safe = Math.max(0, Math.min(100, depthPercent));
  let nearest = ANATOMY_LAYERS[0];
  let bestDiff = Math.abs(safe - nearest.depthPercent);
  for (let i = 1; i < ANATOMY_LAYERS.length; i += 1) {
    const diff = Math.abs(safe - ANATOMY_LAYERS[i].depthPercent);
    if (diff < bestDiff) {
      bestDiff = diff;
      nearest = ANATOMY_LAYERS[i];
    }
  }
  return nearest;
}

export function createInitialBodyContemplationState(): BodyContemplationPersistedState {
  return {
    schemaVersion: 2,
    contemplatedIds: [],
    completedRounds: 0,
    scanOrder: 'canonical-asc',
    paceSeconds: 10,
    bareNoting: false,
    bellEnabled: true,
    lastPracticedAt: null,
  };
}

const VALID_SCAN_ORDERS = new Set<ScanOrderMode>([
  'canonical-asc',
  'canonical-desc',
  'head-to-toe',
  'outside-to-inside',
  'taca-pancaka',
]);

const VALID_PACES = new Set<GuidedPaceSeconds>([6, 10, 15, 25]);

export function sanitizeBodyContemplationState(raw: unknown): BodyContemplationPersistedState {
  const fallback = createInitialBodyContemplationState();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const seen = new Set<number>();
  const contemplatedIds: number[] = [];
  if (Array.isArray(obj.contemplatedIds)) {
    for (const item of obj.contemplatedIds) {
      if (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= 32 && !seen.has(item)) {
        seen.add(item);
        contemplatedIds.push(item);
      }
    }
  }
  contemplatedIds.sort((a, b) => a - b);

  const completedRounds =
    typeof obj.completedRounds === 'number' && Number.isFinite(obj.completedRounds) && obj.completedRounds >= 0
      ? Math.floor(obj.completedRounds)
      : 0;

  const isLegacyV1 = obj.schemaVersion === 1;
  const rawOrder =
    typeof obj.scanOrder === 'string' && VALID_SCAN_ORDERS.has(obj.scanOrder as ScanOrderMode)
      ? (obj.scanOrder as ScanOrderMode)
      : fallback.scanOrder;
  const scanOrder: ScanOrderMode =
    isLegacyV1 && rawOrder === 'head-to-toe' ? 'canonical-asc' : rawOrder;

  const paceSeconds: GuidedPaceSeconds =
    typeof obj.paceSeconds === 'number' && VALID_PACES.has(obj.paceSeconds as GuidedPaceSeconds)
      ? (obj.paceSeconds as GuidedPaceSeconds)
      : fallback.paceSeconds;

  const bareNoting = Boolean(obj.bareNoting);
  const bellEnabled = typeof obj.bellEnabled === 'boolean' ? obj.bellEnabled : fallback.bellEnabled;

  const lastPracticedAt =
    typeof obj.lastPracticedAt === 'number' && Number.isFinite(obj.lastPracticedAt) && obj.lastPracticedAt > 0
      ? obj.lastPracticedAt
      : null;

  return {
    schemaVersion: 2,
    contemplatedIds,
    completedRounds,
    scanOrder,
    paceSeconds,
    bareNoting,
    bellEnabled,
    lastPracticedAt,
  };
}

export function loadBodyContemplationState(): BodyContemplationPersistedState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialBodyContemplationState();
  }
  try {
    const raw = window.localStorage.getItem(BODY_CONTEMPLATION_STORAGE_KEY);
    if (!raw) return createInitialBodyContemplationState();
    return sanitizeBodyContemplationState(JSON.parse(raw) as unknown);
  } catch {
    return createInitialBodyContemplationState();
  }
}

export function saveBodyContemplationState(state: BodyContemplationPersistedState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(BODY_CONTEMPLATION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or private-mode errors quietly
  }
}

export function toggleContemplatedPart(
  prev: BodyContemplationPersistedState,
  partId: number,
  nowMs = Date.now()
): BodyContemplationPersistedState {
  if (!Number.isInteger(partId) || partId < 1 || partId > 32) return prev;
  const exists = prev.contemplatedIds.includes(partId);
  const nextIds = exists
    ? prev.contemplatedIds.filter((id) => id !== partId)
    : [...prev.contemplatedIds, partId].sort((a, b) => a - b);
  return {
    ...prev,
    contemplatedIds: nextIds,
    lastPracticedAt: nowMs,
  };
}

export function markPartContemplated(
  prev: BodyContemplationPersistedState,
  partId: number,
  nowMs = Date.now()
): { state: BodyContemplationPersistedState; justCompletedFullRound: boolean } {
  if (!Number.isInteger(partId) || partId < 1 || partId > 32) {
    return { state: prev, justCompletedFullRound: false };
  }
  if (prev.contemplatedIds.includes(partId)) {
    return { state: prev, justCompletedFullRound: false };
  }
  const nextIds = [...prev.contemplatedIds, partId].sort((a, b) => a - b);
  const justCompletedFullRound = nextIds.length === BODY_PARTS_32.length;
  return {
    state: {
      ...prev,
      contemplatedIds: nextIds,
      completedRounds: justCompletedFullRound ? prev.completedRounds + 1 : prev.completedRounds,
      lastPracticedAt: nowMs,
    },
    justCompletedFullRound,
  };
}

export function computeContemplationProgress(
  contemplatedIds: readonly number[],
  scopeParts: readonly BodyPartItem[] = BODY_PARTS_32
): { done: number; total: number; percent: number } {
  const idSet = new Set(contemplatedIds);
  let done = 0;
  for (let i = 0; i < scopeParts.length; i += 1) {
    if (idSet.has(scopeParts[i].id)) done += 1;
  }
  const total = scopeParts.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { done, total, percent };
}
