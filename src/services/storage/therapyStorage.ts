import Dexie, { type Table } from 'dexie';
import type {
  ActDefusionLog,
  ActValueEntry,
  BehavioralTaskEntry,
  EmotionCheckInEntry,
  GratitudeAchievementEntry,
  GratitudeItem,
  SafetyPlanData,
  SelfCompassionLetterEntry,
  SelfCompassionSettings,
  SleepLogEntry,
  SleepRoutineConfig,
  StabilizeExerciseId,
  StabilizeSessionEntry,
  StoredTherapyRecord,
  TherapyExportPayload,
  TherapyModuleKey,
  ThoughtRecordEntry,
  WorryTimeItem,
  WorryTimeSessionEntry,
  WorryTimeSettings,
} from '../../types/selfCare.ts';

export const THERAPY_STORAGE_SCHEMA_VERSION = 1;
const LOCAL_FALLBACK_KEY = 'an_tam_therapy_storage_v1';

class AnTamTherapyDatabase extends Dexie {
  records!: Table<StoredTherapyRecord, string>;

  constructor() {
    super('anTamTherapyLocalDB');
    this.version(1).stores({
      records: 'id, module, timestamp, updatedAt, [module+timestamp]',
    });
  }
}

let dbInstance: AnTamTherapyDatabase | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getDb(): AnTamTherapyDatabase | null {
  if (!isIndexedDbAvailable()) return null;
  if (!dbInstance) {
    dbInstance = new AnTamTherapyDatabase();
  }
  return dbInstance;
}

function readLocalFallback(): StoredTherapyRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredTherapyRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(records: StoredTherapyRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota errors on mirror fallback
  }
}

