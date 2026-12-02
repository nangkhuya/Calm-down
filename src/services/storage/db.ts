import Dexie, { type Table } from 'dexie';
import type {
  AppPreferences,
  MoodEntry,
  MoodShade,
  MoodState,
  PracticeSession,
  WorryNote,
} from '../../types/index.ts';
import type {
  BookshelfDraftRecord,
  BookshelfLayoutRecord,
  BookshelfNote,
} from '../../modules/sanctuary/bookshelf/bookshelfTypes.ts';
import { DEFAULT_THEME, normalizeThemePreference } from '../../config/themeConfig.ts';
import {
  clampIntensity,
  clearMoodLocalMirror,
  readMoodLocalMirror,
  writeMoodLocalMirror,
} from '../../modules/mood-checkin/moodGauge.ts';

export const DEFAULT_PREFERENCES: AppPreferences = {
  id: 'user-prefs',
  theme: DEFAULT_THEME,
  reducedMotion: true,
  reducedOtherMotion: false,
  largeText: false,
  masterVolume: 0.75,
  aiNoticeAccepted: false,
  updatedAt: Date.now(),
};

class AnTamDatabase extends Dexie {
  worryNotes!: Table<WorryNote, string>;
  moodEntries!: Table<MoodEntry, string>;
  practiceHistory!: Table<PracticeSession, string>;
  preferences!: Table<AppPreferences, string>;
  bookshelfNotes!: Table<BookshelfNote, string>;
  bookshelfMeta!: Table<BookshelfLayoutRecord | BookshelfDraftRecord, string>;

  constructor() {
    super('anTamLocalDB');
    this.version(1).stores({
      worryNotes: 'id, createdAt, updatedAt, storageMode',
      moodEntries: 'id, mood, createdAt',
      practiceHistory: 'id, exerciseId, completedAt',
      preferences: 'id',
    });
    this.version(2).stores({
      worryNotes: 'id, createdAt, updatedAt, storageMode',
      moodEntries: 'id, mood, createdAt',
      practiceHistory: 'id, exerciseId, completedAt',
      preferences: 'id',
      bookshelfNotes: 'id, createdAt, updatedAt',
      bookshelfMeta: 'id',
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
  if (stored) {
    return {
      ...DEFAULT_PREFERENCES,
      ...stored,
      theme: normalizeThemePreference(stored.theme),
      reducedMotion: stored.reducedMotion ?? DEFAULT_PREFERENCES.reducedMotion,
      reducedOtherMotion: Boolean(stored.reducedOtherMotion),
      largeText: Boolean(stored.largeText),
    };
  }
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
    theme: normalizeThemePreference(patch.theme ?? current.theme),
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
    [
      db.worryNotes,
      db.moodEntries,
      db.practiceHistory,
      db.preferences,
      db.bookshelfNotes,
      db.bookshelfMeta,
    ],
    async () => {
      await db.worryNotes.clear();
      await db.moodEntries.clear();
      await db.practiceHistory.clear();
      await db.bookshelfNotes.clear();
      await db.bookshelfMeta.clear();
      await db.preferences.put({
        ...DEFAULT_PREFERENCES,
        updatedAt: Date.now(),
      });
    }
  );
  clearMoodLocalMirror();
}

export async function restoreLegacyPersonalData(input: {
  worryNotes?: WorryNote[];
  moodEntries?: MoodEntry[];
  practiceHistory?: PracticeSession[];
  preferences?: Partial<Omit<AppPreferences, 'id'>>;
}): Promise<{ count: number }> {
  let count = 0;
  const notes = Array.isArray(input.worryNotes)
    ? input.worryNotes.filter((n) => n && typeof n.id === 'string' && typeof n.content === 'string')
    : [];
  const moods = Array.isArray(input.moodEntries)
    ? input.moodEntries.filter((m) => m && typeof m.id === 'string' && typeof m.mood === 'string')
    : [];
  const practices = Array.isArray(input.practiceHistory)
    ? input.practiceHistory.filter((p) => p && typeof p.id === 'string')
    : [];

  await db.transaction(
    'rw',
    [db.worryNotes, db.moodEntries, db.practiceHistory, db.preferences],
    async () => {
      if (notes.length > 0) {
        await db.worryNotes.bulkPut(notes);
        count += notes.length;
      }
      if (moods.length > 0) {
        await db.moodEntries.bulkPut(moods);
        count += moods.length;
      }
      if (practices.length > 0) {
        await db.practiceHistory.bulkPut(practices);
        count += practices.length;
      }
      if (input.preferences && typeof input.preferences === 'object') {
        const current = await db.preferences.get('user-prefs');
        await db.preferences.put({
          ...DEFAULT_PREFERENCES,
          ...current,
          ...input.preferences,
          id: 'user-prefs',
          updatedAt: Date.now(),
        });
      }
    }
  );
  if (moods.length > 0) {
    const allMoods = await db.moodEntries.orderBy('createdAt').reverse().toArray();
    writeMoodLocalMirror(allMoods);
  }
  return { count };
}
