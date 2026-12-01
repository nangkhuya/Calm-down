export type JournalEmotionId =
  | 'binh_yen'
  | 'nhe_nhom'
  | 'lang_diu'
  | 'vui_nhe'
  | 'biet_on'
  | 'met_moi'
  | 'bon_chon'
  | 'chua_goi_ten';

export type JournalEmotionTone = 'positive' | 'challenging' | 'neutral';

export type JournalTimeFilter = 'day' | 'week' | 'month';

export interface JournalEmotionOption {
  id: JournalEmotionId;
  label: string;
  tone: JournalEmotionTone;
}

export interface JournalLink {
  url: string;
  label?: string;
}

export interface MindfulnessJournalEntry {
  id: string;
  createdAt: string; // ISO timestamp
  updatedAt?: string; // ISO timestamp
  emotionId: JournalEmotionId;
  emotionLabel: string;
  emotionTone: JournalEmotionTone;
  note: string;
  links?: JournalLink[];
  exerciseId?: string;
  exerciseTitle?: string;
  durationLabel?: string;
}

export interface CreateJournalEntryInput {
  emotionId: JournalEmotionId;
  note?: string;
  links?: JournalLink[];
  exerciseId?: string;
  exerciseTitle?: string;
  durationLabel?: string;
  createdAt?: string;
}

export interface UpdateJournalEntryInput {
  emotionId?: JournalEmotionId;
  note?: string;
  links?: JournalLink[];
}

export const MINDFULNESS_JOURNAL_STORAGE_KEY = 'an_tam_mindfulness_journal_v1';
export const MINDFULNESS_JOURNAL_UPDATED_EVENT = 'antam:mindfulness-journal-updated';

const MAX_JOURNAL_ENTRIES = 500;
const MAX_LINKS_PER_ENTRY = 8;

export const JOURNAL_EMOTION_OPTIONS: readonly JournalEmotionOption[] = [
  { id: 'binh_yen', label: 'Bình yên', tone: 'positive' },
  { id: 'nhe_nhom', label: 'Nhẹ nhõm', tone: 'positive' },
  { id: 'lang_diu', label: 'Lắng dịu', tone: 'positive' },
  { id: 'vui_nhe', label: 'Vui nhẹ', tone: 'positive' },
  { id: 'biet_on', label: 'Biết ơn', tone: 'positive' },
  { id: 'met_moi', label: 'Mệt mỏi', tone: 'challenging' },
  { id: 'bon_chon', label: 'Bồn chồn', tone: 'challenging' },
  { id: 'chua_goi_ten', label: 'Chưa gọi tên', tone: 'neutral' },
] as const;

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getJournalEmotionOption(id: JournalEmotionId): JournalEmotionOption {
  return (
    JOURNAL_EMOTION_OPTIONS.find((item) => item.id === id) ??
    JOURNAL_EMOTION_OPTIONS[JOURNAL_EMOTION_OPTIONS.length - 1]
  );
}

const BARE_DOMAIN_REGEX = /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#:]|$)/i;

export function sanitizeSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  const candidate = !hasScheme && BARE_DOMAIN_REGEX.test(trimmed) ? `https://${trimmed}` : trimmed;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizeJournalLinks(links?: readonly JournalLink[]): JournalLink[] {
  if (!links || links.length === 0) return [];
  const seen = new Set<string>();
  const normalized: JournalLink[] = [];

  for (const item of links) {
    if (!item || typeof item.url !== 'string') continue;
    const safeUrl = sanitizeSafeHttpUrl(item.url);
    if (!safeUrl || seen.has(safeUrl)) continue;
    seen.add(safeUrl);
    const cleanLabel = typeof item.label === 'string' ? item.label.trim().slice(0, 80) : '';
    normalized.push(cleanLabel ? { url: safeUrl, label: cleanLabel } : { url: safeUrl });
    if (normalized.length >= MAX_LINKS_PER_ENTRY) break;
  }

  return normalized;
}

export function formatJournalLinkDisplay(link: JournalLink): string {
  const cleanLabel = link.label?.trim();
  if (cleanLabel) return cleanLabel;
  try {
    const parsed = new URL(link.url);
    const host = parsed.hostname.replace(/^www\./i, '');
    const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
    const combined = `${host}${path}`;
    return combined.length > 44 ? `${combined.slice(0, 41)}…` : combined;
  } catch {
    return link.url.length > 44 ? `${link.url.slice(0, 41)}…` : link.url;
  }
}

function isValidLinkItem(raw: unknown): raw is JournalLink {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.url === 'string' &&
    sanitizeSafeHttpUrl(obj.url) !== null &&
    (obj.label === undefined || typeof obj.label === 'string')
  );
}

