import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addJournalEntry,
  deleteJournalEntry,
  filterJournalEntriesByTime,
  formatJournalLinkDisplay,
  groupJournalEntriesByDay,
  listJournalEntries,
  MINDFULNESS_JOURNAL_STORAGE_KEY,
  sanitizeSafeHttpUrl,
  updateJournalEntry,
} from './mindfulnessJournalStorage.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('addJournalEntry persists to localStorage and listJournalEntries sorts newest first', () => {
  const storage = createMemoryStorage();

  addJournalEntry(
    {
      emotionId: 'binh_yen',
      note: 'Hơi thở nhẹ hơn',
      exerciseId: 'khoang-tho',
      exerciseTitle: 'Khoảng thở',
      durationLabel: '1 phút',
      createdAt: '2026-11-29T09:00:00.000Z',
    },
    storage
  );
  addJournalEntry(
    {
      emotionId: 'nhe_nhom',
      note: 'Vai thả lỏng hơn',
      createdAt: '2026-11-30T10:30:00.000Z',
    },
    storage
  );

  const items = listJournalEntries(storage);
  assert.equal(items.length, 2);
  assert.equal(items[0].emotionId, 'nhe_nhom');
  assert.equal(items[1].exerciseTitle, 'Khoảng thở');
});

test('sanitizeSafeHttpUrl allows http/https and bare domains while blocking unsafe schemes', () => {
  assert.equal(sanitizeSafeHttpUrl('https://suttacentral.net/mn10'), 'https://suttacentral.net/mn10');
  assert.equal(sanitizeSafeHttpUrl('suttacentral.net/mn10'), 'https://suttacentral.net/mn10');
  assert.equal(sanitizeSafeHttpUrl('http://localhost:3000/test'), 'http://localhost:3000/test');
  assert.equal(sanitizeSafeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeHttpUrl('data:text/html,<script>'), null);
  assert.equal(sanitizeSafeHttpUrl('   '), null);
});

test('addJournalEntry and updateJournalEntry persist and edit notes and links', () => {
  const storage = createMemoryStorage();
  const created = addJournalEntry(
    {
      emotionId: 'binh_yen',
      note: 'Đọc lại bài kinh',
      links: [
        { url: 'suttacentral.net/mn10', label: 'Kinh Tứ Niệm Xứ' },
        { url: 'javascript:alert(1)' },
      ],
      createdAt: '2026-11-30T08:00:00.000Z',
    },
    storage
  );

  assert.equal(created.links?.length, 1);
  assert.equal(created.links?.[0].url, 'https://suttacentral.net/mn10');
  assert.equal(formatJournalLinkDisplay(created.links![0]), 'Kinh Tứ Niệm Xứ');

  const updated = updateJournalEntry(
    created.id,
    {
      emotionId: 'biet_on',
      note: 'Đọc lại bài kinh và thấy lòng lắng dịu',
      links: [{ url: 'https://an-tam.example.org/notes' }],
    },
    storage
  );

  assert.ok(updated);
  assert.equal(updated.emotionId, 'biet_on');
  assert.equal(updated.emotionLabel, 'Biết ơn');
  assert.equal(updated.createdAt, '2026-11-30T08:00:00.000Z');
  assert.ok(updated.updatedAt);
  assert.equal(updated.links?.length, 1);
  assert.equal(updated.links?.[0].url, 'https://an-tam.example.org/notes');

  const items = listJournalEntries(storage);
  assert.equal(items[0].note, 'Đọc lại bài kinh và thấy lòng lắng dịu');
  assert.equal(updateJournalEntry('missing-id', { note: 'x' }, storage), null);
});

test('deleteJournalEntry removes the specified entry', () => {
  const storage = createMemoryStorage();
  const first = addJournalEntry({ emotionId: 'binh_yen', note: 'One' }, storage);
  const second = addJournalEntry({ emotionId: 'met_moi', note: 'Two' }, storage);

  const remaining = deleteJournalEntry(first.id, storage);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, second.id);
});

test('filterJournalEntriesByTime and groupJournalEntriesByDay handle day/week/month ranges', () => {
  const storage = createMemoryStorage();
  const now = new Date(2026, 10, 30, 14, 0, 0);
  const todayIso = new Date(2026, 10, 30, 10, 15, 0).toISOString();
  const yesterdayIso = new Date(2026, 10, 29, 18, 0, 0).toISOString();
  const twentyDaysAgoIso = new Date(2026, 10, 10, 8, 0, 0).toISOString();

  addJournalEntry({ emotionId: 'binh_yen', note: 'Today', createdAt: todayIso }, storage);
  addJournalEntry({ emotionId: 'lang_diu', note: 'Yesterday', createdAt: yesterdayIso }, storage);
  addJournalEntry({ emotionId: 'bon_chon', note: 'Older', createdAt: twentyDaysAgoIso }, storage);

  const all = listJournalEntries(storage);
  assert.equal(filterJournalEntriesByTime(all, 'day', now).length, 1);
  assert.equal(filterJournalEntriesByTime(all, 'week', now).length, 2);
  assert.equal(filterJournalEntriesByTime(all, 'month', now).length, 3);

  const groups = groupJournalEntriesByDay(all, now);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].label, 'Hôm nay');
  assert.equal(groups[1].label, 'Hôm qua');
});

test('listJournalEntries recovers safely from malformed JSON', () => {
  const storage = createMemoryStorage();
  storage.setItem(MINDFULNESS_JOURNAL_STORAGE_KEY, '{broken-json');
  assert.deepEqual(listJournalEntries(storage), []);
});
