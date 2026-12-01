import type {
  ChildFlowerSuggestion,
  DharmaLandscapeCategory,
  FlowerStage,
  GardenHistoryAction,
  GardenHistoryEntry,
  GardenPlant,
  MindGardenState,
  PlantStage,
  PlantType,
  WeedStage,
  WiltState,
} from './types.ts';

export const GARDEN_PLOT_COUNT = 8;
export const GARDEN_DAY_MS = 3_600_000; // 1 giờ thực = 1 ngày vườn
export const MAX_OFFLINE_GARDEN_DAYS = 72; // Tối đa 72 ngày vườn mỗi lần mở lại

export const FLOWER_VITALITY_DECAY_PER_DAY = 8;
export const WEED_SPREAD_PENALTY_PER_DAY = 3;
export const FLOWER_WATER_BOOST = 35;
export const WEED_RECOGNIZE_REDUCTION = 30;
export const WATER_COOLDOWN_MS = GARDEN_DAY_MS; // 1 ngày vườn (1 giờ thực)

export interface DharmaLandscapeCategoryMeta {
  id: DharmaLandscapeCategory;
  label: string;
  prefixLabel: string;
  subtitle: string;
  suggestions: readonly string[];
}

export const DHARMA_LANDSCAPE_CATEGORIES: readonly DharmaLandscapeCategoryMeta[] = [
  {
    id: 'mountain',
    label: 'Núi đồi',
    prefixLabel: 'Núi',
    subtitle: 'Kham nhẫn, Tinh tấn',
    suggestions: ['kham nhẫn', 'tinh tấn', 'nhẫn nhục', 'chánh tinh tấn'],
  },
  {
    id: 'celestial',
    label: 'Trăng · Trời',
    prefixLabel: 'Ánh',
    subtitle: 'Chánh kiến, Chánh tư duy, Trí tuệ, Trạch pháp',
    suggestions: ['chánh kiến', 'chánh tư duy', 'trí tuệ', 'trạch pháp'],
  },
  {
    id: 'water',
    label: 'Suối · Thác',
    prefixLabel: 'Suối',
    subtitle: '4 vô lượng tâm (Từ, Bi, Hỷ, Xả)',
    suggestions: ['từ', 'bi', 'hỷ', 'xả', 'từ bi'],
  },
  {
    id: 'tree',
    label: 'Cây to',
    prefixLabel: 'Cây',
    subtitle: 'Các pháp còn lại trong Bát Chánh Đạo',
    suggestions: ['chánh ngữ', 'chánh nghiệp', 'chánh mạng', 'chánh niệm', 'chánh định'],
  },
  {
    id: 'flower',
    label: 'Hoa',
    prefixLabel: 'Hoa',
    subtitle: '37 phẩm trợ đạo còn lại, 5 giới, 8 giới, thập thiện…',
    suggestions: [
      'ngũ giới',
      'bát giới',
      'thập thiện',
      'tứ niệm xứ',
      'tứ chánh cần',
      'tứ như ý túc',
      'tín',
      'khinh an',
      'hỷ giác chi',
      'bố thí',
      'biết ơn',
    ],
  },
];

export const LANDSCAPE_CATEGORY_LABELS: Record<DharmaLandscapeCategory, string> = {
  mountain: 'Núi đồi',
  celestial: 'Trăng · Trời',
  water: 'Suối · Thác',
  tree: 'Cây to',
  flower: 'Hoa',
};

export const FLOWER_SUGGESTIONS: readonly string[] = DHARMA_LANDSCAPE_CATEGORIES.flatMap(
  (c) => c.suggestions
);

function normalizeDharmaName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^hoa con\s*[—–-]\s*/i, '')
    .replace(/^(hoa|núi|cây|suối|ánh)\s+/i, '')
    .replace(/\s+/g, ' ');
}

