import Dexie, { type Table } from 'dexie';
import type {
  EmotionCheckInEntry,
  StabilizeSessionEntry,
  StoredTherapyRecord,
  TherapyExportPayload,
  TherapyModuleKey,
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

