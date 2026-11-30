import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatMn10PlainText,
  getNextMn10Index,
  MN10_CONTEMPLATIONS,
  MN10_ROTATION_INTERVAL_MS,
} from '../../data/mn10Contemplations.ts';
import {
  getSuggestedDefaultResults,
  normalizeVietnamese,
  searchAppContent,
} from './globalSearch.ts';

test('normalizeVietnamese strips diacritics and maps đ -> d', () => {
  assert.equal(normalizeVietnamese('Kinh Pháp Cú · Phẩm Đạo'), 'kinh phap cu pham dao');
  assert.equal(normalizeVietnamese('Mưa bên hiên · Góc trà tĩnh lặng'), 'mua ben hien goc tra tinh lang');
});

test('searchAppContent finds results across all app modules without diacritics', () => {
  const rain = searchAppContent('mua ben hien');
  assert.ok(rain.length > 0);
  assert.equal(rain[0].doc.action.kind, 'route');
  assert.match(rain[0].doc.title, /Mưa bên hiên/);

  const dhp = searchAppContent('vo thuong');
  assert.ok(dhp.some((r) => r.doc.action.kind === 'dhammapada' && r.doc.action.verse.number === 277));

  const traps = searchAppContent('tham hoa hoa');
  assert.ok(traps.some((r) => r.doc.action.kind === 'route' && r.doc.action.to === '/care/cognitive-traps'));

  const koi = searchAppContent('ho koi');
  assert.ok(koi.some((r) => r.doc.action.kind === 'route' && r.doc.action.to === '/sanctuary?tab=koi'));
});

test('searchAppContent returns fuzzy similarity suggestions for approximate spelling', () => {
  const fuzzyDhp = searchAppContent('kinh phap ku');
  assert.ok(fuzzyDhp.length > 0);
  assert.ok(fuzzyDhp.some((r) => r.doc.category === 'Kinh Pháp Cú'));

  const fuzzyBreath = searchAppContent('khoang thoo');
  assert.ok(fuzzyBreath.some((r) => r.doc.id === 'practice-breathing-space'));
});

test('getSuggestedDefaultResults returns popular destinations when query is empty', () => {
  const defaults = getSuggestedDefaultResults(6);
  assert.equal(defaults.length, 6);
  assert.equal(searchAppContent('').length, 7);
  assert.equal(searchAppContent('', [], 6).length, 6);
});

test('MN10_CONTEMPLATIONS contains all 106 items and cycles back to 0 every 30s', () => {
  assert.equal(MN10_CONTEMPLATIONS.length, 106);
  assert.equal(MN10_ROTATION_INTERVAL_MS, 30_000);
  assert.equal(formatMn10PlainText(MN10_CONTEMPLATIONS[1]), 'Biết rõ hơi thở vào dài. (MN 10)');
  assert.equal(getNextMn10Index(0), 1);
  assert.equal(getNextMn10Index(105), 0);
});
