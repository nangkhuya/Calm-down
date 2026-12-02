import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALLOWED_ONE_SUTRA_DOMAINS,
  ALLOWED_ONE_SUTRA_URLS,
  getOneSutraSourceById,
  getOneSutraSourceUrl,
  ONE_SUTRA_SOURCES,
} from './oneSutraPageConfig.ts';

test('ONE_SUTRA_SOURCES includes nhuvaytoinghe.vn with read and listen URLs', () => {
  assert.ok(ONE_SUTRA_SOURCES.length >= 1);
  const defaultSource = getOneSutraSourceById(null);
  assert.equal(defaultSource.id, 'nhuvaytoinghe');
  assert.equal(defaultSource.domain, 'nhuvaytoinghe.vn');
  assert.equal(getOneSutraSourceUrl(defaultSource, 'read'), 'https://www.nhuvaytoinghe.vn/');
  assert.equal(getOneSutraSourceUrl(defaultSource, 'listen'), 'https://www.nhuvaytoinghe.vn/nghe');
});

test('getOneSutraSourceById falls back safely for unknown source ids', () => {
  const fallback = getOneSutraSourceById('non-existent-source');
  assert.equal(fallback.id, ONE_SUTRA_SOURCES[0].id);
});

test('ALLOWED_ONE_SUTRA_URLS and ALLOWED_ONE_SUTRA_DOMAINS derive from ONE_SUTRA_SOURCES', () => {
  assert.ok(ALLOWED_ONE_SUTRA_URLS.includes('https://www.nhuvaytoinghe.vn/'));
  assert.ok(ALLOWED_ONE_SUTRA_URLS.includes('https://www.nhuvaytoinghe.vn/nghe'));
  assert.ok(ALLOWED_ONE_SUTRA_DOMAINS.includes('nhuvaytoinghe.vn'));
});
