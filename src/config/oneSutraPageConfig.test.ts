import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALLOWED_ONE_SUTRA_DOMAINS,
  ALLOWED_ONE_SUTRA_URLS,
  buildCustomOneSutraSource,
  getOneSutraSourceById,
  getOneSutraSourceUrl,
  normalizeOneSutraUrl,
  ONE_SUTRA_SOURCES,
  sanitizeStoredCustomSources,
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

test('normalizeOneSutraUrl accepts valid web URLs and rejects unsafe schemes', () => {
  assert.equal(normalizeOneSutraUrl('thuvienhoasen.org'), 'https://thuvienhoasen.org/');
  assert.equal(normalizeOneSutraUrl('https://buddhanet.net/audio'), 'https://buddhanet.net/audio');
  assert.equal(normalizeOneSutraUrl('javascript:alert(1)'), null);
  assert.equal(normalizeOneSutraUrl('data:text/html,hi'), null);
  assert.equal(normalizeOneSutraUrl('notadomain'), null);
});

test('buildCustomOneSutraSource handles read-only, listen-only, and both capabilities', () => {
  const readOnly = buildCustomOneSutraSource({
    capability: 'read',
    readUrl: 'thuvienhoasen.org',
  });
  assert.ok(readOnly.source);
  assert.equal(readOnly.source.domain, 'thuvienhoasen.org');
  assert.equal(readOnly.source.urls.read, 'https://thuvienhoasen.org/');
  assert.equal(readOnly.source.urls.listen, undefined);

  const listenOnly = buildCustomOneSutraSource({
    capability: 'listen',
    listenUrl: 'https://phatam.org/nghe',
    label: 'Phật Âm',
  });
  assert.ok(listenOnly.source);
  assert.equal(listenOnly.source.label, 'Phật Âm');
  assert.equal(listenOnly.source.urls.read, undefined);
  assert.equal(listenOnly.source.urls.listen, 'https://phatam.org/nghe');

  const both = buildCustomOneSutraSource({
    capability: 'both',
    readUrl: 'https://example.org/doc',
    listenUrl: 'https://example.org/nghe',
  });
  assert.ok(both.source);
  assert.equal(both.source.urls.read, 'https://example.org/doc');
  assert.equal(both.source.urls.listen, 'https://example.org/nghe');

  const invalid = buildCustomOneSutraSource({
    capability: 'both',
    readUrl: 'https://example.org/doc',
    listenUrl: '',
  });
  assert.equal(invalid.source, undefined);
  assert.ok(invalid.error);
});

test('sanitizeStoredCustomSources filters malformed entries and preserves valid ones', () => {
  const cleaned = sanitizeStoredCustomSources([
    null,
    { id: 'bad', urls: { read: 'javascript:alert(1)' } },
    {
      id: 'custom-1',
      label: 'Kinh Điển',
      urls: { read: 'https://example.com/read' },
    },
  ]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].id, 'custom-1');
  assert.equal(cleaned[0].domain, 'example.com');
  assert.equal(cleaned[0].isCustom, true);
});
