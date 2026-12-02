import {
  ADD_SLOT_ITEM_ID,
  BOOKSHELF_ICONS,
  BUDDHA_ITEM_ID,
  MAX_BOOKSHELF_NOTE_LETTERS,
  PLANT_ITEM_ID,
  type BookshelfBlock,
  type BookshelfBlockType,
  type BookshelfPeriodMode,
  type InlineRun,
} from './bookshelfTypes.ts';

const LETTER_REGEX = /\p{L}/gu;
const SINGLE_LETTER_REGEX = /\p{L}/u;

export function createBlockId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyBlock(type: BookshelfBlockType = 'paragraph'): BookshelfBlock {
  return {
    id: createBlockId(),
    type,
    text: '',
    runs: [],
    ...(type === 'checklist' ? { checked: false } : {}),
  };
}

export function normalizeUnicodeNfc(text: string): string {
  return text.normalize('NFC');
}

export function countUnicodeLetters(text: string): number {
  if (!text) return 0;
  const normalized = normalizeUnicodeNfc(text);
  const matches = normalized.match(LETTER_REGEX);
  return matches ? matches.length : 0;
}

export function getBlockPlainText(block: Pick<BookshelfBlock, 'type' | 'text' | 'runs'>): string {
  if (block.type === 'divider') return '';
  if (block.runs && block.runs.length > 0) {
    return block.runs.map((run) => run.text).join('');
  }
  return block.text ?? '';
}

export function countBlocksLetters(blocks: readonly Pick<BookshelfBlock, 'type' | 'text' | 'runs'>[]): number {
  let total = 0;
  for (const block of blocks) {
    total += countUnicodeLetters(getBlockPlainText(block));
  }
  return total;
}

export function runsToPlainText(runs: readonly InlineRun[]): string {
  return runs.map((r) => r.text).join('');
}

export function mergeAdjacentRuns(runs: readonly InlineRun[]): InlineRun[] {
  const result: InlineRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const prev = result[result.length - 1];
    if (
      prev &&
      Boolean(prev.bold) === Boolean(run.bold) &&
      Boolean(prev.italic) === Boolean(run.italic) &&
      Boolean(prev.strike) === Boolean(run.strike)
    ) {
      prev.text += run.text;
    } else {
      result.push({
        text: run.text,
        ...(run.bold ? { bold: true } : {}),
        ...(run.italic ? { italic: true } : {}),
        ...(run.strike ? { strike: true } : {}),
      });
    }
  }
  return result;
}

/**
 * Parse lightweight inline markdown (**bold**, *italic*, ~~strike~~) into InlineRuns.
 * Intended when converting plain text / markdown input or displaying legacy text blocks.
 */
export function parseInlineMarkdown(input: string): InlineRun[] {
  if (!input) return [];
  const runs: InlineRun[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|~~[^~]+~~|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      runs.push({ text: token.slice(2, -2), bold: true });
    } else if (token.startsWith('~~') && token.endsWith('~~') && token.length > 4) {
      runs.push({ text: token.slice(2, -2), strike: true });
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      runs.push({ text: token.slice(1, -1), italic: true });
    } else {
      runs.push({ text: token });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    runs.push({ text: input.slice(lastIndex) });
  }

  return mergeAdjacentRuns(runs);
}

/**
 * Trims rawText (normalized to NFC) so it contains at most `maxLetters` Unicode letters,
 * snapping cleanly to the nearest prior word boundary when truncated.
 */