export function inferDharmaLandscapeCategory(
  name: string,
  explicitCategory?: DharmaLandscapeCategory
): DharmaLandscapeCategory {
  if (explicitCategory) return explicitCategory;

  const clean = normalizeDharmaName(name);
  if (!clean) return 'flower';

  // 1. Núi đồi: kham nhẫn, tinh tấn
  if (
    clean === 'kham nhẫn' ||
    clean === 'nhẫn nhục' ||
    clean === 'nhẫn' ||
    clean === 'tinh tấn' ||
    clean === 'chánh tinh tấn' ||
    clean.includes('kham nhẫn') ||
    clean.includes('nhẫn nhục') ||
    clean.includes('tinh tấn')
  ) {
    return 'mountain';
  }

  // 2. Mặt trăng / Mặt trời: chánh kiến, chánh tư duy, trí tuệ, trạch pháp
  if (
    clean === 'chánh kiến' ||
    clean === 'chánh tư duy' ||
    clean === 'trí tuệ' ||
    clean === 'trạch pháp' ||
    clean === 'tuệ' ||
    clean.includes('chánh kiến') ||
    clean.includes('chánh tư duy') ||
    clean.includes('trí tuệ') ||
    clean.includes('trạch pháp')
  ) {
    return 'celestial';
  }

  // Giữ 'hỷ giác chi' (trong 7 giác chi / 37 phẩm trợ đạo) ở nhóm Hoa
  if (clean.includes('giác chi') && !clean.includes('trạch pháp')) {
    return 'flower';
  }

  // 3. Suối, thác: 4 vô lượng tâm (từ, bi, hỷ, xả)
  if (
    clean === 'từ' ||
    clean === 'bi' ||
    clean === 'hỷ' ||
    clean === 'xả' ||
    clean === 'từ bi' ||
    clean === 'từ tâm' ||
    clean === 'bi tâm' ||
    clean === 'tùy hỷ' ||
    clean === 'tâm xả' ||
    clean === 'buông xả' ||
    clean === 'tứ vô lượng tâm' ||
    clean.includes('vô lượng tâm') ||
    clean.includes('từ bi') ||
    clean.includes('tùy hỷ')
  ) {
    return 'water';
  }

  // 4. Cây: còn lại của các pháp trong Bát Chánh Đạo
  if (
    clean === 'chánh ngữ' ||
    clean === 'chánh nghiệp' ||
    clean === 'chánh mạng' ||
    clean === 'chánh niệm' ||
    clean === 'chánh định' ||
    clean === 'thiền định' ||
    clean.includes('chánh ngữ') ||
    clean.includes('chánh nghiệp') ||
    clean.includes('chánh mạng') ||
    clean.includes('chánh niệm') ||
    clean.includes('chánh định') ||
    clean.includes('bát chánh đạo')
  ) {
    return 'tree';
  }

  // 5. Hoa: còn lại các pháp của 37 phẩm trợ đạo, 5 giới, 8 giới, thập thiện,...
  return 'flower';
}

export function getPlantLandscapeCategory(plant: GardenPlant): DharmaLandscapeCategory {
  if (plant.type !== 'flower') return 'flower';
  return inferDharmaLandscapeCategory(plant.name, plant.landscapeCategory);
}

export const WEED_SUGGESTIONS: readonly string[] = [
  'tham',
  'sân',
  'si',
  'ích kỷ',
  'hoài nghi',
  'vô ơn',
  'kiêu mạn',
  'ganh tị',
  'trì hoãn',
  'nóng vội',
];

export const STAGE_LABELS: Record<PlantStage, string> = {
  seed: 'Hạt',
  sprout: 'Nảy mầm',
  sapling: 'Cây non',
  mature: 'Trưởng thành',
  blooming: 'Nở hoa',
  fruiting: 'Kết trái',
  'seeds-fallen': 'Hạt rơi',
  humus: 'Đất mùn',
  'weed-sprout': 'Mầm cỏ',
  'weed-young': 'Cỏ non',
  'weed-dense': 'Cỏ rậm',
  'weed-spreading': 'Cỏ lan',
  'weed-withered': 'Cỏ tàn',
};

export const WILT_LABELS: Record<WiltState, string> = {
  fresh: 'Tươi tỉnh',
  drooping: 'Hơi rũ lá',
  dried: 'Khô héo nhẹ',
  humus: 'Hóa đất mùn',
};

