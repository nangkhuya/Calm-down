import Dexie, { type Table } from 'dexie';
import type {
  AppPreferences,
  MoodEntry,
  MoodShade,
  MoodState,
  PracticeSession,
  WorryNote,
} from '../../types/index.ts';
import {
  clampIntensity,
  clearMoodLocalMirror,
  readMoodLocalMirror,
  writeMoodLocalMirror,
} from '../../modules/mood-checkin/moodGauge.ts';

export const DEFAULT_PREFERENCES: AppPreferences = {
  id: 'user-prefs',
  theme: 'light',
  reducedMotion: false,
  masterVolume: 0.75,
  aiNoticeAccepted: false,
  updatedAt: Date.now(),
};

class AnTamDatabase extends Dexie {
  worryNotes!: Table<WorryNote, string>;
  moodEntries!: Table<MoodEntry, string>;
  practiceHistory!: Table<PracticeSession, string>;
  preferences!: Table<AppPreferences, string>;

  constructor() {
    super('anTamLocalDB');
    this.version(1).stores({
      worryNotes: 'id, createdAt, updatedAt, storageMode',
      moodEntries: 'id, mood, createdAt',
      practiceHistory: 'id, exerciseId, completedAt',
      preferences: 'id',
    });
  }
}

export const db = new AnTamDatabase();

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Worry Box CRUD (only called when storageMode === 'saved')
export async function listWorryNotes(): Promise<WorryNote[]> {
  return db.worryNotes.orderBy('updatedAt').reverse().toArray();
}

export async function saveWorryNote(content: string): Promise<WorryNote> {
  const now = Date.now();
  const note: WorryNote = {
    id: createId(),
    content: content.trim(),
    createdAt: now,
    updatedAt: now,
    storageMode: 'saved',
  };
  await db.worryNotes.put(note);
  return note;
}

export async function updateWorryNote(id: string, content: string): Promise<WorryNote | undefined> {
  const existing = await db.worryNotes.get(id);
  if (!existing) return undefined;
  const updated: WorryNote = {
    ...existing,
    content: content.trim(),
    updatedAt: Date.now(),
  };
  await db.worryNotes.put(updated);
  return updated;
}

export async function deleteWorryNote(id: string): Promise<void> {
  await db.worryNotes.delete(id);
}

// Mood Check-in CRUD (IndexedDB + localStorage mirror)
export async function listMoodEntries(): Promise<MoodEntry[]> {
  const dbRows = await db.moodEntries.orderBy('createdAt').reverse().toArray();
  if (dbRows.length > 0) {
    writeMoodLocalMirror(dbRows);
    return dbRows;
  }
  const mirror = readMoodLocalMirror();
  if (mirror.length > 0) {
    await db.moodEntries.bulkPut(mirror);
    return [...mirror].sort((a, b) => b.createdAt - a.createdAt);
  }
  return [];
}

export async function saveMoodEntry(
  mood: MoodState,
  note?: string,
  intensity?: number,
  shades?: MoodShade[]
): Promise<MoodEntry> {
  const cleanNote = note?.trim();
  const normalizedShades =
    shades && shades.length > 0
      ? shades.map((item) => ({ mood: item.mood, intensity: clampIntensity(item.intensity) }))
      : undefined;
  const normalizedIntensity =
    typeof intensity === 'number'
      ? clampIntensity(intensity)
      : normalizedShades?.[0]?.intensity;

  const entry: MoodEntry = {
    id: createId(),
    mood,
    intensity: normalizedIntensity,
    shades: normalizedShades,
    note: cleanNote ? cleanNote : undefined,
    createdAt: Date.now(),
  };
  await db.moodEntries.put(entry);
  const all = await db.moodEntries.orderBy('createdAt').reverse().toArray();
  writeMoodLocalMirror(all);
  return entry;
}

export async function updateMoodEntry(
  id: string,
  mood: MoodState,
  note?: string,
  intensity?: number,
  shades?: MoodShade[]
): Promise<MoodEntry | undefined> {
  const existing = await db.moodEntries.get(id);
  if (!existing) return undefined;
  const cleanNote = note?.trim();
  const updated: MoodEntry = {
    ...existing,
    mood,
    intensity: typeof intensity === 'number' ? clampIntensity(intensity) : existing.intensity,
    shades: shades !== undefined ? shades : existing.shades,
    note: cleanNote ? cleanNote : undefined,
  };
  await db.moodEntries.put(updated);
  const all = await db.moodEntries.orderBy('createdAt').reverse().toArray();
  writeMoodLocalMirror(all);
  return updated;
}

export async function deleteMoodEntry(id: string): Promise<void> {
  await db.moodEntries.delete(id);
  const all = await db.moodEntries.orderBy('createdAt').reverse().toArray();
  writeMoodLocalMirror(all);
}

// Practice History (lightweight local log, never scored)
export async function recordPracticeSession(
  exerciseId: string,
  durationSeconds: number
): Promise<PracticeSession> {
  const session: PracticeSession = {
    id: createId(),
    exerciseId,
    completedAt: Date.now(),
    durationSeconds,
  };
  await db.practiceHistory.put(session);
  return session;
}

export async function listPracticeHistory(): Promise<PracticeSession[]> {
  return db.practiceHistory.orderBy('completedAt').reverse().toArray();
}

// Preferences
export async function getPreferences(): Promise<AppPreferences> {
  const stored = await db.preferences.get('user-prefs');
  if (stored) return stored;
  const initial = { ...DEFAULT_PREFERENCES, updatedAt: Date.now() };
  await db.preferences.put(initial);
  return initial;
}

export async function savePreferences(
  patch: Partial<Omit<AppPreferences, 'id'>>
): Promise<AppPreferences> {
  const current = await getPreferences();
  const next: AppPreferences = {
    ...current,
    ...patch,
    id: 'user-prefs',
    updatedAt: Date.now(),
  };
  await db.preferences.put(next);
  return next;
}

export async function resetPreferences(): Promise<AppPreferences> {
  const reset: AppPreferences = {
    ...DEFAULT_PREFERENCES,
    updatedAt: Date.now(),
  };
  await db.preferences.put(reset);
  return reset;
}

export async function clearAllPersonalData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.worryNotes, db.moodEntries, db.practiceHistory, db.preferences],
    async () => {
      await db.worryNotes.clear();
      await db.moodEntries.clear();
      await db.practiceHistory.clear();
      await db.preferences.put({
        ...DEFAULT_PREFERENCES,
        updatedAt: Date.now(),
      });
    }
  );
  clearMoodLocalMirror();
}
