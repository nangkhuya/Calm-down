import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDisplayShelfTiers,
  buildShelfDisplayTiers,
  computeShelfCapacity,
  countBlocksLetters,
  countUnicodeLetters,
  filterBookshelfOrderByPeriod,
  formatBookshelfPeriodLabel,
  getBookSpineMetrics,
  getReadableInkForColor,
  isAnchorInCurrentPeriod,
  parseInlineMarkdown,
  sanitizeExportFilename,
  stepBookshelfPeriod,
  trimTextToLetterBudget,
} from './bookshelfUtils.ts';
import { ADD_SLOT_ITEM_ID, PLANT_ITEM_ID } from './bookshelfTypes.ts';

test('countUnicodeLetters normalizes NFC and counts only letters (excluding spaces, digits, punctuation, emoji)', () => {
  // Decomposed (NFD) vs precomposed (NFC) Vietnamese strings must yield identical letter counts
  const nfc = 'Bình yên mỗi ngày!';
  const nfd = nfc.normalize('NFD');
  assert.equal(countUnicodeLetters(nfc), 14);
  assert.equal(countUnicodeLetters(nfd), 14);

  // Numbers, spaces, newlines, punctuation, special characters, and emojis are excluded
  const mixed = '12345  ... \n\t !@#$%^&*() 🪷🌿🍵 Xin chào — 2026!';
  assert.equal(countUnicodeLetters(mixed), 7); // X i n c h a o
});

test('countBlocksLetters sums across content blocks and ignores divider blocks', () => {
  const total = countBlocksLetters([
    { type: 'h1', text: 'Chào buổi sáng!' }, // 12 letters
    { type: 'divider', text: '---' }, // ignored
    {
      type: 'paragraph',
      text: 'Thở nhẹ',
      runs: [
        { text: 'Thở ', bold: true },
        { text: 'nhẹ 123 🌿' },
      ],
    }, // 6 letters
  ]);
  assert.equal(total, 18);
});

test('trimTextToLetterBudget cuts cleanly at word boundary when budget is exceeded', () => {
  const input = 'Một hơi thở thật nhẹ nhàng giữa ngày';
  const res = trimTextToLetterBudget(input, 10);
  // "Một hơi thở" = 3+3+3 = 9 letters; next word "thật" would reach 13 -> trims cleanly before "thật"
  assert.equal(res.truncated, true);
  assert.equal(res.text, 'Một hơi thở');
  assert.equal(res.lettersUsed, 9);
});

test('trimTextToLetterBudget handles exact fit without truncation', () => {
  const res = trimTextToLetterBudget('An tâm 123', 5);
  assert.equal(res.truncated, false);
  assert.equal(res.text, 'An tâm 123');
  assert.equal(res.lettersUsed, 5);
});

test('parseInlineMarkdown parses bold, italic, and strikethrough inline runs', () => {
  const runs = parseInlineMarkdown('Hít **thở sâu** và *buông nhẹ* điều ~~lo âu~~ nhé.');
  assert.deepEqual(runs, [
    { text: 'Hít ' },
    { text: 'thở sâu', bold: true },
    { text: ' và ' },
    { text: 'buông nhẹ', italic: true },
    { text: ' điều ' },
    { text: 'lo âu', strike: true },
    { text: ' nhé.' },
  ]);
});

test('getBookSpineMetrics is deterministic per id', () => {
  const a1 = getBookSpineMetrics('note-abc');
  const a2 = getBookSpineMetrics('note-abc');
  assert.deepEqual(a1, a2);
});

test('getReadableInkForColor picks high-contrast ink for dark and pastel colors', () => {
  assert.equal(getReadableInkForColor('#F6C86E').ink, '#24221E');
  assert.equal(getReadableInkForColor('#1E293B').ink, '#FBF7EE');
});

test('buildDisplayShelfTiers preserves at least 1 tier and splits cleanly by width capacity', () => {
  const capMobile = computeShelfCapacity(360);
  assert.equal(capMobile, 5);

  const defaultTiers = buildDisplayShelfTiers([PLANT_ITEM_ID], capMobile, true);
  assert.deepEqual(defaultTiers, [[PLANT_ITEM_ID, ADD_SLOT_ITEM_ID]]);
});

test('buildShelfDisplayTiers groups consecutive lying books into stacks and keeps tight standing rows', () => {
  const tiers = buildShelfDisplayTiers(
    [PLANT_ITEM_ID, 's1', 's2', 'l1', 'l2', 'l3', 's3'],
    {
      s1: { orientation: 'standing' },
      s2: { orientation: 'standing' },
      l1: { orientation: 'lying' },
      l2: { orientation: 'lying' },
      l3: { orientation: 'lying' },
      s3: { orientation: 'standing' },
    },
    640,
    true
  );

  assert.equal(tiers[0][0].kind, 'plant');
  assert.equal(tiers[0][1].kind, 'standing');
  assert.equal(tiers[0][2].kind, 'standing');
  assert.deepEqual(tiers[0][3], {
    kind: 'lying-stack',
    ids: ['l1', 'l2', 'l3'],
    widthPx: tiers[0][3].widthPx,
  });
});

test('sanitizeExportFilename strips Vietnamese accents cleanly', () => {
  assert.equal(sanitizeExportFilename('Một ngày bình yên!'), 'mot-ngay-binh-yen');
  assert.equal(sanitizeExportFilename('Đoạn đường xưa'), 'doan-duong-xua');
});

test('day/week/month period labels, stepping, and note filtering work accurately', () => {
  const wedDec2 = new Date(2026, 11, 2, 13, 15, 0); // Wed 2026-12-02

  assert.equal(formatBookshelfPeriodLabel('day', wedDec2), '02.12.2026');
  assert.equal(formatBookshelfPeriodLabel('week', wedDec2), '30.11 – 06.12.2026');
  assert.equal(formatBookshelfPeriodLabel('month', wedDec2), 'Tháng 12, 2026');

  const prevWeek = stepBookshelfPeriod('week', wedDec2, -1);
  assert.equal(formatBookshelfPeriodLabel('week', prevWeek), '23.11 – 29.11.2026');

  const nextMonth = stepBookshelfPeriod('month', new Date(2026, 0, 31), 1);
  assert.equal(formatBookshelfPeriodLabel('month', nextMonth), 'Tháng 2, 2026');

  assert.equal(isAnchorInCurrentPeriod('week', wedDec2, new Date(2026, 10, 30, 8, 0)), true);
  assert.equal(isAnchorInCurrentPeriod('week', prevWeek, wedDec2), false);

  const notesMap = {
    n_today: { createdAt: new Date(2026, 11, 2, 9, 0).getTime() },
    n_mon: { createdAt: new Date(2026, 10, 30, 21, 0).getTime() }, // Monday of same week (Nov 30)
    n_old: { createdAt: new Date(2026, 10, 29, 23, 0).getTime() }, // Sunday of prev week
  };
  const order = [PLANT_ITEM_ID, 'n_old', 'n_mon', 'n_today'];

  assert.deepEqual(
    filterBookshelfOrderByPeriod(order, notesMap, 'day', wedDec2),
    [PLANT_ITEM_ID, 'n_today']
  );
  assert.deepEqual(
    filterBookshelfOrderByPeriod(order, notesMap, 'week', wedDec2),
    [PLANT_ITEM_ID, 'n_mon', 'n_today']
  );
  assert.deepEqual(
    filterBookshelfOrderByPeriod(order, notesMap, 'month', wedDec2),
    [PLANT_ITEM_ID, 'n_today']
  );
});
