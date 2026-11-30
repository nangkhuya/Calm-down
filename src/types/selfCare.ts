export type TherapyModuleKey =
  | 'checkins'
  | 'custom_contexts'
  | 'stabilize_sessions'
  | 'cbt_records'
  | 'dbt_skills'
  | 'act_exercises'
  | 'mbsr_logs';

export type StabilizeExerciseId =
  | 'grounding_54321'
  | 'long_exhale_breathing'
  | 'pmr'
  | 'dbt_tipp'
  | 'dbt_stop';

export interface StabilizeSessionEntry {
  id: string;
  timestamp: number;
  exerciseId: StabilizeExerciseId;
  exerciseTitle: string;
  durationSeconds: number;
  distressBefore: number; // 0 - 10
  distressAfter: number; // 0 - 10
}

export interface StabilizeExerciseMeta {
  id: StabilizeExerciseId;
  title: string;
  shortTitle: string;
  approach: string;
  durationHint: string;
  description: string;
  shortDescription: string;
}

export interface EmotionCheckInEntry {
  id: string;
  timestamp: number;
  emotions: string[];
  intensity: number; // 0 - 10
  contexts: string[];
  sleepHours: number;
  sleepQuality: number; // 1 - 5
  note?: string;
}

export interface StoredTherapyRecord<T = unknown> {
  id: string;
  module: TherapyModuleKey;
  schemaVersion: number;
  timestamp: number;
  updatedAt: number;
  data: T;
}

export interface TherapyExportPayload {
  app: 'AN TÂM';
  featureGroup: 'self-care-therapy';
  schemaVersion: number;
  exportedAt: string;
  collections: Partial<Record<TherapyModuleKey, StoredTherapyRecord[]>>;
}

export interface CareToolDefinition {
  id: string;
  title: string;
  subtitle: string;
  approach: 'Check-in' | 'CBT' | 'DBT' | 'ACT' | 'MBSR';
  durationHint: string;
  to: string;
  enabled: boolean;
}

export interface EmotionOption {
  id: string;
  label: string;
  iconName:
    | 'Sun'
    | 'Smile'
    | 'Heart'
    | 'Sunrise'
    | 'Feather'
    | 'CloudRain'
    | 'Wind'
    | 'Droplets'
    | 'Moon'
    | 'Flame'
    | 'BatteryLow'
    | 'CircleDashed'
    | 'Compass'
    | 'Waves';
  tone: 'gentle' | 'heavy' | 'activated';
}

export interface AppToolSuggestion {
  to: string;
  title: string;
  description: string;
  actionLabel: string;
}
