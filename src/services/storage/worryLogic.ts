import type { WorryNote, WorryStorageMode } from '../../types/index.ts';

export interface WorryValidationResult {
  valid: boolean;
  trimmedContent: string;
  error?: string;
}

export function validateWorryInput(rawContent: string): WorryValidationResult {
  const trimmed = rawContent.trim();
  if (!trimmed) {
    return {
      valid: false,
      trimmedContent: '',
      error: 'Hãy viết ra ít nhất một dòng ngắn trước khi gấp tờ giấy nhé.',
    };
  }
  if (trimmed.length > 5000) {
    return {
      valid: false,
      trimmedContent: trimmed,
      error: 'Nội dung mỗi tờ giấy tối đa 5.000 ký tự.',
    };
  }
  return {
    valid: true,
    trimmedContent: trimmed,
  };
}

export function shouldPersistWorryMode(mode: WorryStorageMode): boolean {
  return mode === 'saved';
}

export function sortWorryNotesDescending(notes: WorryNote[]): WorryNote[] {
  return [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function filterWorryNotes(notes: WorryNote[], query: string): WorryNote[] {
  const q = query.trim().toLowerCase();
  if (!q) return sortWorryNotesDescending(notes);
  return sortWorryNotesDescending(
    notes.filter((n) => n.content.toLowerCase().includes(q))
  );
}
