import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkSafetyKeywords,
  HOTLINES,
  THERAPY_DISCLAIMER,
} from './safetyConfig.ts';

test('checkSafetyKeywords detects accented and unaccented Vietnamese phrases', () => {
  assert.equal(checkSafetyKeywords('Hôm nay mình có ý nghĩ tự tử'), true);
  assert.equal(checkSafetyKeywords('Doi luc toi chi muon chet di cho xong'), true);
  assert.equal(checkSafetyKeywords('Hôm nay công việc hơi áp lực và mệt mỏi'), false);
  assert.equal(checkSafetyKeywords(''), false);
});

test('HOTLINES config includes explicit TODO placeholders until verified', () => {
  assert.ok(HOTLINES.length >= 2);
  assert.ok(HOTLINES.some((h) => h.phone.includes('TODO')));
  assert.equal(
    THERAPY_DISCLAIMER,
    'AN TÂM là công cụ tự chăm sóc, không thay thế chuyên gia và không dùng để chẩn đoán.'
  );
});