const CATEGORY_STAGE_LABELS: Record<DharmaLandscapeCategory, Record<FlowerStage, string>> = {
  mountain: {
    seed: 'Viên đá nhỏ',
    sprout: 'Gò đất nổi',
    sapling: 'Đồi xanh',
    mature: 'Núi hình thành',
    blooming: 'Đỉnh tuyết sáng',
    fruiting: 'Núi hùng vĩ',
    'seeds-fallen': 'Đá lắng dịu',
    humus: 'Đất mùn',
  },
  celestial: {
    seed: 'Tia sáng nhỏ',
    sprout: 'Ánh bình minh',
    sapling: 'Vầng sáng lên',
    mature: 'Trăng trời tỏ',
    blooming: 'Rạng rỡ',
    fruiting: 'Soi khắp vườn',
    'seeds-fallen': 'Lắng ánh',
    humus: 'Hư không',
  },
  water: {
    seed: 'Giọt nước',
    sprout: 'Mạch suối nhỏ',
    sapling: 'Suối róc rách',
    mature: 'Thác đổ êm',
    blooming: 'Suối thác trong',
    fruiting: 'Sen nở trên suối',
    'seeds-fallen': 'Nước lắng trong',
    humus: 'Đất mùn',
  },
  tree: {
    seed: 'Hạt mầm',
    sprout: 'Chồi non',
    sapling: 'Cây non',
    mature: 'Cây lớn dần',
    blooming: 'Cây to tỏa bóng',
    fruiting: 'Cây sai quả',
    'seeds-fallen': 'Lá rụng nhẹ',
    humus: 'Đất mùn',
  },
  flower: {
    seed: 'Hạt',
    sprout: 'Nảy mầm',
    sapling: 'Cây non',
    mature: 'Trưởng thành',
    blooming: 'Nở hoa',
    fruiting: 'Kết trái',
    'seeds-fallen': 'Hạt rơi',
    humus: 'Đất mùn',
  },
};

const CATEGORY_WILT_LABELS: Record<DharmaLandscapeCategory, Record<WiltState, string>> = {
  mountain: {
    fresh: 'Vững chãi',
    drooping: 'Mờ đỉnh tuyết',
    dried: 'Xói mòn nhẹ',
    humus: 'Hóa đất mùn',
  },
  celestial: {
    fresh: 'Sáng tỏ',
    drooping: 'Dịu mờ',
    dried: 'Khuất ánh',
    humus: 'Tan vào hư không',
  },
  water: {
    fresh: 'Tuôn chảy',
    drooping: 'Nước vơi dần',
    dried: 'Suối cạn dần',
    humus: 'Hóa đất mùn',
  },
  tree: {
    fresh: 'Xanh tươi',
    drooping: 'Úa lá nhẹ',
    dried: 'Rụng lá khô',
    humus: 'Hóa đất mùn',
  },
  flower: WILT_LABELS,
};

export function getCategoryStageLabel(plant: GardenPlant): string {
  if (plant.type !== 'flower') {
    return STAGE_LABELS[plant.stage];
  }
  const cat = getPlantLandscapeCategory(plant);
  return CATEGORY_STAGE_LABELS[cat][plant.stage as FlowerStage] ?? STAGE_LABELS[plant.stage];
}

export function getCategoryWiltLabel(plant: GardenPlant): string {
  const wilt = getFlowerWiltState(plant);
  if (plant.type !== 'flower') return WILT_LABELS[wilt];
  const cat = getPlantLandscapeCategory(plant);
  return CATEGORY_WILT_LABELS[cat][wilt];
}

// Lưới 2 hàng x 4 cột: 0..3 hàng sau, 4..7 hàng trước
export function getAdjacentPlotIndices(plotIndex: number): number[] {
  if (plotIndex < 0 || plotIndex >= GARDEN_PLOT_COUNT) return [];
  const col = plotIndex % 4;
  const row = Math.floor(plotIndex / 4);
  const neighbors: number[] = [];
  if (col > 0) neighbors.push(row * 4 + (col - 1));
  if (col < 3) neighbors.push(row * 4 + (col + 1));
  neighbors.push((1 - row) * 4 + col);
  return neighbors;
}

export function createEmptyGardenState(nowMs = Date.now()): MindGardenState {
  return {
    schemaVersion: 1,
    plots: Array.from({ length: GARDEN_PLOT_COUNT }, () => null),
    updatedAt: nowMs,
  };
}

