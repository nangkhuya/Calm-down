export type PlantType = 'flower' | 'weed';

export type DharmaLandscapeCategory =
  | 'mountain'
  | 'celestial'
  | 'water'
  | 'tree'
  | 'flower';

export type FlowerStage =
  | 'seed'
  | 'sprout'
  | 'sapling'
  | 'mature'
  | 'blooming'
  | 'fruiting'
  | 'seeds-fallen'
  | 'humus';

export type WeedStage =
  | 'weed-sprout'
  | 'weed-young'
  | 'weed-dense'
  | 'weed-spreading'
  | 'weed-withered';

export type PlantStage = FlowerStage | WeedStage;

export type WiltState = 'fresh' | 'drooping' | 'dried' | 'humus';

export type GardenHistoryAction =
  | 'sow'
  | 'water'
  | 'recognize'
  | 'bloom-joy'
  | 'dissolve'
  | 'humus';

export interface GardenHistoryEntry {
  id: string;
  timestamp: number;
  action: GardenHistoryAction;
  note?: string;
  reflectionAnswer?: string;
}

export interface GardenPlant {
  id: string;
  plotIndex: number;
  type: PlantType;
  landscapeCategory?: DharmaLandscapeCategory;
  name: string;
  note: string;
  plantedAt: number;
  lastCaredAt: number;
  lastWateredAt: number | null;
  lastSyncedAt: number;
  gardenAgeDays: number;
  vitality: number; // 0..100
  stage: PlantStage;
  careCount: number;
  joyConfirmed: boolean;
  bloomedAtAgeDays?: number | null;
  humusSince: number | null;
  history: GardenHistoryEntry[];
}

export interface MindGardenState {
  schemaVersion: 1;
  plots: Array<GardenPlant | null>; // Fixed length 8
  updatedAt: number;
}

export interface GardenVisualFxEvent {
  id: number;
  plotIndex: number;
  kind: 'seed-drop' | 'water' | 'recognize' | 'bloom' | 'dissolve';
  plantType: PlantType;
  timestamp: number;
}

export interface ChildFlowerSuggestion {
  plotIndex: number;
  suggestedName: string;
  parentName: string;
}

export interface GardenBackupPayload {
  app: 'an-tam';
  kind: 'mind-garden-backup';
  schemaVersion: 1;
  exportedAt: number;
  state: MindGardenState;
}