export function createTherapyId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `care-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Nâng cấp payload cũ lên schemaVersion hiện tại khi nhập JSON.
 */
export function migrateTherapyPayload(raw: unknown): TherapyExportPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Dữ liệu JSON không đúng định dạng.');
  }
  const obj = raw as Partial<TherapyExportPayload>;
  if (obj.app && obj.app !== 'AN TÂM') {
    throw new Error('Tệp JSON không thuộc ứng dụng AN TÂM.');
  }

  const version = typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1;
  if (version > THERAPY_STORAGE_SCHEMA_VERSION) {
    throw new Error(
      `Tệp JSON dùng phiên bản mới hơn (${version}). Vui lòng cập nhật ứng dụng trước khi nhập.`
    );
  }

  const collections: Partial<Record<TherapyModuleKey, StoredTherapyRecord[]>> = {};
  if (obj.collections && typeof obj.collections === 'object') {
    for (const [moduleKey, list] of Object.entries(obj.collections)) {
      if (!Array.isArray(list)) continue;
      collections[moduleKey as TherapyModuleKey] = list
        .filter((item): item is StoredTherapyRecord => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          id: typeof item.id === 'string' && item.id.trim() ? item.id : createTherapyId(),
          module: (item.module || moduleKey) as TherapyModuleKey,
          schemaVersion: THERAPY_STORAGE_SCHEMA_VERSION,
          timestamp: typeof item.timestamp === 'number' ? item.timestamp : Date.now(),
          updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
          data: item.data,
        }));
    }
  }

  return {
    app: 'AN TÂM',
    featureGroup: 'self-care-therapy',
    schemaVersion: THERAPY_STORAGE_SCHEMA_VERSION,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    collections,
  };
}

export async function readModuleRecords<T>(
  module: TherapyModuleKey
): Promise<StoredTherapyRecord<T>[]> {
  const db = getDb();
  if (db) {
    try {
      const rows = await db.records.where('module').equals(module).toArray();
      return (rows as StoredTherapyRecord<T>[]).sort((a, b) => b.timestamp - a.timestamp);
    } catch {
      // Fallback to localStorage if IndexedDB fails
    }
  }
  return (readLocalFallback() as StoredTherapyRecord<T>[])
    .filter((r) => r.module === module)
    .sort((a, b) => b.timestamp - a.timestamp);
}

export async function readModuleData<T>(module: TherapyModuleKey): Promise<T[]> {
  const records = await readModuleRecords<T>(module);
  return records.map((r) => r.data);
}

export async function readRecordById<T>(id: string): Promise<StoredTherapyRecord<T> | undefined> {
  const db = getDb();
  if (db) {
    try {
      return (await db.records.get(id)) as StoredTherapyRecord<T> | undefined;
    } catch {
      // Fallback below
    }
  }
  return readLocalFallback().find((r) => r.id === id) as StoredTherapyRecord<T> | undefined;
}

export async function writeModuleRecord<T>(
  module: TherapyModuleKey,
  id: string,
  data: T,
  timestamp?: number
): Promise<StoredTherapyRecord<T>> {
  const now = Date.now();
  const existing = await readRecordById<T>(id);
  const record: StoredTherapyRecord<T> = {
    id,
    module,
    schemaVersion: THERAPY_STORAGE_SCHEMA_VERSION,
    timestamp: timestamp ?? existing?.timestamp ?? now,
    updatedAt: now,
    data,
  };

  const db = getDb();
  if (db) {
    try {
      await db.records.put(record);
    } catch {
      // Also write fallback below
    }
  }

  const current = readLocalFallback().filter((r) => r.id !== id);
  current.push(record);
  writeLocalFallback(current);

  return record;
}

export async function deleteModuleRecord(id: string): Promise<void> {
  const db = getDb();
  if (db) {
    try {
      await db.records.delete(id);
    } catch {
      // Fallback below
    }
  }
  const remaining = readLocalFallback().filter((r) => r.id !== id);
  writeLocalFallback(remaining);
}

export async function clearModuleRecords(module: TherapyModuleKey): Promise<void> {
  const db = getDb();
  if (db) {
    try {
      await db.records.where('module').equals(module).delete();
    } catch {
      // Fallback below
    }
  }
  const remaining = readLocalFallback().filter((r) => r.module !== module);
  writeLocalFallback(remaining);
}

export async function clearAllTherapyRecords(): Promise<void> {
  const db = getDb();
  if (db) {
    try {
      await db.records.clear();
    } catch {
      // Fallback below
    }
  }
  writeLocalFallback([]);
}

export async function readAllTherapyRecords(): Promise<StoredTherapyRecord[]> {
  const db = getDb();
  if (db) {
    try {
      const rows = await db.records.toArray();
      return rows.sort((a, b) => b.timestamp - a.timestamp);
    } catch {
      // Fallback below
    }
  }
  return readLocalFallback().sort((a, b) => b.timestamp - a.timestamp);
}

export async function exportTherapyBundle(): Promise<TherapyExportPayload> {
  const all = await readAllTherapyRecords();
  const collections: Partial<Record<TherapyModuleKey, StoredTherapyRecord[]>> = {};

  for (const rec of all) {
    if (!collections[rec.module]) {
      collections[rec.module] = [];
    }
    collections[rec.module]!.push(rec);
  }

  return {
    app: 'AN TÂM',
    featureGroup: 'self-care-therapy',
    schemaVersion: THERAPY_STORAGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    collections,
  };
}

export async function exportTherapyJsonString(): Promise<string> {
  const bundle = await exportTherapyBundle();
  return JSON.stringify(bundle, null, 2);
}

export async function importTherapyJsonString(
  jsonText: string,
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ importedCount: number }> {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('Không thể đọc tệp JSON. Vui lòng kiểm tra lại định dạng tệp.');
  }

  const migrated = migrateTherapyPayload(raw);
  const incomingRecords = Object.values(migrated.collections).flatMap((list) => list ?? []);

  if (mode === 'replace') {
    await clearAllTherapyRecords();
  }

  const db = getDb();
  if (db && incomingRecords.length > 0) {
    try {
      await db.records.bulkPut(incomingRecords);
    } catch {
      // Fallback below
    }
  }

  const existing = mode === 'replace' ? [] : readLocalFallback();
  const map = new Map<string, StoredTherapyRecord>();
  for (const item of existing) {
    map.set(item.id, item);
  }
  for (const item of incomingRecords) {
    map.set(item.id, item);
  }
  writeLocalFallback(Array.from(map.values()));

  return { importedCount: incomingRecords.length };
}

// --- Typed helpers for Check-in cảm xúc 30 giây ---

function sanitizeCheckInEntry(input: EmotionCheckInEntry): EmotionCheckInEntry {
  return {
    id: input.id,
    timestamp: input.timestamp,
    emotions: input.emotions.slice(0, 3),
    intensity: Math.max(0, Math.min(10, Math.round(input.intensity))),
    contexts: Array.from(new Set(input.contexts.map((c) => c.trim()).filter(Boolean))),
    sleepHours: Math.max(0, Math.min(24, Math.round(input.sleepHours * 2) / 2)),
    sleepQuality: Math.max(1, Math.min(5, Math.round(input.sleepQuality))),
    note: input.note?.trim() ? input.note.trim() : undefined,
  };
}

export async function listEmotionCheckIns(): Promise<EmotionCheckInEntry[]> {
  const entries = await readModuleData<EmotionCheckInEntry>('checkins');
  return entries.sort((a, b) => b.timestamp - a.timestamp);
}

export async function saveEmotionCheckIn(
  payload: Omit<EmotionCheckInEntry, 'id' | 'timestamp'> & { timestamp?: number }
): Promise<EmotionCheckInEntry> {
  const id = createTherapyId();
  const timestamp = payload.timestamp ?? Date.now();
  const entry = sanitizeCheckInEntry({
    ...payload,
    id,
    timestamp,
  });
  await writeModuleRecord('checkins', id, entry, timestamp);
  return entry;
}

export async function updateEmotionCheckIn(
  id: string,
  patch: Omit<EmotionCheckInEntry, 'id' | 'timestamp'>
): Promise<EmotionCheckInEntry | undefined> {
  const existing = await readRecordById<EmotionCheckInEntry>(id);
  if (!existing) return undefined;
  const updated = sanitizeCheckInEntry({
    ...patch,
    id,
    timestamp: existing.timestamp,
  });
  await writeModuleRecord('checkins', id, updated, existing.timestamp);
  return updated;
}

export async function deleteEmotionCheckIn(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

export interface CustomContextTag {
  id: string;
  label: string;
}

export async function listCustomContextTags(): Promise<string[]> {
  const items = await readModuleData<CustomContextTag>('custom_contexts');
  return Array.from(new Set(items.map((i) => i.label).filter(Boolean)));
}

export async function addCustomContextTag(label: string): Promise<string> {
  const clean = label.trim();
  const id = `ctx-${clean.toLowerCase().replace(/\s+/g, '-')}`;
  await writeModuleRecord<CustomContextTag>('custom_contexts', id, { id, label: clean });
  return clean;
}

// --- Typed helpers for "Ổn định ngay" (Stabilize sessions) ---

function clampDistress(value: number): number {
  return Math.max(0, Math.min(10, Math.round(value)));
}

export async function listStabilizeSessions(): Promise<StabilizeSessionEntry[]> {
  const rows = await readModuleData<StabilizeSessionEntry>('stabilize_sessions');
  return rows.sort((a, b) => b.timestamp - a.timestamp);
}

export async function saveStabilizeSession(
  payload: Omit<StabilizeSessionEntry, 'id' | 'timestamp'> & { timestamp?: number }
): Promise<StabilizeSessionEntry> {
  const id = createTherapyId();
  const timestamp = payload.timestamp ?? Date.now();
  const entry: StabilizeSessionEntry = {
    id,
    timestamp,
    exerciseId: payload.exerciseId,
    exerciseTitle: payload.exerciseTitle,
    durationSeconds: Math.max(0, Math.round(payload.durationSeconds)),
    distressBefore: clampDistress(payload.distressBefore),
    distressAfter: clampDistress(payload.distressAfter),
  };
  await writeModuleRecord('stabilize_sessions', id, entry, timestamp);
  return entry;
}

export async function deleteStabilizeSession(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

// --- Typed helpers for Thought Record (CBT) ---

function clampPercentage(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function sanitizeThoughtRecord(input: ThoughtRecordEntry): ThoughtRecordEntry {
  const thoughts = Array.isArray(input.automaticThoughts)
    ? input.automaticThoughts
        .map((item) => ({
          id: item.id || createTherapyId(),
          text: item.text.trim(),
          isHot: Boolean(item.isHot),
        }))
        .filter((item) => item.text.length > 0)
    : [];

  // Ensure at most 1 hot thought, defaulting to first if none marked when thoughts exist
  let foundHot = false;
  const normalizedThoughts = thoughts.map((t) => {
    if (t.isHot && !foundHot) {
      foundHot = true;
      return t;
    }
    return { ...t, isHot: false };
  });
  if (!foundHot && normalizedThoughts.length > 0) {
    normalizedThoughts[0].isHot = true;
  }

  return {
    id: input.id,
    timestamp: input.timestamp,
    updatedAt: input.updatedAt,
    status: input.status === 'completed' ? 'completed' : 'draft',
    currentStep: Math.max(1, Math.min(7, Math.round(input.currentStep || 1))),
    situation: input.situation.trim(),
    emotions: Array.from(new Set(input.emotions.map((e) => e.trim()).filter(Boolean))).slice(0, 3),
    emotionIntensityBefore: clampDistress(input.emotionIntensityBefore),
    automaticThoughts: normalizedThoughts,
    beliefBefore: clampPercentage(input.beliefBefore),
    evidenceFor: input.evidenceFor.trim(),
    evidenceAgainst: input.evidenceAgainst.trim(),
    cognitiveTrapIds: Array.from(
      new Set(input.cognitiveTrapIds.map((id) => id.trim()).filter(Boolean))
    ),
    balancedThought: input.balancedThought.trim(),
    emotionIntensityAfter: clampDistress(input.emotionIntensityAfter),
    beliefAfter: clampPercentage(input.beliefAfter),
  };
}

export async function listThoughtRecords(): Promise<ThoughtRecordEntry[]> {
  const rows = await readModuleData<ThoughtRecordEntry>('cbt_records');
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveThoughtRecord(
  payload: Omit<ThoughtRecordEntry, 'id' | 'timestamp' | 'updatedAt'> & {
    id?: string;
    timestamp?: number;
  }
): Promise<ThoughtRecordEntry> {
  const now = Date.now();
  const id = payload.id || createTherapyId();
  const existing = payload.id ? await readRecordById<ThoughtRecordEntry>(id) : undefined;
  const timestamp = payload.timestamp ?? existing?.timestamp ?? now;
  const entry = sanitizeThoughtRecord({
    ...payload,
    id,
    timestamp,
    updatedAt: now,
  });
  await writeModuleRecord('cbt_records', id, entry, timestamp);
  return entry;
}

export async function deleteThoughtRecord(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

// --- Typed helpers for "Giờ lo âu" (Worry Time CBT) ---

const WORRY_TIME_SETTINGS_RECORD_ID = 'worry-time-config';

export const DEFAULT_WORRY_TIME_SETTINGS: WorryTimeSettings = {
  enabled: false,
  startTime: '18:00',
  durationMinutes: 20,
  browserNotificationEnabled: false,
};

export async function getWorryTimeSettings(): Promise<WorryTimeSettings> {
  const record = await readRecordById<WorryTimeSettings>(WORRY_TIME_SETTINGS_RECORD_ID);
  if (!record?.data) {
    return { ...DEFAULT_WORRY_TIME_SETTINGS };
  }
  return {
    ...DEFAULT_WORRY_TIME_SETTINGS,
    ...record.data,
    durationMinutes: Math.max(5, Math.min(60, Math.round(record.data.durationMinutes || 20))),
  };
}

export async function saveWorryTimeSettings(
  patch: Partial<WorryTimeSettings>
): Promise<WorryTimeSettings> {
  const current = await getWorryTimeSettings();
  const next: WorryTimeSettings = {
    ...current,
    ...patch,
    durationMinutes: Math.max(
      5,
      Math.min(60, Math.round((patch.durationMinutes ?? current.durationMinutes) || 20))
    ),
  };
  await writeModuleRecord('worry_time_settings', WORRY_TIME_SETTINGS_RECORD_ID, next);
  return next;
}

export async function listWorryTimeItems(): Promise<WorryTimeItem[]> {
  const rows = await readModuleData<WorryTimeItem>('worry_time_items');
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function addWorryTimeItem(text: string): Promise<WorryTimeItem> {
  const clean = text.trim();
  if (!clean) {
    throw new Error('Nội dung điều bận tâm không được để trống.');
  }
  const now = Date.now();
  const id = createTherapyId();
  const item: WorryTimeItem = {
    id,
    createdAt: now,
    updatedAt: now,
    text: clean,
    disposition: 'pending',
  };
  await writeModuleRecord('worry_time_items', id, item, now);
  return item;
}

export async function updateWorryTimeItem(
  id: string,
  patch: Partial<Pick<WorryTimeItem, 'text' | 'disposition' | 'actionStep' | 'resolvedAt' | 'sessionId'>>
): Promise<WorryTimeItem | undefined> {
  const existing = await readRecordById<WorryTimeItem>(id);
  if (!existing?.data) return undefined;
  const now = Date.now();
  const updated: WorryTimeItem = {
    ...existing.data,
    ...patch,
    text: patch.text !== undefined ? patch.text.trim() || existing.data.text : existing.data.text,
    actionStep:
      patch.actionStep !== undefined ? patch.actionStep.trim() || undefined : existing.data.actionStep,
    updatedAt: now,
  };
  await writeModuleRecord('worry_time_items', id, updated, existing.timestamp);
  return updated;
}

export async function deleteWorryTimeItem(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

export async function listWorryTimeSessions(): Promise<WorryTimeSessionEntry[]> {
  const rows = await readModuleData<WorryTimeSessionEntry>('worry_time_sessions');
  return rows.sort((a, b) => b.timestamp - a.timestamp);
}

export async function saveWorryTimeSession(
  payload: Omit<WorryTimeSessionEntry, 'id' | 'timestamp'> & { timestamp?: number }
): Promise<WorryTimeSessionEntry> {
  const id = createTherapyId();
  const timestamp = payload.timestamp ?? Date.now();
  const entry: WorryTimeSessionEntry = {
    id,
    timestamp,
    durationSeconds: Math.max(1, Math.round(payload.durationSeconds)),
    reviewedCount: Math.max(0, payload.reviewedCount),
    actionableCount: Math.max(0, payload.actionableCount),
    outOfControlCount: Math.max(0, payload.outOfControlCount),
    itemsSnapshot: payload.itemsSnapshot,
  };
  await writeModuleRecord('worry_time_sessions', id, entry, timestamp);
  return entry;
}

export async function deleteWorryTimeSession(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

// --- Typed helpers for Kích hoạt hành vi (Behavioral Activation) ---

export async function listBehavioralTasks(): Promise<BehavioralTaskEntry[]> {
  const rows = await readModuleData<BehavioralTaskEntry>('ba_tasks');
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveBehavioralTask(
  payload: Omit<BehavioralTaskEntry, 'id' | 'createdAt' | 'updatedAt' | 'status'> & {
    id?: string;
    status?: BehavioralTaskEntry['status'];
  }
): Promise<BehavioralTaskEntry> {
  const now = Date.now();
  const id = payload.id || createTherapyId();
  const existing = payload.id ? await readRecordById<BehavioralTaskEntry>(id) : undefined;
  const createdAt = existing?.data?.createdAt ?? now;
  const entry: BehavioralTaskEntry = {
    id,
    createdAt,
    updatedAt: now,
    title: payload.title.trim(),
    dayOfWeek: payload.dayOfWeek,
    timeSlot: payload.timeSlot,
    durationMinutes: Math.max(5, Math.min(60, Math.round(payload.durationMinutes || 10))),
    justFiveMinutesMode: Boolean(payload.justFiveMinutesMode),
    predictedEnjoyment: clampDistress(payload.predictedEnjoyment),
    predictedMastery: clampDistress(payload.predictedMastery),
    status: payload.status ?? existing?.data?.status ?? 'planned',
    actualEnjoyment:
      payload.actualEnjoyment !== undefined
        ? clampDistress(payload.actualEnjoyment)
        : existing?.data?.actualEnjoyment,
    actualMastery:
      payload.actualMastery !== undefined
        ? clampDistress(payload.actualMastery)
        : existing?.data?.actualMastery,
    completedAt: payload.completedAt ?? existing?.data?.completedAt,
    linkedValueDomainId: payload.linkedValueDomainId ?? existing?.data?.linkedValueDomainId,
  };
  await writeModuleRecord('ba_tasks', id, entry, createdAt);
  return entry;
}

export async function updateBehavioralTask(
  id: string,
  patch: Partial<
    Pick<
      BehavioralTaskEntry,
      | 'title'
      | 'dayOfWeek'
      | 'timeSlot'
      | 'durationMinutes'
      | 'justFiveMinutesMode'
      | 'predictedEnjoyment'
      | 'predictedMastery'
      | 'status'
      | 'actualEnjoyment'
      | 'actualMastery'
      | 'completedAt'
    >
  >
): Promise<BehavioralTaskEntry | undefined> {
  const existing = await readRecordById<BehavioralTaskEntry>(id);
  if (!existing?.data) return undefined;
  const now = Date.now();
  const updated: BehavioralTaskEntry = {
    ...existing.data,
    ...patch,
    title: patch.title !== undefined ? patch.title.trim() || existing.data.title : existing.data.title,
    predictedEnjoyment:
      patch.predictedEnjoyment !== undefined
        ? clampDistress(patch.predictedEnjoyment)
        : existing.data.predictedEnjoyment,
    predictedMastery:
      patch.predictedMastery !== undefined
        ? clampDistress(patch.predictedMastery)
        : existing.data.predictedMastery,
    actualEnjoyment:
      patch.actualEnjoyment !== undefined
        ? clampDistress(patch.actualEnjoyment)
        : existing.data.actualEnjoyment,
    actualMastery:
      patch.actualMastery !== undefined
        ? clampDistress(patch.actualMastery)
        : existing.data.actualMastery,
    updatedAt: now,
  };
  await writeModuleRecord('ba_tasks', id, updated, existing.timestamp);
  return updated;
}

export async function deleteBehavioralTask(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

// --- Typed helpers for ACT (Giá trị sống & Tách khỏi suy nghĩ) ---

export async function listActValues(): Promise<ActValueEntry[]> {
  return readModuleData<ActValueEntry>('act_values');
}

export async function saveActValue(
  payload: Omit<ActValueEntry, 'updatedAt'>
): Promise<ActValueEntry> {
  const now = Date.now();
  const entry: ActValueEntry = {
    id: payload.id,
    updatedAt: now,
    importance: clampDistress(payload.importance),
    livingBy: clampDistress(payload.livingBy),
    intention: payload.intention.trim(),
    suggestedSmallAction: payload.suggestedSmallAction.trim(),
  };
  await writeModuleRecord('act_values', `act-val-${payload.id}`, entry, now);
  return entry;
}

export async function listActDefusions(): Promise<ActDefusionLog[]> {
  const rows = await readModuleData<ActDefusionLog>('act_defusions');
  return rows.sort((a, b) => b.timestamp - a.timestamp);
}

export async function saveActDefusion(
  payload: Omit<ActDefusionLog, 'id' | 'timestamp'>
): Promise<ActDefusionLog> {
  const now = Date.now();
  const id = createTherapyId();
  const entry: ActDefusionLog = {
    id,
    timestamp: now,
    thought: payload.thought.trim(),
    storyName: payload.storyName.trim(),
  };
  await writeModuleRecord('act_defusions', id, entry, now);
  return entry;
}

export async function deleteActDefusion(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

// --- Typed helpers for Tự thương mình (Self-Compassion, Gratitude & Positive-only Reminder) ---

export async function listSelfCompassionLetters(): Promise<SelfCompassionLetterEntry[]> {
  const rows = await readModuleData<SelfCompassionLetterEntry>('self_compassion_letters');
  return rows.sort((a, b) => b.timestamp - a.timestamp);
}

export async function saveSelfCompassionLetter(
  payload: Omit<SelfCompassionLetterEntry, 'id' | 'timestamp' | 'updatedAt'> & { id?: string }
): Promise<SelfCompassionLetterEntry> {
  const now = Date.now();
  const id = payload.id || createTherapyId();
  const existing = payload.id ? await readRecordById<SelfCompassionLetterEntry>(id) : undefined;
  const timestamp = existing?.timestamp ?? now;
  const entry: SelfCompassionLetterEntry = {
    id,
    timestamp,
    updatedAt: now,
    mindfulnessPart: payload.mindfulnessPart.trim(),
    commonHumanityPart: payload.commonHumanityPart.trim(),
    friendKindnessPart: payload.friendKindnessPart.trim(),
  };
  await writeModuleRecord('self_compassion_letters', id, entry, timestamp);
  return entry;
}

export async function deleteSelfCompassionLetter(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

export async function listGratitudeAchievements(): Promise<GratitudeAchievementEntry[]> {
  const rows = await readModuleData<GratitudeAchievementEntry>('gratitude_achievements');
  return rows.sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.timestamp - a.timestamp);
}

export async function saveGratitudeAchievement(
  payload: Omit<GratitudeAchievementEntry, 'id' | 'timestamp' | 'updatedAt'> & { id?: string }
): Promise<GratitudeAchievementEntry> {
  const now = Date.now();
  const id = payload.id || `gratitude-${payload.dateKey}`;
  const existing = await readRecordById<GratitudeAchievementEntry>(id);
  const timestamp = existing?.timestamp ?? now;
  const cleanItems: GratitudeItem[] = payload.items
    .map((item) => ({
      id: item.id || createTherapyId(),
      kind: item.kind === 'achievement' ? ('achievement' as const) : ('gratitude' as const),
      text: item.text.trim(),
    }))
    .filter((item) => item.text.length > 0)
    .slice(0, 3);

  const entry: GratitudeAchievementEntry = {
    id,
    dateKey: payload.dateKey,
    timestamp,
    updatedAt: now,
    skippedToday: Boolean(payload.skippedToday),
    items: payload.skippedToday ? [] : cleanItems,
  };
  await writeModuleRecord('gratitude_achievements', id, entry, timestamp);
  return entry;
}

export async function deleteGratitudeAchievement(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

const SELF_COMPASSION_SETTINGS_ID = 'self-compassion-config';

export const DEFAULT_SELF_COMPASSION_SETTINGS: SelfCompassionSettings = {
  selfKindnessReminderEnabled: false,
};

export async function getSelfCompassionSettings(): Promise<SelfCompassionSettings> {
  const rec = await readRecordById<SelfCompassionSettings>(SELF_COMPASSION_SETTINGS_ID);
  if (!rec?.data) return { ...DEFAULT_SELF_COMPASSION_SETTINGS };
  return {
    selfKindnessReminderEnabled: Boolean(rec.data.selfKindnessReminderEnabled),
  };
}

export async function saveSelfCompassionSettings(
  patch: Partial<SelfCompassionSettings>
): Promise<SelfCompassionSettings> {
  const current = await getSelfCompassionSettings();
  const next: SelfCompassionSettings = {
    ...current,
    ...patch,
  };
  await writeModuleRecord('self_compassion_settings', SELF_COMPASSION_SETTINGS_ID, next);
  return next;
}

export interface SelfKindnessReminderSample {
  dateKey: string;
  kind: 'gratitude' | 'achievement';
  text: string;
}

/**
 * QUY TẮC BẮT BUỘC: Chỉ lấy ngẫu nhiên 1 mục từ collection `gratitude_achievements`
 * (biết ơn / điều đã làm được), TUYỆT ĐỐI không đọc từ nhật ký cảm xúc (`checkins`)
 * hay Thought Record (`cbt_records`).
 */
export function selectRandomGratitudeItem(
  entries: GratitudeAchievementEntry[],
  randomFn: () => number = Math.random
): SelfKindnessReminderSample | null {
  const pool: SelfKindnessReminderSample[] = [];
  for (const entry of entries) {
    if (entry.skippedToday) continue;
    for (const item of entry.items) {
      const clean = item.text.trim();
      if (clean) {
        pool.push({
          dateKey: entry.dateKey,
          kind: item.kind,
          text: clean,
        });
      }
    }
  }
  if (pool.length === 0) return null;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * pool.length);
  return pool[idx];
}

export async function pickRandomSelfKindnessReminder(): Promise<SelfKindnessReminderSample | null> {
  const settings = await getSelfCompassionSettings();
  if (!settings.selfKindnessReminderEnabled) return null;
  const entries = await listGratitudeAchievements();
  return selectRandomGratitudeItem(entries);
}

// --- Typed helpers for Hộp đồ cứu hộ cá nhân (Safety Plan) ---

const SAFETY_PLAN_RECORD_ID = 'safety-plan-main';
const SAFETY_PLAN_REMINDED_KEY = 'an_tam_safety_plan_reminded_once_v1';

export const DEFAULT_SAFETY_PLAN: SafetyPlanData = {
  updatedAt: 0,
  warningSigns: [],
  selfSoothingActions: [],
  linkedStabilizeIds: ['long_exhale_breathing', 'grounding_54321'],
  distractions: [],
  contacts: [],
  customHotlines: [],
  environmentSafetyNote: '',
  reasonsToStay: [],
  personalKit: {
    songs: [],
    quotes: [],
    images: [],
    activities: [],
  },
};

function cleanStringArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return Array.from(
    new Set(
      arr
        .filter((item): item is string => typeof item === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

export function isSafetyPlanNonEmpty(plan: SafetyPlanData): boolean {
  return (
    plan.warningSigns.length > 0 ||
    plan.selfSoothingActions.length > 0 ||
    plan.distractions.length > 0 ||
    plan.contacts.length > 0 ||
    plan.customHotlines.length > 0 ||
    plan.environmentSafetyNote.trim().length > 0 ||
    plan.reasonsToStay.length > 0 ||
    plan.personalKit.songs.length > 0 ||
    plan.personalKit.quotes.length > 0 ||
    plan.personalKit.images.length > 0 ||
    plan.personalKit.activities.length > 0
  );
}

export async function getSafetyPlan(): Promise<SafetyPlanData> {
  const record = await readRecordById<SafetyPlanData>(SAFETY_PLAN_RECORD_ID);
  if (!record?.data) {
    return {
      ...DEFAULT_SAFETY_PLAN,
      personalKit: { ...DEFAULT_SAFETY_PLAN.personalKit },
    };
  }
  const d = record.data;
  return {
    updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : record.updatedAt,
    warningSigns: cleanStringArray(d.warningSigns),
    selfSoothingActions: cleanStringArray(d.selfSoothingActions),
    linkedStabilizeIds: Array.isArray(d.linkedStabilizeIds)
      ? (d.linkedStabilizeIds as StabilizeExerciseId[])
      : [...DEFAULT_SAFETY_PLAN.linkedStabilizeIds],
    distractions: cleanStringArray(d.distractions),
    contacts: Array.isArray(d.contacts)
      ? d.contacts
          .filter((c) => c && typeof c.name === 'string' && typeof c.phone === 'string')
          .map((c) => ({
            id: c.id || createTherapyId(),
            name: c.name.trim(),
            phone: c.phone.trim(),
            note: c.note?.trim() || undefined,
          }))
          .filter((c) => c.name && c.phone)
      : [],
    customHotlines: Array.isArray(d.customHotlines)
      ? d.customHotlines
          .filter((h) => h && typeof h.name === 'string' && typeof h.phone === 'string')
          .map((h) => ({
            id: h.id || createTherapyId(),
            name: h.name.trim(),
            phone: h.phone.trim(),
            description: h.description?.trim() || undefined,
          }))
          .filter((h) => h.name && h.phone)
      : [],
    environmentSafetyNote: typeof d.environmentSafetyNote === 'string' ? d.environmentSafetyNote.trim() : '',
    reasonsToStay: cleanStringArray(d.reasonsToStay),
    personalKit: {
      songs: Array.isArray(d.personalKit?.songs)
        ? d.personalKit.songs
            .filter((s) => s && typeof s.title === 'string')
            .map((s) => ({
              id: s.id || createTherapyId(),
              title: s.title.trim(),
              link: s.link?.trim() || undefined,
            }))
            .filter((s) => s.title)
        : [],
      quotes: cleanStringArray(d.personalKit?.quotes),
      images: Array.isArray(d.personalKit?.images)
        ? d.personalKit.images.filter((img) => img && typeof img.dataUrl === 'string' && img.dataUrl.startsWith('data:image/'))
        : [],
      activities: cleanStringArray(d.personalKit?.activities),
    },
  };
}

export async function saveSafetyPlan(
  payload: Omit<SafetyPlanData, 'updatedAt'>
): Promise<SafetyPlanData> {
  const now = Date.now();
  const normalized: SafetyPlanData = {
    updatedAt: now,
    warningSigns: cleanStringArray(payload.warningSigns),
    selfSoothingActions: cleanStringArray(payload.selfSoothingActions),
    linkedStabilizeIds: Array.from(new Set(payload.linkedStabilizeIds)),
    distractions: cleanStringArray(payload.distractions),
    contacts: payload.contacts
      .map((c) => ({
        id: c.id || createTherapyId(),
        name: c.name.trim(),
        phone: c.phone.trim(),
        note: c.note?.trim() || undefined,
      }))
      .filter((c) => c.name && c.phone),
    customHotlines: payload.customHotlines
      .map((h) => ({
        id: h.id || createTherapyId(),
        name: h.name.trim(),
        phone: h.phone.trim(),
        description: h.description?.trim() || undefined,
      }))
      .filter((h) => h.name && h.phone),
    environmentSafetyNote: payload.environmentSafetyNote.trim(),
    reasonsToStay: cleanStringArray(payload.reasonsToStay),
    personalKit: {
      songs: payload.personalKit.songs
        .map((s) => ({
          id: s.id || createTherapyId(),
          title: s.title.trim(),
          link: s.link?.trim() || undefined,
        }))
        .filter((s) => s.title),
      quotes: cleanStringArray(payload.personalKit.quotes),
      images: payload.personalKit.images.filter(
        (img) => img && typeof img.dataUrl === 'string' && img.dataUrl.startsWith('data:image/')
      ),
      activities: cleanStringArray(payload.personalKit.activities),
    },
  };
  await writeModuleRecord('safety_plan', SAFETY_PLAN_RECORD_ID, normalized, now);
  return normalized;
}

export function hasSafetyPlanReminderBeenShown(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  return window.localStorage.getItem(SAFETY_PLAN_REMINDED_KEY) === '1';
}

export function markSafetyPlanReminderShown(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAFETY_PLAN_REMINDED_KEY, '1');
  } catch {
    // Ignore storage error
  }
}

// --- Typed helpers for Giấc ngủ (Sleep Diary & Routine) ---

function clampSleepQuality(q: number): number {
  return Math.max(1, Math.min(5, Math.round(q)));
}

function clampSleepHours(hours: number): number {
  return Math.max(0, Math.min(24, Math.round(hours * 4) / 4));
}

export async function listSleepLogs(): Promise<SleepLogEntry[]> {
  const rows = await readModuleData<SleepLogEntry>('sleep_logs');
  return rows.sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.timestamp - a.timestamp);
}

export async function saveSleepLog(
  payload: Omit<SleepLogEntry, 'id' | 'timestamp' | 'updatedAt'> & {
    id?: string;
    timestamp?: number;
  }
): Promise<SleepLogEntry> {
  const now = Date.now();
  const id = payload.id || createTherapyId();
  const existing = payload.id ? await readRecordById<SleepLogEntry>(id) : undefined;
  const timestamp = payload.timestamp ?? existing?.timestamp ?? now;
  const entry: SleepLogEntry = {
    id,
    dateKey: payload.dateKey,
    timestamp,
    updatedAt: now,
    bedtime: payload.bedtime,
    wakeTime: payload.wakeTime,
    durationHours: clampSleepHours(payload.durationHours),
    quality: clampSleepQuality(payload.quality),
    factors: cleanStringArray(payload.factors),
    note: payload.note?.trim() ? payload.note.trim() : undefined,
  };
  await writeModuleRecord('sleep_logs', id, entry, timestamp);
  return entry;
}

export async function deleteSleepLog(id: string): Promise<void> {
  await deleteModuleRecord(id);
}

const SLEEP_ROUTINE_RECORD_ID = 'sleep-routine-config';

export const DEFAULT_SLEEP_ROUTINE: SleepRoutineConfig = {
  selectedStepIds: ['dim_lights', 'screen_off', 'gentle_breathing'],
  stepDurationsSeconds: {
    dim_lights: 60,
    screen_off: 60,
    gentle_stretch: 180,
    gentle_breathing: 180,
    worry_dump: 120,
    sleep_meditation_prep: 180,
  },
  updatedAt: 0,
};

export async function getSleepRoutineConfig(): Promise<SleepRoutineConfig> {
  const rec = await readRecordById<SleepRoutineConfig>(SLEEP_ROUTINE_RECORD_ID);
  if (!rec?.data) {
    return {
      ...DEFAULT_SLEEP_ROUTINE,
      stepDurationsSeconds: { ...DEFAULT_SLEEP_ROUTINE.stepDurationsSeconds },
    };
  }
  return {
    selectedStepIds: Array.isArray(rec.data.selectedStepIds)
      ? rec.data.selectedStepIds.slice(0, 5)
      : [...DEFAULT_SLEEP_ROUTINE.selectedStepIds],
    stepDurationsSeconds: {
      ...DEFAULT_SLEEP_ROUTINE.stepDurationsSeconds,
      ...(rec.data.stepDurationsSeconds ?? {}),
    },
    updatedAt: typeof rec.data.updatedAt === 'number' ? rec.data.updatedAt : rec.updatedAt,
  };
}

export async function saveSleepRoutineConfig(
  payload: Omit<SleepRoutineConfig, 'updatedAt'>
): Promise<SleepRoutineConfig> {
  const next: SleepRoutineConfig = {
    selectedStepIds: payload.selectedStepIds.slice(0, 5),
    stepDurationsSeconds: payload.stepDurationsSeconds,
    updatedAt: Date.now(),
  };
  await writeModuleRecord('sleep_routines', SLEEP_ROUTINE_RECORD_ID, next);
  return next;
}