function makeEntryId(prefix: string, nowMs: number): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${nowMs}-${rand}`;
}

export function getFlowerWiltState(plant: GardenPlant): WiltState {
  if (plant.type !== 'flower') {
    return plant.vitality <= 0 ? 'humus' : 'fresh';
  }
  if (plant.stage === 'humus' || plant.vitality <= 0) return 'humus';
  if (plant.vitality > 60) return 'fresh';
  if (plant.vitality > 30) return 'drooping';
  return 'dried';
}

export function computeFlowerStage(plant: {
  gardenAgeDays: number;
  careCount: number;
  vitality: number;
  joyConfirmed: boolean;
  bloomedAtAgeDays?: number | null;
  currentStage?: PlantStage;
}): FlowerStage {
  if (plant.vitality <= 0 || plant.currentStage === 'humus') {
    return 'humus';
  }
  if (plant.currentStage === 'seeds-fallen') {
    return 'seeds-fallen';
  }
  const age = plant.gardenAgeDays;
  const cares = plant.careCount;

  if (plant.joyConfirmed && age >= 4.5 && cares >= 2) {
    const bloomStart = plant.bloomedAtAgeDays ?? 4.5;
    const sinceBloom = Math.max(0, age - bloomStart);
    if (sinceBloom >= 4) return 'seeds-fallen';
    if (sinceBloom >= 2) return 'fruiting';
    return 'blooming';
  }
  if (age >= 4.5 && cares >= 2) {
    return 'mature';
  }
  if ((age >= 2.2 && cares >= 1) || age >= 3.2) {
    return 'sapling';
  }
  if (age >= 0.5 || cares >= 1) {
    return 'sprout';
  }
  return 'seed';
}

export function computeWeedStage(plant: {
  gardenAgeDays: number;
  vitality: number;
}): WeedStage {
  if (plant.vitality <= 0) return 'weed-withered';
  // Cỏ dại phát triển nhanh gấp ~2 lần hoa
  const effectiveAge = plant.gardenAgeDays * 2;
  if (effectiveAge >= 6.0) return 'weed-spreading';
  if (effectiveAge >= 3.0) return 'weed-dense';
  if (effectiveAge >= 1.0) return 'weed-young';
  return 'weed-sprout';
}

export function syncGardenState(
  state: MindGardenState,
  nowMs: number = Date.now()
): MindGardenState {
  let changed = false;
  const currentPlots = state.plots;

  // Xác định các ô đang có cỏ lan trước khi cập nhật sinh lực lân cận
  const spreadingPlots = new Set<number>();
  for (let i = 0; i < GARDEN_PLOT_COUNT; i += 1) {
    const p = currentPlots[i];
    if (p && p.type === 'weed' && p.stage === 'weed-spreading' && p.vitality > 0) {
      spreadingPlots.add(i);
    }
  }

  const nextPlots: Array<GardenPlant | null> = currentPlots.map((plant, idx) => {
    if (!plant) return null;

    const rawElapsedMs = Math.max(0, nowMs - plant.lastSyncedAt);
    const rawDeltaDays = rawElapsedMs / GARDEN_DAY_MS;
    const deltaDays = Math.min(MAX_OFFLINE_GARDEN_DAYS, rawDeltaDays);

    if (deltaDays <= 0.0001) {
      return plant;
    }

    changed = true;

    if (plant.type === 'flower') {
      if (plant.stage === 'humus' || plant.vitality <= 0) {
        const humusSince = plant.humusSince ?? nowMs;
        // Đất mùn tan dần nhẹ nhàng vào hư không sau 1 ngày vườn
        const humusAgeDays = (nowMs - humusSince) / GARDEN_DAY_MS;
        if (humusAgeDays >= 1) {
          return null;
        }
        return {
          ...plant,
          stage: 'humus',
          vitality: 0,
          humusSince,
          lastSyncedAt: nowMs,
        };
      }

      const neighbors = getAdjacentPlotIndices(idx);
      const adjacentSpreadingCount = neighbors.filter((n) => spreadingPlots.has(n)).length;
      const decayPerDay =
        FLOWER_VITALITY_DECAY_PER_DAY + adjacentSpreadingCount * WEED_SPREAD_PENALTY_PER_DAY;
      const nextVitality = Math.max(0, Math.round((plant.vitality - deltaDays * decayPerDay) * 10) / 10);
      const nextAge = plant.gardenAgeDays + deltaDays;
      const nextStage = computeFlowerStage({
        gardenAgeDays: nextAge,
        careCount: plant.careCount,
        vitality: nextVitality,
        joyConfirmed: plant.joyConfirmed,
        bloomedAtAgeDays: plant.bloomedAtAgeDays,
        currentStage: plant.stage,
      });

      const becameHumus = nextVitality <= 0;
      const humusEntry: GardenHistoryEntry | null = becameHumus
        ? {
            id: makeEntryId('humus', nowMs),
            timestamp: nowMs,
            action: 'humus' satisfies GardenHistoryAction,
            note: 'Lắng xuống thành đất mùn tự nhiên.',
          }
        : null;
      const nextHistory: GardenHistoryEntry[] = humusEntry
        ? [...plant.history, humusEntry].slice(-30)
        : plant.history;

      return {
        ...plant,
        gardenAgeDays: nextAge,
        vitality: becameHumus ? 0 : nextVitality,
        stage: nextStage,
        humusSince: becameHumus ? plant.humusSince ?? nowMs : null,
        lastSyncedAt: nowMs,
        history: nextHistory,
      };
    }

    // Cỏ dại: không héo khi bỏ quên, sinh trưởng nhanh gấp 2 lần hoa
    if (plant.stage === 'weed-withered' || plant.vitality <= 0) {
      // Sau khi đã nhận biết đủ và thành cỏ tàn, tự tan vào hư không nhẹ nhàng
      const witheredSince = plant.humusSince ?? nowMs;
      if ((nowMs - witheredSince) / GARDEN_DAY_MS >= 0.25) {
        return null;
      }
      return {
        ...plant,
        stage: 'weed-withered',
        vitality: 0,
        humusSince: witheredSince,
        lastSyncedAt: nowMs,
      };
    }

    const nextAge = plant.gardenAgeDays + deltaDays;
    const nextStage = computeWeedStage({
      gardenAgeDays: nextAge,
      vitality: plant.vitality,
    });

    return {
      ...plant,
      gardenAgeDays: nextAge,
      stage: nextStage,
      lastSyncedAt: nowMs,
    };
  });

  if (!changed) return state;

  return {
    ...state,
    plots: nextPlots,
    updatedAt: nowMs,
  };
}

export function sowSeedInGarden(
  state: MindGardenState,
  input: {
    plotIndex: number;
    type: PlantType;
    landscapeCategory?: DharmaLandscapeCategory;
    name: string;
    note?: string;
    nowMs?: number;
  }
): MindGardenState {
  const nowMs = input.nowMs ?? Date.now();
  const { plotIndex, type } = input;
  if (plotIndex < 0 || plotIndex >= GARDEN_PLOT_COUNT) return state;
  if (state.plots[plotIndex] !== null) return state;

  const trimmedName = input.name.trim();
  if (!trimmedName) return state;
  const trimmedNote = (input.note ?? '').trim();
  const resolvedCategory =
    type === 'flower'
      ? inferDharmaLandscapeCategory(trimmedName, input.landscapeCategory)
      : undefined;

  const plant: GardenPlant = {
    id: makeEntryId('plant', nowMs),
    plotIndex,
    type,
    landscapeCategory: resolvedCategory,
    name: trimmedName,
    note: trimmedNote,
    plantedAt: nowMs,
    lastCaredAt: nowMs,
    lastWateredAt: null,
    lastSyncedAt: nowMs,
    gardenAgeDays: 0,
    vitality: type === 'flower' ? 85 : 100,
    stage: type === 'flower' ? 'seed' : 'weed-sprout',
    careCount: 0,
    joyConfirmed: false,
    bloomedAtAgeDays: null,
    humusSince: null,
    history: [
      {
        id: makeEntryId('sow', nowMs),
        timestamp: nowMs,
        action: 'sow',
        note: trimmedNote || undefined,
      },
    ],
  };

  const nextPlots = [...state.plots];
  nextPlots[plotIndex] = plant;

  return {
    ...state,
    plots: nextPlots,
    updatedAt: nowMs,
  };
}

export function canWaterFlower(plant: GardenPlant, nowMs: number = Date.now()): {
  allowed: boolean;
  remainingMs: number;
} {
  if (plant.type !== 'flower') {
    return { allowed: false, remainingMs: 0 };
  }
  if (plant.stage === 'humus' || plant.stage === 'seeds-fallen') {
    return { allowed: false, remainingMs: 0 };
  }
  if (plant.lastWateredAt === null) {
    return { allowed: true, remainingMs: 0 };
  }
  const elapsed = Math.max(0, nowMs - plant.lastWateredAt);
  if (elapsed >= WATER_COOLDOWN_MS) {
    return { allowed: true, remainingMs: 0 };
  }
  return { allowed: false, remainingMs: WATER_COOLDOWN_MS - elapsed };
}

export function waterFlowerInGarden(
  state: MindGardenState,
  input: {
    plotIndex: number;
    stillPresent: 'Còn' | 'Chưa rõ';
    bringsJoyToOthers?: 'Có' | 'Chưa';
    note?: string;
    nowMs?: number;
  }
): { state: MindGardenState; watered: boolean } {
  const nowMs = input.nowMs ?? Date.now();
  const synced = syncGardenState(state, nowMs);
  const existing = synced.plots[input.plotIndex];
  if (!existing || existing.type !== 'flower') {
    return { state: synced, watered: false };
  }

  const check = canWaterFlower(existing, nowMs);
  if (!check.allowed) {
    return { state: synced, watered: false };
  }

  const nextVitality = Math.min(100, Math.round((existing.vitality + FLOWER_WATER_BOOST) * 10) / 10);
  const nextCareCount = existing.careCount + 1;
  const nextJoyConfirmed =
    existing.joyConfirmed || input.bringsJoyToOthers === 'Có';
  const nextBloomedAtAgeDays =
    nextJoyConfirmed && !existing.joyConfirmed
      ? existing.gardenAgeDays
      : existing.bloomedAtAgeDays ?? null;
  const nextStage = computeFlowerStage({
    gardenAgeDays: existing.gardenAgeDays,
    careCount: nextCareCount,
    vitality: nextVitality,
    joyConfirmed: nextJoyConfirmed,
    bloomedAtAgeDays: nextBloomedAtAgeDays,
    currentStage: existing.stage,
  });

  const cleanNote = (input.note ?? '').trim();
  const reflectionSummary =
    input.bringsJoyToOthers !== undefined
      ? `Hiện diện: ${input.stillPresent} · Niềm vui cho người khác: ${input.bringsJoyToOthers}`
      : `Hiện diện: ${input.stillPresent}`;

  const waterAction: GardenHistoryAction =
    nextJoyConfirmed && !existing.joyConfirmed ? 'bloom-joy' : 'water';
  const waterEntry: GardenHistoryEntry = {
    id: makeEntryId('water', nowMs),
    timestamp: nowMs,
    action: waterAction,
    note: cleanNote || undefined,
    reflectionAnswer: reflectionSummary,
  };
  const nextHistory: GardenHistoryEntry[] = [...existing.history, waterEntry].slice(-30);

  const nextPlots = [...synced.plots];
  nextPlots[input.plotIndex] = {
    ...existing,
    vitality: nextVitality,
    careCount: nextCareCount,
    joyConfirmed: nextJoyConfirmed,
    bloomedAtAgeDays: nextBloomedAtAgeDays,
    stage: nextStage,
    lastCaredAt: nowMs,
    lastWateredAt: nowMs,
    lastSyncedAt: nowMs,
    history: nextHistory,
  };

  return {
    state: {
      ...synced,
      plots: nextPlots,
      updatedAt: nowMs,
    },
    watered: true,
  };
}

export function recognizeWeedInGarden(
  state: MindGardenState,
  input: {
    plotIndex: number;
    stillPushing: 'Vẫn còn' | 'Đã lắng dịu';
    note?: string;
    nowMs?: number;
  }
): { state: MindGardenState; recognized: boolean; dissolved: boolean } {
  const nowMs = input.nowMs ?? Date.now();
  const synced = syncGardenState(state, nowMs);
  const existing = synced.plots[input.plotIndex];
  if (!existing || existing.type !== 'weed') {
    return { state: synced, recognized: false, dissolved: false };
  }

  const nextVitality = Math.max(0, existing.vitality - WEED_RECOGNIZE_REDUCTION);
  const dissolved = nextVitality <= 0;
  const nextStage: WeedStage = dissolved
    ? 'weed-withered'
    : computeWeedStage({
        gardenAgeDays: existing.gardenAgeDays,
        vitality: nextVitality,
      });

  const cleanNote = (input.note ?? '').trim();
  const recEntry: GardenHistoryEntry = {
    id: makeEntryId('rec', nowMs),
    timestamp: nowMs,
    action: 'recognize' satisfies GardenHistoryAction,
    note: cleanNote || undefined,
    reflectionAnswer: `Còn thúc đẩy: ${input.stillPushing}`,
  };
  const nextHistory: GardenHistoryEntry[] = [...existing.history, recEntry].slice(-30);

  const nextPlots = [...synced.plots];
  nextPlots[input.plotIndex] = {
    ...existing,
    vitality: nextVitality,
    careCount: existing.careCount + 1,
    stage: nextStage,
    lastCaredAt: nowMs,
    lastSyncedAt: nowMs,
    humusSince: dissolved ? nowMs : existing.humusSince,
    history: nextHistory,
  };

  return {
    state: {
      ...synced,
      plots: nextPlots,
      updatedAt: nowMs,
    },
    recognized: true,
    dissolved,
  };
}

export function dissolvePlantIntoEmptiness(
  state: MindGardenState,
  plotIndex: number,
  nowMs: number = Date.now()
): { state: MindGardenState; childSuggestion: ChildFlowerSuggestion | null } {
  const synced = syncGardenState(state, nowMs);
  const existing = synced.plots[plotIndex];
  if (!existing) {
    return { state: synced, childSuggestion: null };
  }

  const suggestion: ChildFlowerSuggestion | null =
    existing.type === 'flower' && existing.stage === 'seeds-fallen'
      ? {
          plotIndex,
          parentName: existing.name,
          suggestedName: existing.name.toLowerCase().startsWith('hoa con')
            ? existing.name
            : `Hoa con — ${existing.name}`,
        }
      : null;

  const nextPlots = [...synced.plots];
  nextPlots[plotIndex] = null;

  return {
    state: {
      ...synced,
      plots: nextPlots,
      updatedAt: nowMs,
    },
    childSuggestion: suggestion,
  };
}

export function getDisplayPlantLabel(plant: GardenPlant): string {
  const raw = plant.name.trim();
  if (plant.type !== 'flower') {
    if (raw.toLowerCase().startsWith('cỏ ')) return raw;
    return `Cỏ ${raw}`;
  }

  const category = getPlantLandscapeCategory(plant);
  const lower = raw.toLowerCase();
  switch (category) {
    case 'mountain':
      return lower.startsWith('núi ') ? raw : `Núi ${raw}`;
    case 'celestial':
      return lower.startsWith('ánh ') || lower.startsWith('trăng ') || lower.startsWith('mặt ')
        ? raw
        : `Ánh ${raw}`;
    case 'water':
      return lower.startsWith('suối ') || lower.startsWith('thác ') ? raw : `Suối ${raw}`;
    case 'tree':
      return lower.startsWith('cây ') ? raw : `Cây ${raw}`;
    case 'flower':
    default:
      return lower.startsWith('hoa ') ? raw : `Hoa ${raw}`;
  }
}

export function getStageReflectionQuestion(plant: GardenPlant): string {
  if (plant.type === 'weed') {
    switch (plant.stage) {
      case 'weed-sprout':
        return 'Điều gì vừa khơi dậy hạt mầm này trong lòng bạn?';
      case 'weed-young':
        return 'Hôm nay nó còn thúc đẩy bạn không?';
      case 'weed-dense':
        return 'Khi nhìn thẳng vào nó, cảm giác trong thân bạn ra sao?';
      case 'weed-spreading':
        return 'Hôm nay nó còn thúc đẩy bạn không? Chỉ cần gọi tên nhẹ nhàng.';
      case 'weed-withered':
        return 'Cơn sóng đang lắng xuống. Bạn có thể buông nhẹ để đất nghỉ ngơi.';
    }
  }

  const category = getPlantLandscapeCategory(plant);

  if (plant.stage === 'humus') {
    return 'Mọi sự đến rồi đi, trở về làm đất lành nuôi mùa sau.';
  }

  if (plant.stage === 'seeds-fallen') {
    switch (category) {
      case 'mountain':
        return 'Ngọn núi đã hoàn thành một chu kỳ nâng đỡ. Bạn có thể để nó lắng xuống làm đất lành.';
      case 'celestial':
        return 'Ánh sáng đã hoàn tất một vòng soi chiếu. Đã đến lúc buông nhẹ để trời đất nghỉ ngơi.';
      case 'water':
        return 'Dòng suối đã tưới mát cả khu vườn. Đã đến lúc để mặt nước lắng xuống vào hư không.';
      case 'tree':
        return 'Cây to đã rụng những hạt giống mới. Đã đến lúc để cây trở về đất mẹ nhẹ nhàng.';
      default:
        return 'Hạt mới đã rơi xuống đất. Đã đến lúc để hoa tan vào hư không nhẹ nhàng.';
    }
  }

  if (plant.stage === 'blooming') {
    switch (category) {
      case 'mountain':
        return 'Núi đồi đang đứng vững vàng giữa trời đất. Bạn cảm nhận sự bình an nào từ sức bền ấy?';
      case 'celestial':
        return 'Vầng sáng trí tuệ đang soi tỏ. Có góc khuất nào trong lòng vừa trở nên sáng rõ hơn?';
      case 'water':
        return 'Suối thác đang tuôn chảy mát lành. Bạn muốn gửi dòng tâm từ bi ấy đến ai lúc này?';
      case 'tree':
        return 'Tán cây đang vươn rộng che mát khu vườn. Sự vững chãi này giúp ích gì cho bạn và quanh bạn?';
      default:
        return 'Đóa hoa đang nở dịu dàng. Bạn muốn gửi lời biết ơn nhỏ nào lúc này?';
    }
  }

  switch (plant.stage) {
    case 'seed':
      return 'Hạt giống này đang được ươm từ điều nhỏ bé nào hôm nay?';
    case 'sprout':
      return 'Hôm nay thiện pháp này còn hiện diện trong một khoảnh khắc nào không?';
    case 'sapling':
      return 'Bạn có thấy mình nhẹ và vững hơn một chút khi nuôi dưỡng tâm ý này không?';
    case 'mature':
      return 'Nó có mang lại niềm vui và sự bình an cho người khác không?';
    case 'fruiting':
      return 'Thành quả thầm lặng này đang nuôi dưỡng điều gì quanh bạn?';
    default:
      return 'Trong tâm lúc này, điều gì đang hiện diện?';
  }
}

export function formatGardenDaysElapsed(lastTimestamp: number, nowMs = Date.now()): string {
  const diffMs = Math.max(0, nowMs - lastTimestamp);
  const days = diffMs / GARDEN_DAY_MS;
  if (days < 0.08) return 'vừa mới đây';
  if (days < 1) {
    const mins = Math.max(1, Math.round(diffMs / 60_000));
    return `${mins} phút trước`;
  }
  const rounded = Math.round(days * 10) / 10;
  return `${rounded} ngày vườn trước`;
}

export function formatRemainingCooldown(remainingMs: number): string {
  const mins = Math.max(1, Math.ceil(remainingMs / 60_000));
  if (mins >= 60) return 'khoảng 1 giờ nữa';
  return `khoảng ${mins} phút nữa`;
}

export function getGentleGardenReminderNotice(
  state: MindGardenState,
  nowMs = Date.now()
): string | null {
  const hasSeedFallen = state.plots.some(
    (p) => p && p.type === 'flower' && p.stage === 'seeds-fallen'
  );
  if (hasSeedFallen) {
    return 'Vườn có một yếu tố đã viên mãn chu kỳ và sẵn sàng tan vào hư không.';
  }
  const needsLook = state.plots.some(
    (p) =>
      p &&
      p.type === 'flower' &&
      p.stage !== 'humus' &&
      (p.vitality <= 55 || nowMs - p.lastCaredAt >= GARDEN_DAY_MS * 2)
  );
  if (needsLook) {
    return 'Vườn có một cảnh giới đang cần được bạn ghé thăm và nuôi dưỡng.';
  }
  return null;
}
