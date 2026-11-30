import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllTherapyRecords,
  deleteEmotionCheckIn,
  deleteStabilizeSession,
  exportTherapyJsonString,
  importTherapyJsonString,
  listEmotionCheckIns,
  listStabilizeSessions,
  saveEmotionCheckIn,
  saveStabilizeSession,
  THERAPY_STORAGE_SCHEMA_VERSION,
  updateEmotionCheckIn,
} from './therapyStorage.ts';

function setupMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as unknown as { window: { localStorage: typeof mockStorage } }).window = {
    localStorage: mockStorage,
  };
}

test('therapyStorage supports CRUD, versioned JSON export, and JSON import', async () => {
  setupMockLocalStorage();
  await clearAllTherapyRecords();

  const saved = await saveEmotionCheckIn({
    emotions: ['lo_lang', 'met_moi'],
    intensity: 7,
    contexts: ['Công việc / Học tập'],
    sleepHours: 6,
    sleepQuality: 2,
    note: 'Hơi căng thẳng trước hạn nộp bài.',
  });

  let rows = await listEmotionCheckIns();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].intensity, 7);

  const updated = await updateEmotionCheckIn(saved.id, {
    emotions: ['binh_yen'],
    intensity: 4,
    contexts: ['Một mình'],
    sleepHours: 7.5,
    sleepQuality: 4,
    note: 'Đã dịu lại sau khi nghỉ ngơi.',
  });
  assert.equal(updated?.intensity, 4);

  const exportedJson = await exportTherapyJsonString();
  const parsed = JSON.parse(exportedJson);
  assert.equal(parsed.schemaVersion, THERAPY_STORAGE_SCHEMA_VERSION);
  assert.equal(parsed.collections.checkins.length, 1);

  await deleteEmotionCheckIn(saved.id);
  rows = await listEmotionCheckIns();
  assert.equal(rows.length, 0);

  const imported = await importTherapyJsonString(exportedJson, 'replace');
  assert.equal(imported.importedCount, 1);

  rows = await listEmotionCheckIns();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sleepHours, 7.5);
});

test('therapyStorage supports stabilize session save, list, and delete', async () => {
  setupMockLocalStorage();
  await clearAllTherapyRecords();

  const saved = await saveStabilizeSession({
    exerciseId: 'grounding_54321',
    exerciseTitle: 'Grounding 5-4-3-2-1',
    durationSeconds: 95,
    distressBefore: 8,
    distressAfter: 4,
  });

  let sessions = await listStabilizeSessions();
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].distressBefore, 8);
  assert.equal(sessions[0].distressAfter, 4);

  await deleteStabilizeSession(saved.id);
  sessions = await listStabilizeSessions();
  assert.equal(sessions.length, 0);
});