export function trimTextToLetterBudget(
  rawText: string,
  maxLetters: number
): { text: string; truncated: boolean; lettersUsed: number } {
  const normalized = normalizeUnicodeNfc(rawText);
  if (maxLetters <= 0) {
    // Allow non-letter characters only if there were no letters; on paste when full, return empty.
    const hasLetter = SINGLE_LETTER_REGEX.test(normalized);
    return {
      text: hasLetter ? '' : normalized,
      truncated: hasLetter,
      lettersUsed: 0,
    };
  }

  const codepoints = Array.from(normalized);
  let letterCount = 0;
  let cutIndex = codepoints.length;

  for (let i = 0; i < codepoints.length; i += 1) {
    const ch = codepoints[i];
    if (SINGLE_LETTER_REGEX.test(ch)) {
      if (letterCount + 1 > maxLetters) {
        cutIndex = i;
        break;
      }
      letterCount += 1;
    }
  }

  if (cutIndex === codepoints.length) {
    return { text: normalized, truncated: false, lettersUsed: letterCount };
  }

  // Snap backwards to the nearest whitespace / separator boundary if we cut inside a word
  const candidateSlice = codepoints.slice(0, cutIndex).join('');
  const nextChar = codepoints[cutIndex] ?? '';
  let finalText = candidateSlice;

  if (SINGLE_LETTER_REGEX.test(nextChar)) {
    const lastSpaceMatch = candidateSlice.match(/[\s.,;:!?—–\-/]+(?=[^\s.,;:!?—–\-/]*$)/);
    if (lastSpaceMatch && typeof lastSpaceMatch.index === 'number') {
      const candidateWordBoundary = candidateSlice.slice(0, lastSpaceMatch.index).trimEnd();
      if (candidateWordBoundary.length > 0) {
        finalText = candidateWordBoundary;
      }
    }
  }

  finalText = finalText.trimEnd();
  return {
    text: finalText,
    truncated: true,
    lettersUsed: countUnicodeLetters(finalText),
  };
}

export function normalizeBlocksLetterBudget(
  blocks: readonly BookshelfBlock[],
  maxTotalLetters = MAX_BOOKSHELF_NOTE_LETTERS
): { blocks: BookshelfBlock[]; truncated: boolean } {
  let remaining = maxTotalLetters;
  let truncated = false;
  const result: BookshelfBlock[] = [];

  for (const block of blocks) {
    if (block.type === 'divider') {
      result.push({ ...block, text: '', runs: [] });
      continue;
    }
    const plain = normalizeUnicodeNfc(getBlockPlainText(block));
    const letters = countUnicodeLetters(plain);
    if (letters <= remaining) {
      remaining -= letters;
      result.push({
        ...block,
        text: plain,
        runs:
          block.runs && block.runs.length > 0
            ? block.runs.map((r) => ({ ...r, text: normalizeUnicodeNfc(r.text) }))
            : plain
              ? [{ text: plain }]
              : [],
      });
    } else {
      truncated = true;
      const trimmed = trimTextToLetterBudget(plain, remaining);
      remaining = Math.max(0, remaining - trimmed.lettersUsed);
      result.push({
        ...block,
        text: trimmed.text,
        runs: trimmed.text ? [{ text: trimmed.text }] : [],
      });
    }
  }

  return { blocks: result, truncated };
}

export interface BookSpineMetrics {
  heightFactor: number; // 0..1 deterministic variation
  widthStep: number; // 0..2 deterministic variation
  patternIndex: number; // 0..4 deterministic ink spine ornament
}

function hashString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getBookSpineMetrics(id: string): BookSpineMetrics {
  const h = hashString(id || 'book');
  return {
    heightFactor: (h % 100) / 100,
    widthStep: (h >> 8) % 3,
    patternIndex: (h >> 12) % 5,
  };
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return [r, g, b];
  }
  if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

export function getReadableInkForColor(hex: string): {
  ink: string;
  subtleInk: string;
  borderInk: string;
} {
  const rgb = parseHexRgb(hex);
  if (!rgb) {
    return {
      ink: '#24221E',
      subtleInk: 'rgba(36, 34, 30, 0.56)',
      borderInk: 'rgba(36, 34, 30, 0.34)',
    };
  }
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (luminance < 0.34) {
    return {
      ink: '#FBF7EE',
      subtleInk: 'rgba(251, 247, 238, 0.72)',
      borderInk: 'rgba(251, 247, 238, 0.42)',
    };
  }
  return {
    ink: '#24221E',
    subtleInk: 'rgba(36, 34, 30, 0.58)',
    borderInk: 'rgba(36, 34, 30, 0.36)',
  };
}

export function computeShelfCapacity(containerWidthPx: number): number {
  if (!Number.isFinite(containerWidthPx) || containerWidthPx <= 0) {
    return 5;
  }
  if (containerWidthPx < 340) return 4;
  if (containerWidthPx < 440) return 5;
  if (containerWidthPx < 580) return 6;
  if (containerWidthPx < 740) return 7;
  if (containerWidthPx < 900) return 9;
  return 10;
}

