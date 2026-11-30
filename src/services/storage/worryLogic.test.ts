import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterWorryNotes,
  shouldPersistWorryMode,
  validateWorryInput,
} from './worryLogic.ts';

test('shouldPersistWorryMode only persists saved mode', () => {
  assert.equal(shouldPersistWorryMode('saved'), true);
  assert.equal(shouldPersistWorryMode('ephemeral'), false);
  assert.equal(shouldPersistWorryMode('delete_after_fold'), false);
});

test('validateWorryInput trims and rejects empty text', () => {
  assert.equal(validateWorryInput('   ').valid, false);
  const ok = validateWorryInput('  Lo lắng về tuần tới  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.trimmedContent, 'Lo lắng về tuần tới');
});

test('filterWorryNotes sorts descending and filters case-insensitively', () => {
  const notes = [
    { id: '1', content: 'Áp lực công việc', createdAt: 100, updatedAt: 100, storageMode: 'saved' as const },
    { id: '2', content: 'Khó ngủ buổi tối', createdAt: 200, updatedAt: 300, storageMode: 'saved' as const },
  ];
  const all = filterWorryNotes(notes, '');
  assert.equal(all[0].id, '2');
  const filtered = filterWorryNotes(notes, 'công việc');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, '1');
});
