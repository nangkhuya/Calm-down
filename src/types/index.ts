import type { ThemePreference } from '../config/themeConfig.ts';

export type WorryStorageMode = 'ephemeral' | 'saved' | 'delete_after_fold';

export interface WorryNote {
  id: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  storageMode: 'saved';
}

export type MoodState =
  | 'binh_an'
  | 'vui_ve'
  | 'buon'
  | 'lo_lang'
  | 'cang_thang'
  | 'tuc_gian'
  | 'met_moi'
  | 'khong_ro';

export interface MoodShade {
  mood: MoodState;
  intensity: number;
}

export interface MoodEntry {
  id: string;
  mood: MoodState;
  intensity?: number;
  shades?: MoodShade[];
  note?: string;
  createdAt: number;
}

export interface PracticeSession {
  id: string;
  exerciseId: string;
  completedAt: number;
  durationSeconds: number;
}

export interface AppPreferences {
  id: 'user-prefs';
  theme: ThemePreference;
  reducedMotion: boolean;
  reducedOtherMotion: boolean;
  largeText: boolean;
  masterVolume: number;
  aiNoticeAccepted: boolean;
  updatedAt: number;
}

export type CompanionMode = 'listen' | 'untangle' | 'ground';
export type RequestedCompanionMode = 'auto' | CompanionMode;
export type SafetyLevel = 'none' | 'watch' | 'urgent';
export type SuggestedAction =
  | 'continue'
  | 'suggest_grounding'
  | 'suggest_worry_box'
  | 'suggest_practice'
  | 'seek_human_support'
  | 'gentle_close';

export interface CompanionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: CompanionMode;
  suggestedMode?: CompanionMode;
  safetyLevel?: SafetyLevel;
  suggestedAction?: SuggestedAction;
  createdAt: number;
}

export interface SanctuaryTrackConfig {
  id: string;
  title: string;
  subtitle: string;
  audioSrc: string;
  imageSrc: string;
  imageAlt: string;
  credit?: string;
  isCustom?: boolean;
  useDefaultIcon?: boolean;
  mediaKind?: 'audio' | 'video' | 'youtube';
  youtubeId?: string;
  createdAt?: number;
}

export interface ReminderActivity {
  id: string;
  title: string;
  description: string;
  times: string[];
  enabled: boolean;
  customMessage: string;
  isDefault: boolean;
  targetRoute?: string;
}

export interface ReminderDailyState {
  dateKey: string;
  completedIds: string[];
  snoozedUntil: Record<string, number>;
  triggeredSlots: Record<string, boolean>;
}

export interface ReminderStoreState {
  activities: ReminderActivity[];
  daily: ReminderDailyState;
  browserNotificationEnabled: boolean;
}

export interface ExportBundle {
  app: 'AN TÂM';
  version: string;
  exportedAt: string;
  worryNotes: WorryNote[];
  moodEntries: MoodEntry[];
  practiceHistory: PracticeSession[];
  preferences: Omit<AppPreferences, 'id'>;
  reminders?: ReminderStoreState;
  selfCareTherapy?: unknown;
}
