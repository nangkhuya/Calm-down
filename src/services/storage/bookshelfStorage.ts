import { db } from './db.ts';
import {
  DEFAULT_BOOK_COLOR,
  DEFAULT_BOOK_ICON,
  PLANT_ITEM_ID,
  type BookOrientation,
  type BookshelfBlock,
  type BookshelfDraft,
  type BookshelfDraftRecord,
  type BookshelfLayoutRecord,
  type BookshelfNote,
} from '../../modules/sanctuary/bookshelf/bookshelfTypes.ts';
import {
  createEmptyBlock,
  normalizeBlocksLetterBudget,
  normalizeUnicodeNfc,
} from '../../modules/sanctuary/bookshelf/bookshelfUtils.ts';

const DEFAULT_LAYOUT_ORDER: readonly string[] = [PLANT_ITEM_ID];
const LOCAL_DRAFT_FALLBACK_KEY = 'an_tam_bookshelf_composer_draft_v1';

function createNoteId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `note-${crypto.randomUUID()}`;
  }
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function reconcileShelfOrder(
  rawOrder: readonly string[] | undefined,
  notes: readonly BookshelfNote[]
): string[] {
  const validNoteIds = new Set(notes.map((n) => n.id));
  const seen = new Set<string>();
  const clean: string[] = [];

  for (const id of rawOrder ?? []) {
    if (seen.has(id)) continue;
    if (id === PLANT_ITEM_ID || validNoteIds.has(id)) {
      seen.add(id);
      clean.push(id);
    }
  }

  // Ensure fixed decorative plant always exists and cannot be deleted
  if (!seen.has(PLANT_ITEM_ID)) {
    clean.unshift(PLANT_ITEM_ID);
    seen.add(PLANT_ITEM_ID);
  }

  // Append any notes not yet tracked in layout (chronological by createdAt)
  const sortedNotes = [...notes].sort((a, b) => a.createdAt - b.createdAt);
  for (const note of sortedNotes) {
    if (!seen.has(note.id)) {
      clean.push(note.id);
      seen.add(note.id);
    }
  }

  return clean;
}

export async function loadBookshelfState(): Promise<{
  notes: BookshelfNote[];
  order: string[];
}> {
  const [notes, layoutRec] = await Promise.all([
    db.bookshelfNotes.toArray(),
    db.bookshelfMeta.get('layout'),
  ]);

  const rawOrder =
    layoutRec && layoutRec.id === 'layout' ? (layoutRec as BookshelfLayoutRecord).order : undefined;
  const order = reconcileShelfOrder(rawOrder, notes);

  if (
    !layoutRec ||
    layoutRec.id !== 'layout' ||
    order.length !== (rawOrder?.length ?? 0) ||
    order.some((id, idx) => id !== rawOrder?.[idx])
  ) {
    await db.bookshelfMeta.put({
      id: 'layout',
      order,
      updatedAt: Date.now(),
    });
  }

  return { notes, order };
}

export async function saveBookshelfLayoutOrder(order: readonly string[]): Promise<string[]> {
  const notes = await db.bookshelfNotes.toArray();
  const cleanOrder = reconcileShelfOrder(order, notes);
  await db.bookshelfMeta.put({
    id: 'layout',
    order: cleanOrder,
    updatedAt: Date.now(),
  });
  return cleanOrder;
}

