import {
  GARDEN_PLOT_COUNT,
  createEmptyGardenState,
  inferDharmaLandscapeCategory,
  syncGardenState,
} from './gardenEngine.ts';
import type {
  DharmaLandscapeCategory,
  GardenBackupPayload,
  GardenHistoryAction,
  GardenHistoryEntry,
  GardenPlant,
  MindGardenState,
  PlantStage,
  PlantType,
} from './types.ts';

export const MIND_GARDEN_STORAGE_KEY = 'antam_mind_garden_v1';

const VALID_FLOWER_STAGES = new Set<PlantStage>([
  'seed',
  'sprout',
  'sapling',
  'mature',
  'blooming',
  'fruiting',
  'seeds-fallen',
  'humus',
]);

const VALID_WEED_STAGES = new Set<PlantStage>([
  'weed-sprout',
  'weed-young',
  'weed-dense',
  'weed-spreading',
  'weed-withered',
]);

function isValidPlantType(value: unknown): value is PlantType {
  return value === 'flower' || value === 'weed';
}

function sanitizePlant(raw: unknown, fallbackIndex: number): GardenPlant | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!isValidPlantType(obj.type)) return null;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return null;

  const validStages = obj.type === 'flower' ? VALID_FLOWER_STAGES : VALID_WEED_STAGES;
  const stage: PlantStage =
    typeof obj.stage === 'string' && validStages.has(obj.stage as PlantStage)
      ? (obj.stage as PlantStage)
      : obj.type === 'flower'
        ? 'seed'
        : 'weed-sprout';

  const plantedAt = typeof obj.plantedAt === 'number' && Number.isFinite(obj.plantedAt) ? obj.plantedAt : Date.now();
  const lastCaredAt =
    typeof obj.lastCaredAt === 'number' && Number.isFinite(obj.lastCaredAt)
      ? obj.lastCaredAt
      : plantedAt;
  const lastSyncedAt =
    typeof obj.lastSyncedAt === 'number' && Number.isFinite(obj.lastSyncedAt)
      ? obj.lastSyncedAt
      : lastCaredAt;

  const vitality =
    typeof obj.vitality === 'number' && Number.isFinite(obj.vitality)
      ? Math.max(0, Math.min(100, obj.vitality))
      : 70;

  const history: GardenHistoryEntry[] = Array.isArray(obj.history)
    ? obj.history
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(-30)
        .map((item, idx): GardenHistoryEntry => {
          const action: GardenHistoryAction =
            item.action === 'sow' ||
            item.action === 'water' ||
            item.action === 'recognize' ||
            item.action === 'bloom-joy' ||
            item.action === 'dissolve' ||
            item.action === 'humus'
              ? item.action
              : 'sow';
          return {
            id: typeof item.id === 'string' ? item.id : `restored-${idx}`,
            timestamp: typeof item.timestamp === 'number' ? item.timestamp : plantedAt,
            action,
            note: typeof item.note === 'string' ? item.note : undefined,
            reflectionAnswer:
              typeof item.reflectionAnswer === 'string' ? item.reflectionAnswer : undefined,
          };
        })
    : [];

  const validLandscapeCategories = new Set<DharmaLandscapeCategory>([
    'mountain',
    'celestial',
    'water',
    'tree',
    'flower',
  ]);
  const landscapeCategory: DharmaLandscapeCategory | undefined =
    obj.type === 'flower'
      ? typeof obj.landscapeCategory === 'string' &&
        validLandscapeCategories.has(obj.landscapeCategory as DharmaLandscapeCategory)
        ? (obj.landscapeCategory as DharmaLandscapeCategory)
        : inferDharmaLandscapeCategory(obj.name)
      : undefined;

  return {
    id: typeof obj.id === 'string' ? obj.id : `plant-${fallbackIndex}-${plantedAt}`,
    plotIndex:
      typeof obj.plotIndex === 'number' &&
      obj.plotIndex >= 0 &&
      obj.plotIndex < GARDEN_PLOT_COUNT
        ? obj.plotIndex
        : fallbackIndex,
    type: obj.type,
    landscapeCategory,
    name: obj.name.trim().slice(0, 60),
    note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 240) : '',
    plantedAt,
    lastCaredAt,
    lastWateredAt:
      typeof obj.lastWateredAt === 'number' && Number.isFinite(obj.lastWateredAt)
        ? obj.lastWateredAt
        : null,
    lastSyncedAt,
    gardenAgeDays:
      typeof obj.gardenAgeDays === 'number' && Number.isFinite(obj.gardenAgeDays)
        ? Math.max(0, obj.gardenAgeDays)
        : 0,
    vitality,
    stage,
    careCount:
      typeof obj.careCount === 'number' && Number.isFinite(obj.careCount)
        ? Math.max(0, Math.floor(obj.careCount))
        : 0,
    joyConfirmed: Boolean(obj.joyConfirmed),
    bloomedAtAgeDays:
      typeof obj.bloomedAtAgeDays === 'number' && Number.isFinite(obj.bloomedAtAgeDays)
        ? obj.bloomedAtAgeDays
        : null,
    humusSince:
      typeof obj.humusSince === 'number' && Number.isFinite(obj.humusSince)
        ? obj.humusSince
        : null,
    history,
  };
}

export function sanitizeMindGardenState(raw: unknown, nowMs = Date.now()): MindGardenState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.plots)) return null;

  const rawPlots = obj.plots as unknown[];
  const plots: Array<GardenPlant | null> = Array.from({ length: GARDEN_PLOT_COUNT }, (_, idx) =>
    sanitizePlant(rawPlots[idx], idx)
  );

  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : nowMs;

  return syncGardenState(
    {
      schemaVersion: 1,
      plots,
      updatedAt,
    },
    nowMs
  );
}

export function loadMindGardenState(nowMs = Date.now()): MindGardenState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createEmptyGardenState(nowMs);
  }
  try {
    const raw = window.localStorage.getItem(MIND_GARDEN_STORAGE_KEY);
    if (!raw) return createEmptyGardenState(nowMs);
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeMindGardenState(parsed, nowMs) ?? createEmptyGardenState(nowMs);
  } catch {
    return createEmptyGardenState(nowMs);
  }
}

export function saveMindGardenState(state: MindGardenState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MIND_GARDEN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function exportGardenBackupJson(state: MindGardenState, nowMs = Date.now()): string {
  const payload: GardenBackupPayload = {
    app: 'an-tam',
    kind: 'mind-garden-backup',
    schemaVersion: 1,
    exportedAt: nowMs,
    state,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseGardenBackupJson(rawJson: string, nowMs = Date.now()): MindGardenState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Tệp JSON không hợp lệ hoặc bị hỏng.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Cấu trúc tệp sao lưu Vườn Tâm không đúng.');
  }

  const obj = parsed as Record<string, unknown>;
  const candidateState =
    obj.kind === 'mind-garden-backup' && obj.state ? obj.state : parsed;

  const restored = sanitizeMindGardenState(candidateState, nowMs);
  if (!restored) {
    throw new Error('Không tìm thấy dữ liệu 8 ô đất hợp lệ trong tệp sao lưu.');
  }
  return restored;
}