export function buildDisplayShelfTiers(
  orderedItemIds: readonly string[],
  itemsPerTier: number,
  includeAddSlot = true
): string[][] {
  const safeCapacity = Math.max(3, Math.floor(itemsPerTier));
  const combined = includeAddSlot
    ? [...orderedItemIds, ADD_SLOT_ITEM_ID]
    : [...orderedItemIds];

  if (combined.length === 0) {
    return [[ADD_SLOT_ITEM_ID]];
  }

  const tiers: string[][] = [];
  for (let i = 0; i < combined.length; i += safeCapacity) {
    tiers.push(combined.slice(i, i + safeCapacity));
  }
  return tiers;
}

export function isDecorativeShelfItem(id: string): boolean {
  return id === PLANT_ITEM_ID;
}

export type ShelfRenderSlot =
  | { kind: 'plant'; id: string; widthPx: number }
  | { kind: 'standing'; id: string; widthPx: number }
  | { kind: 'lying-stack'; ids: string[]; widthPx: number }
  | { kind: 'add'; id: string; widthPx: number };

export const MAX_LYING_STACK_SIZE = 4;

export function getBookWidthPx(id: string, orientation: 'standing' | 'lying', compact: boolean): number {
  const metrics = getBookSpineMetrics(id);
  if (orientation === 'lying') {
    return compact ? 108 + metrics.widthStep * 5 : 120 + metrics.widthStep * 6;
  }
  return compact ? 33 + metrics.widthStep * 3 : 36 + metrics.widthStep * 4;
}

export function buildShelfDisplayTiers(
  orderedItemIds: readonly string[],
  notesMap: Readonly<Record<string, { orientation?: 'standing' | 'lying' }>>,
  containerWidthPx: number,
  includeAddSlot = true
): ShelfRenderSlot[][] {
  const compact = containerWidthPx < 520;
  const horizontalPad = compact ? 24 : 40;
  const itemGap = compact ? 4 : 6;
  const usableWidth = Math.max(220, containerWidthPx - horizontalPad);

  const slots: ShelfRenderSlot[] = [];
  let i = 0;

  while (i < orderedItemIds.length) {
    const id = orderedItemIds[i];
    if (id === PLANT_ITEM_ID) {
      slots.push({
        kind: 'plant',
        id,
        widthPx: compact ? 88 : 102,
      });
      i += 1;
      continue;
    }

    const note = notesMap[id];
    if (!note) {
      i += 1;
      continue;
    }

    const orientation = note.orientation === 'lying' ? 'lying' : 'standing';
    if (orientation === 'standing') {
      slots.push({
        kind: 'standing',
        id,
        widthPx: getBookWidthPx(id, 'standing', compact),
      });
      i += 1;
      continue;
    }

    // Group up to MAX_LYING_STACK_SIZE consecutive lying books into one stack
    const stackIds: string[] = [id];
    let maxW = getBookWidthPx(id, 'lying', compact);
    let j = i + 1;
    while (j < orderedItemIds.length && stackIds.length < MAX_LYING_STACK_SIZE) {
      const nextId = orderedItemIds[j];
      const nextNote = notesMap[nextId];
      if (!nextNote || nextNote.orientation !== 'lying') break;
      stackIds.push(nextId);
      maxW = Math.max(maxW, getBookWidthPx(nextId, 'lying', compact));
      j += 1;
    }
    slots.push({
      kind: 'lying-stack',
      ids: stackIds,
      widthPx: maxW,
    });
    i = j;
  }

  if (includeAddSlot) {
    slots.push({
      kind: 'add',
      id: ADD_SLOT_ITEM_ID,
      widthPx: compact ? 74 : 84,
    });
  }

  if (slots.length === 0) {
    return [[{ kind: 'add', id: ADD_SLOT_ITEM_ID, widthPx: compact ? 74 : 84 }]];
  }

  const tiers: ShelfRenderSlot[][] = [];
  let currentTier: ShelfRenderSlot[] = [];
  let currentUsedWidth = 0;

  for (const slot of slots) {
    const gapNeeded = currentTier.length > 0 ? itemGap : 0;
    if (currentTier.length > 0 && currentUsedWidth + gapNeeded + slot.widthPx > usableWidth) {
      tiers.push(currentTier);
      currentTier = [slot];
      currentUsedWidth = slot.widthPx;
    } else {
      currentTier.push(slot);
      currentUsedWidth += gapNeeded + slot.widthPx;
    }
  }

  if (currentTier.length > 0) {
    tiers.push(currentTier);
  }

  return tiers;
}

