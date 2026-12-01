export type TherapyModuleKey =
  | 'checkins'
  | 'custom_contexts'
  | 'stabilize_sessions'
  | 'cbt_records'
  | 'worry_time_settings'
  | 'worry_time_items'
  | 'worry_time_sessions'
  | 'ba_tasks'
  | 'act_values'
  | 'act_defusions'
  | 'self_compassion_letters'
  | 'gratitude_achievements'
  | 'self_compassion_settings'
  | 'safety_plan'
  | 'sleep_logs'
  | 'sleep_routines'
  | 'dbt_skills'
  | 'act_exercises'
  | 'mbsr_logs';

export interface AutomaticThoughtItem {
  id: string;
  text: string;
  isHot: boolean;
}

export interface ThoughtRecordEntry {
  id: string;
  timestamp: number;
  updatedAt: number;
  status: 'draft' | 'completed';
  currentStep: number;
  situation: string;
  emotions: string[];
  emotionIntensityBefore: number; // 0 - 10
  automaticThoughts: AutomaticThoughtItem[];
  beliefBefore: number; // 0 - 100
  evidenceFor: string;
  evidenceAgainst: string;
  cognitiveTrapIds: string[];
  balancedThought: string;
  emotionIntensityAfter: number; // 0 - 10
  beliefAfter: number; // 0 - 100
}

export interface CognitiveTrapDefinition {
  id: string;
  name: string;
  oneSentenceDescription: string;
  everydayExample: string;
  reflectionQuestions: string[];
}

export interface WorryTimeSettings {
  enabled: boolean;
  startTime: string; // HH:MM
  durationMinutes: number;
  browserNotificationEnabled: boolean;
  lastNotifiedDate?: string;
  lastBannerDismissedDate?: string;
}

export type WorryDisposition = 'pending' | 'actionable' | 'out_of_control';

export interface WorryTimeItem {
  id: string;
  createdAt: number;
  updatedAt: number;
  text: string;
  disposition: WorryDisposition;
  actionStep?: string;
  resolvedAt?: number;
  sessionId?: string;
}

export interface WorryTimeSessionEntry {
  id: string;
  timestamp: number;
  durationSeconds: number;
  reviewedCount: number;
  actionableCount: number;
  outOfControlCount: number;
  itemsSnapshot: Array<{
    id: string;
    text: string;
    disposition: WorryDisposition;
    actionStep?: string;
  }>;
}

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

export type CheckInMode = 'simple' | 'nuanced' | 'practitioner';

export type VedanaId = 'lac-tho' | 'kho-tho' | 'xa-tho';

export type Step1SelectionKind = 'camxuc' | 'trangthai';
export type Step1IntensityLevel = 1 | 2 | 3 | 4 | 5;

export interface Step1SelectionItem {
  loai: Step1SelectionKind;
  id: string;
  ten: string;
  sacThai: string | null;
  sacThaiId?: string | null;
  capDo: Step1IntensityLevel | null;
}

export interface Step1ResultPayload {
  chuaGoiTen: boolean;
  danhSach: Step1SelectionItem[];
  camGiacCoThe: string[];
}

export interface PracticeStateSelection {
  id: string;
  group: 'practice';
  capDo?: Step1IntensityLevel | null;
}

export interface UnderneathSelection {
  familyId: string;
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
  mode?: CheckInMode;
  practice?: PracticeStateSelection[];
  vedana?: VedanaId;
  bodySensations?: string[];
  underneath?: UnderneathSelection;
  step1Selections?: Step1SelectionItem[];
  chuaGoiTen?: boolean;
  camGiacCoThe?: string[];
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
  approach: 'Check-in' | 'CBT' | 'DBT' | 'ACT' | 'MBSR' | 'Tự thương mình' | 'An toàn' | 'Giấc ngủ';
  durationHint: string;
  to: string;
  enabled: boolean;
  hub?: 'care' | 'companion';
  secondaryLink?: {
    to: string;
    label: string;
  };
}

export type DayOfWeekKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type TimeSlotKey = 'morning' | 'noon' | 'afternoon' | 'evening';

