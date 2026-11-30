import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addWorryTimeItem,
  clearAllTherapyRecords,
  deleteEmotionCheckIn,
  deleteStabilizeSession,
  deleteThoughtRecord,
  deleteWorryTimeItem,
  exportTherapyJsonString,
  getWorryTimeSettings,
  importTherapyJsonString,
  listEmotionCheckIns,
  listStabilizeSessions,
  listThoughtRecords,
  listWorryTimeItems,
  listWorryTimeSessions,
  saveEmotionCheckIn,
  saveStabilizeSession,
  saveThoughtRecord,
  saveWorryTimeSession,
  saveWorryTimeSettings,
  THERAPY_STORAGE_SCHEMA_VERSION,
  updateEmotionCheckIn,
  updateWorryTimeItem,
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

test('therapyStorage supports Thought Record draft-to-completed lifecycle and Worry Time CRUD', async () => {
  setupMockLocalStorage();
  await clearAllTherapyRecords();

  const draft = await saveThoughtRecord({
    status: 'draft',
    currentStep: 3,
    situation: 'Chưa nhận được phản hồi tin nhắn.',
    emotions: ['lo_lang'],
    emotionIntensityBefore: 7,
    automaticThoughts: [
      { id: 't1', text: 'Chắc người ta giận mình rồi.', isHot: true },
    ],
    beliefBefore: 80,
    evidenceFor: '',
    evidenceAgainst: '',
    cognitiveTrapIds: ['mind_reading'],
    balancedThought: '',
    emotionIntensityAfter: 7,
    beliefAfter: 80,
  });

  let thoughtRows = await listThoughtRecords();
  assert.equal(thoughtRows.length, 1);
  assert.equal(thoughtRows[0].status, 'draft');

  const completed = await saveThoughtRecord({
    ...draft,
    status: 'completed',
    currentStep: 7,
    evidenceAgainst: 'Họ từng báo hôm nay họp cả chiều.',
    balancedThought: 'Có thể họ đang bận họp chứ chưa hẳn là giận mình.',
    emotionIntensityAfter: 3,
    beliefAfter: 30,
  });
  assert.equal(completed.status, 'completed');
  assert.equal(completed.emotionIntensityAfter, 3);

  await deleteThoughtRecord(completed.id);
  thoughtRows = await listThoughtRecords();
  assert.equal(thoughtRows.length, 0);

  // Worry Time
  const cfg = await saveWorryTimeSettings({ enabled: true, startTime: '18:30', durationMinutes: 15 });
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.startTime, '18:30');
  const readCfg = await getWorryTimeSettings();
  assert.equal(readCfg.durationMinutes, 15);

  const worry = await addWorryTimeItem('Lo kịp hạn báo cáo ngày mai');
  await updateWorryTimeItem(worry.id, {
    disposition: 'actionable',
    actionStep: 'Làm trước phần tóm tắt 15 phút sáng mai',
  });
  const items = await listWorryTimeItems();
  assert.equal(items.length, 1);
  assert.equal(items[0].disposition, 'actionable');

  await saveWorryTimeSession({
    durationSeconds: 300,
    reviewedCount: 1,
    actionableCount: 1,
    outOfControlCount: 0,
    itemsSnapshot: [
      {
        id: worry.id,
        text: worry.text,
        disposition: 'actionable',
        actionStep: 'Làm trước phần tóm tắt 15 phút sáng mai',
      },
    ],
  });
  const wtSessions = await listWorryTimeSessions();
  assert.equal(wtSessions.length, 1);

  await deleteWorryTimeItem(worry.id);
  assert.equal((await listWorryTimeItems()).length, 0);
});