export function resolveIconOption(iconId: string) {
  return (
    BOOKSHELF_ICONS.find((item) => item.id === iconId) ?? {
      id: iconId,
      label: iconId,
      keywords: iconId,
      fallbackSymbol: iconId.startsWith('svg:') ? '✿' : iconId || '📖',
      kind: 'emoji' as const,
    }
  );
}

export function sanitizeExportFilename(title: string, fallback = 'ghi-chu-an-tam'): string {
  const normalized = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (ch) => (ch === 'đ' ? 'd' : 'D'))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  return normalized || fallback;
}

export function formatBookshelfDate(timestamp: number): string {
  const date = new Date(timestamp);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} · ${hh}:${min}`;
}

export function getBookshelfPeriodBounds(
  mode: BookshelfPeriodMode,
  anchorDate: Date
): { startMs: number; endMs: number } {
  const y = anchorDate.getFullYear();
  const m = anchorDate.getMonth();
  const d = anchorDate.getDate();

  if (mode === 'day') {
    const start = new Date(y, m, d, 0, 0, 0, 0);
    const end = new Date(y, m, d, 23, 59, 59, 999);
    return { startMs: start.getTime(), endMs: end.getTime() };
  }

  if (mode === 'week') {
    const mondayOffset = (anchorDate.getDay() + 6) % 7;
    const start = new Date(y, m, d - mondayOffset, 0, 0, 0, 0);
    const end = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + 6,
      23,
      59,
      59,
      999
    );
    return { startMs: start.getTime(), endMs: end.getTime() };
  }

  const start = new Date(y, m, 1, 0, 0, 0, 0);
  const end = new Date(y, m + 1, 0, 23, 59, 59, 999);
  return { startMs: start.getTime(), endMs: end.getTime() };
}

export function stepBookshelfPeriod(
  mode: BookshelfPeriodMode,
  anchorDate: Date,
  delta: -1 | 1
): Date {
  const y = anchorDate.getFullYear();
  const m = anchorDate.getMonth();
  const d = anchorDate.getDate();

  if (mode === 'day') {
    return new Date(y, m, d + delta);
  }
  if (mode === 'week') {
    return new Date(y, m, d + delta * 7);
  }
  const targetLastDay = new Date(y, m + delta + 1, 0).getDate();
  return new Date(y, m + delta, Math.min(d, targetLastDay));
}

export function formatBookshelfPeriodLabel(
  mode: BookshelfPeriodMode,
  anchorDate: Date
): string {
  const pad = (n: number) => String(n).padStart(2, '0');

  if (mode === 'day') {
    return `${pad(anchorDate.getDate())}.${pad(anchorDate.getMonth() + 1)}.${anchorDate.getFullYear()}`;
  }

  if (mode === 'week') {
    const mondayOffset = (anchorDate.getDay() + 6) % 7;
    const start = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      anchorDate.getDate() - mondayOffset
    );
    const end = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + 6
    );
    if (start.getFullYear() === end.getFullYear()) {
      return `${pad(start.getDate())}.${pad(start.getMonth() + 1)} – ${pad(end.getDate())}.${pad(end.getMonth() + 1)}.${end.getFullYear()}`;
    }
    return `${pad(start.getDate())}.${pad(start.getMonth() + 1)}.${start.getFullYear()} – ${pad(end.getDate())}.${pad(end.getMonth() + 1)}.${end.getFullYear()}`;
  }

  return `Tháng ${anchorDate.getMonth() + 1}, ${anchorDate.getFullYear()}`;
}

export function isAnchorInCurrentPeriod(
  mode: BookshelfPeriodMode,
  anchorDate: Date,
  now = new Date()
): boolean {
  const { startMs, endMs } = getBookshelfPeriodBounds(mode, anchorDate);
  const nowMs = now.getTime();
  return nowMs >= startMs && nowMs <= endMs;
}

export function filterBookshelfOrderByPeriod(
  orderedItemIds: readonly string[],
  notesMap: Readonly<Record<string, { createdAt: number } | undefined>>,
  mode: BookshelfPeriodMode,
  anchorDate: Date
): string[] {
  const { startMs, endMs } = getBookshelfPeriodBounds(mode, anchorDate);
  return orderedItemIds.filter((id) => {
    if (isDecorativeShelfItem(id)) return true;
    const note = notesMap[id];
    if (!note) return false;
    return note.createdAt >= startMs && note.createdAt <= endMs;
  });
}