export async function createBookshelfNote(input: {
  title: string;
  content: BookshelfBlock[];
  color: string;
  icon: string;
  orientation?: BookOrientation;
}): Promise<{ note: BookshelfNote; order: string[] }> {
  const now = Date.now();
  const normalizedTitle = normalizeUnicodeNfc(input.title).trim();
  const { blocks } = normalizeBlocksLetterBudget(
    input.content.length > 0 ? input.content : [createEmptyBlock()]
  );

  const note: BookshelfNote = {
    id: createNoteId(),
    title: normalizedTitle || 'Ghi chú nhỏ',
    content: blocks,
    color: input.color || DEFAULT_BOOK_COLOR,
    icon: input.icon || DEFAULT_BOOK_ICON,
    orientation: input.orientation === 'lying' ? 'lying' : 'standing',
    createdAt: now,
    updatedAt: now,
  };

  let finalOrder: string[] = [...DEFAULT_LAYOUT_ORDER, note.id];

  await db.transaction('rw', [db.bookshelfNotes, db.bookshelfMeta], async () => {
    await db.bookshelfNotes.put(note);
    const [allNotes, layoutRec] = await Promise.all([
      db.bookshelfNotes.toArray(),
      db.bookshelfMeta.get('layout'),
    ]);
    const prevOrder =
      layoutRec && layoutRec.id === 'layout' ? (layoutRec as BookshelfLayoutRecord).order : [];
    finalOrder = reconcileShelfOrder([...prevOrder, note.id], allNotes);
    await db.bookshelfMeta.put({
      id: 'layout',
      order: finalOrder,
      updatedAt: now,
    });
  });

  await clearBookshelfDraft();
  return { note, order: finalOrder };
}

export async function updateBookshelfNote(
  noteId: string,
  patch: Partial<Pick<BookshelfNote, 'title' | 'content' | 'color' | 'icon' | 'orientation'>>
): Promise<BookshelfNote | undefined> {
  const existing = await db.bookshelfNotes.get(noteId);
  if (!existing) return undefined;

  const nextTitle =
    patch.title !== undefined
      ? normalizeUnicodeNfc(patch.title).trim() || 'Ghi chú nhỏ'
      : existing.title;

  const nextContent =
    patch.content !== undefined
      ? normalizeBlocksLetterBudget(
          patch.content.length > 0 ? patch.content : [createEmptyBlock()]
        ).blocks
      : existing.content;

  const updated: BookshelfNote = {
    ...existing,
    title: nextTitle,
    content: nextContent,
    color: patch.color ?? existing.color,
    icon: patch.icon ?? existing.icon,
    orientation: patch.orientation ?? existing.orientation ?? 'standing',
    updatedAt: Date.now(),
  };

  await db.bookshelfNotes.put(updated);
  return updated;
}

export async function deleteBookshelfNote(noteId: string): Promise<string[]> {
  let finalOrder: string[] = [...DEFAULT_LAYOUT_ORDER];

  await db.transaction('rw', [db.bookshelfNotes, db.bookshelfMeta], async () => {
    await db.bookshelfNotes.delete(noteId);
    const [allNotes, layoutRec] = await Promise.all([
      db.bookshelfNotes.toArray(),
      db.bookshelfMeta.get('layout'),
    ]);
    const prevOrder =
      layoutRec && layoutRec.id === 'layout' ? (layoutRec as BookshelfLayoutRecord).order : [];
    finalOrder = reconcileShelfOrder(
      prevOrder.filter((id) => id !== noteId),
      allNotes
    );
    await db.bookshelfMeta.put({
      id: 'layout',
      order: finalOrder,
      updatedAt: Date.now(),
    });
  });

  return finalOrder;
}

export async function loadBookshelfDraft(): Promise<BookshelfDraft | null> {
  try {
    const rec = await db.bookshelfMeta.get('composer-draft');
    if (rec && rec.id === 'composer-draft') {
      const draft = rec as BookshelfDraftRecord;
      return {
        title: draft.title,
        content: draft.content,
        color: draft.color,
        icon: draft.icon,
        updatedAt: draft.updatedAt,
      };
    }
  } catch {
    // Fallback to localStorage
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(LOCAL_DRAFT_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BookshelfDraft;
        if (parsed && Array.isArray(parsed.content)) {
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt draft
    }
  }
  return null;
}

export async function saveBookshelfDraft(draft: BookshelfDraft): Promise<void> {
  const record: BookshelfDraftRecord = {
    id: 'composer-draft',
    ...draft,
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LOCAL_DRAFT_FALLBACK_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }
  try {
    await db.bookshelfMeta.put(record);
  } catch {
    // LocalStorage mirror keeps draft safe
  }
}

export async function clearBookshelfDraft(): Promise<void> {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(LOCAL_DRAFT_FALLBACK_KEY);
    } catch {
      // Ignore
    }
  }
  try {
    await db.bookshelfMeta.delete('composer-draft');
  } catch {
    // Ignore
  }
}
