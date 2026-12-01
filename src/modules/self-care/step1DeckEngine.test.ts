import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_EMOTION_IDS,
  ALL_PRACTICE_IDS,
  buildInitialQueue,
  buildLegacyArraysFromStep1,
  buildStep1ResultPayload,
  createSelectionItemFromDeck,
  formatStep1ChipText,
  getHiddenSelectionsForMode,
  loopPassedBackToDeck,
  removeSelectionFromTray,
  swipeLeftInDeck,
  toggleBodySensationExclusive,
  upsertSelectionItem,
} from './step1DeckEngine.ts';
import { EXCLUSIVE_BODY_SENSATION_ID } from './emotionCatalog.ts';

test('deck enforces shared limit A of 3 across emotions and practice states', () => {
  let eQueue = buildInitialQueue(ALL_EMOTION_IDS);
  let pQueue = buildInitialQueue(ALL_PRACTICE_IDS);
  let danhSach = [] as ReturnType<typeof upsertSelectionItem>['nextDanhSach'];

  const item1 = createSelectionItemFromDeck('camxuc', 'hy_vong', 'nuanced', 'tin_tuong', 4)!;
  const item2 = createSelectionItemFromDeck('camxuc', 'binh_yen', 'nuanced', null, 3)!;
  const item3 = createSelectionItemFromDeck('trangthai', 'tinh-lang', 'practitioner', null, 2)!;
  const item4 = createSelectionItemFromDeck('camxuc', 'vui', 'nuanced', null, 3)!;

  for (const item of [item1, item2, item3]) {
    const res = upsertSelectionItem(danhSach, eQueue, pQueue, item);
    assert.equal(res.ok, true);
    danhSach = res.nextDanhSach;
    eQueue = res.nextEmotionQueue;
    pQueue = res.nextPracticeQueue;
  }

  assert.equal(danhSach.length, 3);
  assert.equal(eQueue.remainingIds.length, 15);
  assert.equal(pQueue.remainingIds.length, 10);

  // 4th selection is blocked
  const blocked = upsertSelectionItem(danhSach, eQueue, pQueue, item4);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'limit');
  assert.equal(blocked.nextDanhSach.length, 3);

  // Updating nuance on an already-selected emotion replaces in-place without consuming a slot
  const updatedItem1 = createSelectionItemFromDeck('camxuc', 'hy_vong', 'nuanced', 'mong_doi', 5)!;
  const replaced = upsertSelectionItem(danhSach, eQueue, pQueue, updatedItem1);
  assert.equal(replaced.ok, true);
  assert.equal(replaced.nextDanhSach.length, 3);
  assert.equal(replaced.nextDanhSach[0].sacThai, 'Mong đợi');
  assert.equal(replaced.nextDanhSach[0].capDo, 5);
});

test('mode switching preserves selections and detects hidden practitioner items', () => {
  const item1 = createSelectionItemFromDeck('camxuc', 'hy_vong', 'nuanced', 'tin_tuong', 4)!;
  const item2 = createSelectionItemFromDeck('trangthai', 'xa', 'practitioner', null, 3)!;
  const list = [item1, item2];

  assert.equal(getHiddenSelectionsForMode(list, 'practitioner').length, 0);
  assert.equal(getHiddenSelectionsForMode(list, 'nuanced').length, 1);
  assert.equal(getHiddenSelectionsForMode(list, 'simple').length, 1);
  assert.equal(formatStep1ChipText(item1), 'Hy vọng · Tin tưởng · Rõ');
});

test('swipe left, empty deck loop, and tray removal return cards properly', () => {
  let queue = buildInitialQueue(['a', 'b']);
  queue = swipeLeftInDeck(queue, 'a');
  assert.deepEqual(queue.remainingIds, ['b']);
  assert.deepEqual(queue.passedIds, ['a']);

  queue = swipeLeftInDeck(queue, 'b');
  assert.deepEqual(queue.remainingIds, []);
  assert.deepEqual(queue.passedIds, ['a', 'b']);

  const looped = loopPassedBackToDeck(queue, ['a', 'b'], []);
  assert.deepEqual(looped.remainingIds, ['a', 'b']);
  assert.deepEqual(looped.passedIds, []);

  // Remove selected item from tray returns it to deck
  const item = createSelectionItemFromDeck('camxuc', 'vui', 'simple')!;
  const added = upsertSelectionItem([], buildInitialQueue(ALL_EMOTION_IDS), buildInitialQueue(ALL_PRACTICE_IDS), item);
  assert.equal(added.nextEmotionQueue.remainingIds.includes('vui'), false);

  const removed = removeSelectionFromTray(
    added.nextDanhSach,
    added.nextEmotionQueue,
    added.nextPracticeQueue,
    { loai: 'camxuc', id: 'vui' }
  );
  assert.equal(removed.nextDanhSach.length, 0);
  assert.equal(removed.nextEmotionQueue.remainingIds.includes('vui'), true);
});

test('body sensations enforce limit B of 3 and exclusive "Không cảm nhận được gì"', () => {
  let ids: string[] = [];
  for (const s of ['nang-nguc', 'bung-that', 'vai-gay-cung']) {
    const res = toggleBodySensationExclusive(ids, s);
    assert.equal(res.ok, true);
    ids = res.nextIds;
  }
  assert.equal(ids.length, 3);

  const over = toggleBodySensationExclusive(ids, 'dau-nang');
  assert.equal(over.ok, false);
  assert.equal(over.reason, 'limit');

  // Selecting exclusive clears all others
  const exclusive = toggleBodySensationExclusive(ids, EXCLUSIVE_BODY_SENSATION_ID);
  assert.equal(exclusive.ok, true);
  assert.deepEqual(exclusive.nextIds, [EXCLUSIVE_BODY_SENSATION_ID]);

  // Selecting normal sensation clears exclusive
  const normalAfter = toggleBodySensationExclusive(exclusive.nextIds, 'nhe-nhang');
  assert.equal(normalAfter.ok, true);
  assert.deepEqual(normalAfter.nextIds, ['nhe-nhang']);
});

test('builds exact Step 1 payload and backward-compatible legacy arrays', () => {
  const bodyPayload = buildStep1ResultPayload(true, [], ['nang-nguc', 'lanh']);
  assert.deepEqual(bodyPayload, {
    chuaGoiTen: true,
    danhSach: [],
    camGiacCoThe: ['Nặng ngực', 'Lạnh'],
  });

  const legacyBody = buildLegacyArraysFromStep1(true, [], ['nang-nguc', 'lanh']);
  assert.deepEqual(legacyBody.emotions, ['unnamed']);
  assert.deepEqual(legacyBody.bodySensations, ['nang-nguc', 'lanh']);

  const item1 = createSelectionItemFromDeck('camxuc', 'hy_vong', 'nuanced', 'tin_tuong', 4)!;
  const item2 = createSelectionItemFromDeck('trangthai', 'tinh-lang', 'practitioner', null, 2)!;
  const cardPayload = buildStep1ResultPayload(false, [item1, item2], ['nang-nguc']);
  assert.equal(cardPayload.chuaGoiTen, false);
  assert.equal(cardPayload.danhSach.length, 2);
  assert.deepEqual(cardPayload.camGiacCoThe, []);

  const legacyCards = buildLegacyArraysFromStep1(false, [item1, item2], ['nang-nguc']);
  assert.deepEqual(legacyCards.emotions, ['tin_tuong']);
  assert.deepEqual(legacyCards.practice, [{ id: 'tinh-lang', group: 'practice', capDo: 2 }]);
  assert.deepEqual(legacyCards.bodySensations, []);
});