function isValidEntry(raw: unknown): raw is MindfulnessJournalEntry {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.createdAt === 'string' &&
    !Number.isNaN(Date.parse(obj.createdAt)) &&
    typeof obj.emotionId === 'string' &&
    typeof obj.emotionLabel === 'string' &&
    (obj.emotionTone === 'positive' ||
      obj.emotionTone === 'challenging' ||
      obj.emotionTone === 'neutral') &&
    typeof obj.note === 'string' &&
    (obj.links === undefined ||
      (Array.isArray(obj.links) && obj.links.every(isValidLinkItem)))
  );
}

export function listJournalEntries(storage?: Storage): MindfulnessJournalEntry[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(MINDFULNESS_JOURNAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidEntry)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

function writeJournalEntries(entries: MindfulnessJournalEntry[], storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(
      MINDFULNESS_JOURNAL_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_JOURNAL_ENTRIES))
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(MINDFULNESS_JOURNAL_UPDATED_EVENT));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function addJournalEntry(
  input: CreateJournalEntryInput,
  storage?: Storage
): MindfulnessJournalEntry {
  const option = getJournalEmotionOption(input.emotionId);
  const normalizedLinks = normalizeJournalLinks(input.links);
  const entry: MindfulnessJournalEntry = {
    id: generateId(),
    createdAt: input.createdAt ?? new Date().toISOString(),
    emotionId: option.id,
    emotionLabel: option.label,
    emotionTone: option.tone,
    note: (input.note ?? '').trim().slice(0, 800),
    ...(normalizedLinks.length > 0 ? { links: normalizedLinks } : {}),
    exerciseId: input.exerciseId,
    exerciseTitle: input.exerciseTitle,
    durationLabel: input.durationLabel,
  };

  const current = listJournalEntries(storage);
  const next = [entry, ...current].slice(0, MAX_JOURNAL_ENTRIES);
  writeJournalEntries(next, storage);
  return entry;
}

export function updateJournalEntry(
  id: string,
  updates: UpdateJournalEntryInput,
  storage?: Storage
): MindfulnessJournalEntry | null {
  const current = listJournalEntries(storage);
  const index = current.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const existing = current[index];
  const option = updates.emotionId
    ? getJournalEmotionOption(updates.emotionId)
    : {
        id: existing.emotionId,
        label: existing.emotionLabel,
        tone: existing.emotionTone,
      };

  const nextLinks =
    updates.links !== undefined
      ? normalizeJournalLinks(updates.links)
      : normalizeJournalLinks(existing.links);

  const updated: MindfulnessJournalEntry = {
    ...existing,
    emotionId: option.id,
    emotionLabel: option.label,
    emotionTone: option.tone,
    note:
      updates.note !== undefined
        ? updates.note.trim().slice(0, 800)
        : existing.note,
    updatedAt: new Date().toISOString(),
  };

  if (nextLinks.length > 0) {
    updated.links = nextLinks;
  } else {
    delete updated.links;
  }

  const next = [...current];
  next[index] = updated;
  writeJournalEntries(next, storage);
  return updated;
}

export function deleteJournalEntry(
  id: string,
  storage?: Storage
): MindfulnessJournalEntry[] {
  const current = listJournalEntries(storage);
  const next = current.filter((item) => item.id !== id);
  writeJournalEntries(next, storage);
  return next;
}

function getLocalDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function filterJournalEntriesByTime(
  entries: readonly MindfulnessJournalEntry[],
  filter: JournalTimeFilter,
  now: Date = new Date()
): MindfulnessJournalEntry[] {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const cutoffMs =
    filter === 'day'
      ? todayStart
      : filter === 'week'
      ? todayStart - 6 * 24 * 60 * 60 * 1000
      : todayStart - 29 * 24 * 60 * 60 * 1000;

  return entries.filter((entry) => {
    const ts = Date.parse(entry.createdAt);
    return !Number.isNaN(ts) && ts >= cutoffMs;
  });
}

export interface JournalDayGroup {
  dayKey: string;
  label: string;
  entries: MindfulnessJournalEntry[];
}

export function groupJournalEntriesByDay(
  entries: readonly MindfulnessJournalEntry[],
  now: Date = new Date()
): JournalDayGroup[] {
  const todayKey = getLocalDayKey(now);
  const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = getLocalDayKey(yesterdayDate);

  const groups = new Map<string, JournalDayGroup>();

  for (const entry of entries) {
    const dt = new Date(entry.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = getLocalDayKey(dt);

    let label: string;
    if (key === todayKey) {
      label = 'Hôm nay';
    } else if (key === yesterdayKey) {
      label = 'Hôm qua';
    } else {
      label = `${dt.getDate()} thg ${dt.getMonth() + 1}, ${dt.getFullYear()}`;
    }

    const existing = groups.get(key);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.set(key, {
        dayKey: key,
        label,
        entries: [entry],
      });
    }
  }

  return Array.from(groups.values());
}

export function formatJournalTime(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  const hours = String(dt.getHours()).padStart(2, '0');
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