export interface BehavioralTaskEntry {
  id: string;
  createdAt: number;
  updatedAt: number;
  title: string;
  dayOfWeek: DayOfWeekKey;
  timeSlot: TimeSlotKey;
  durationMinutes: number; // 5 - 15
  justFiveMinutesMode: boolean;
  predictedEnjoyment: number; // 0 - 10
  predictedMastery: number; // 0 - 10
  status: 'planned' | 'completed' | 'skipped';
  actualEnjoyment?: number; // 0 - 10
  actualMastery?: number; // 0 - 10
  completedAt?: number;
  linkedValueDomainId?: string;
}

export interface BehavioralTaskSuggestion {
  id: string;
  title: string;
  durationMinutes: number;
  recommendedSlot: TimeSlotKey;
}

export interface ActValueArea {
  id: string;
  name: string;
  description: string;
  sampleIntention: string;
  suggestedAction: string;
}

export interface ActValueEntry {
  id: string; // matches ActValueArea id
  updatedAt: number;
  importance: number; // 0 - 10
  livingBy: number; // 0 - 10
  intention: string;
  suggestedSmallAction: string;
}

export interface ActDefusionLog {
  id: string;
  timestamp: number;
  thought: string;
  storyName: string;
}

export interface SelfCompassionLetterEntry {
  id: string;
  timestamp: number;
  updatedAt: number;
  mindfulnessPart: string; // Step 1: Ghi nhận khó khăn
  commonHumanityPart: string; // Step 2: Ai cũng có lúc như vậy
  friendKindnessPart: string; // Step 3: Viết như nói với một người bạn thân
}

export interface GratitudeItem {
  id: string;
  kind: 'gratitude' | 'achievement';
  text: string;
}

export interface GratitudeAchievementEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD
  timestamp: number;
  updatedAt: number;
  skippedToday?: boolean;
  items: GratitudeItem[];
}

export interface SelfCompassionSettings {
  selfKindnessReminderEnabled: boolean;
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

export interface EmotionNuanceDefinition {
  id: string;
  familyId: string;
  label: string;
  gloss: string;
}

export interface EmotionFamilyDefinition extends EmotionOption {
  gloss: string;
  nuances: EmotionNuanceDefinition[];
}

export interface PracticeStateDefinition {
  id: string;
  label: string;
  sub: string;
  gloss: string;
}

export interface VedanaDefinition {
  id: VedanaId;
  label: string;
  sub: string;
}

export interface BodySensationDefinition {
  id: string;
  label: string;
}

export interface AppToolSuggestion {
  to: string;
  title: string;
  description: string;
  actionLabel: string;
}

export interface SafetyPlanContact {
  id: string;
  name: string;
  phone: string;
  note?: string;
}

export interface SafetyPlanPersonalHotline {
  id: string;
  name: string;
  phone: string;
  description?: string;
}

export interface SafetyPlanSong {
  id: string;
  title: string;
  link?: string;
}

export interface SafetyPlanImage {
  id: string;
  caption?: string;
  dataUrl: string;
  createdAt: number;
}

export interface SafetyPlanData {
  updatedAt: number;
  warningSigns: string[];
  selfSoothingActions: string[];
  linkedStabilizeIds: StabilizeExerciseId[];
  distractions: string[];
  contacts: SafetyPlanContact[];
  customHotlines: SafetyPlanPersonalHotline[];
  environmentSafetyNote: string;
  reasonsToStay: string[];
  personalKit: {
    songs: SafetyPlanSong[];
    quotes: string[];
    images: SafetyPlanImage[];
    activities: string[];
  };
}

export interface SleepLogEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD (morning wake date)
  timestamp: number;
  updatedAt: number;
  bedtime: string; // HH:MM
  wakeTime: string; // HH:MM
  durationHours: number;
  quality: number; // 1 - 5
  factors: string[];
  note?: string;
}

export interface SleepRoutineConfig {
  selectedStepIds: string[];
  stepDurationsSeconds: Record<string, number>;
  updatedAt: number;
}
