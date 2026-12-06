import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectDeepReadingRoute,
  getNextReadingFocusMode,
  normalizeReadingFocusMode,
  READING_FOCUS_STORAGE_KEY,
  readStoredReadingFocusMode,
  resolveEffectiveReadingFocus,
  writeStoredReadingFocusMode,
} from './readingFocusUtils.ts';

test('normalizeReadingFocusMode accepts valid modes and falls back to off', () => {
  assert.equal(normalizeReadingFocusMode('off'), 'off');
  assert.equal(normalizeReadingFocusMode('dim'), 'dim');
  assert.equal(normalizeReadingFocusMode('hide'), 'hide');
  assert.equal(normalizeReadingFocusMode('invalid'), 'off');
  assert.equal(normalizeReadingFocusMode(null), 'off');
});

test('getNextReadingFocusMode cycles cleanly off -> dim -> hide -> off', () => {
  assert.equal(getNextReadingFocusMode('off'), 'dim');
  assert.equal(getNextReadingFocusMode('dim'), 'hide');
  assert.equal(getNextReadingFocusMode('hide'), 'off');
});

test('read/writeStoredReadingFocusMode persists and recovers safely', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
  };

  assert.equal(readStoredReadingFocusMode(mockStorage), 'off');
  writeStoredReadingFocusMode('dim', mockStorage);
  assert.equal(map.get(READING_FOCUS_STORAGE_KEY), 'dim');
  assert.equal(readStoredReadingFocusMode(mockStorage), 'dim');

  writeStoredReadingFocusMode('hide', mockStorage);
  assert.equal(readStoredReadingFocusMode(mockStorage), 'hide');

  map.set(READING_FOCUS_STORAGE_KEY, 'corrupt-value');
  assert.equal(readStoredReadingFocusMode(mockStorage), 'off');
});

test('detectDeepReadingRoute identifies sutra, calligraphy, active practice, and reflective reading views', () => {
  assert.deepEqual(
    detectDeepReadingRoute({ pathname: '/sanctuary', search: '?tab=sutra' }),
    { isDeepReading: true, kind: 'sutra', label: 'Một trang kinh' }
  );
  assert.deepEqual(
    detectDeepReadingRoute({ pathname: '/sanctuary/', search: '?tab=calligraphy' }),
    { isDeepReading: true, kind: 'calligraphy', label: 'Thư pháp tĩnh tâm' }
  );
  assert.deepEqual(
    detectDeepReadingRoute({ pathname: '/practice', search: '?daily=mindful-breathing' }),
    { isDeepReading: true, kind: 'practice', label: 'Thực tập chánh niệm' }
  );
  assert.deepEqual(
    detectDeepReadingRoute({ pathname: '/practice', search: '?exercise=breathing-space' }),
    { isDeepReading: true, kind: 'practice', label: 'Thực tập chánh niệm' }
  );
  assert.deepEqual(
    detectDeepReadingRoute({ pathname: '/practice', hash: '#body-contemplation-32' }),
    { isDeepReading: true, kind: 'contemplation', label: 'Quán niệm 32 thể trược' }
  );
  assert.equal(
    detectDeepReadingRoute({ pathname: '/care/act', search: '' }).isDeepReading,
    true
  );
  assert.equal(
    detectDeepReadingRoute({ pathname: '/care/cbt', search: '' }).isDeepReading,
    true
  );
});

test('detectDeepReadingRoute keeps standard hub/utility routes outside deep-reading mode', () => {
  assert.equal(detectDeepReadingRoute({ pathname: '/', search: '' }).isDeepReading, false);
  assert.equal(detectDeepReadingRoute({ pathname: '/sanctuary', search: '?tab=sounds' }).isDeepReading, false);
  assert.equal(detectDeepReadingRoute({ pathname: '/sanctuary', search: '?tab=koi' }).isDeepReading, false);
  assert.equal(detectDeepReadingRoute({ pathname: '/practice', search: '' }).isDeepReading, false);
  assert.equal(detectDeepReadingRoute({ pathname: '/care', search: '' }).isDeepReading, false);
  assert.equal(detectDeepReadingRoute({ pathname: '/privacy', search: '' }).isDeepReading, false);
  assert.equal(detectDeepReadingRoute({ pathname: '/reminders', search: '' }).isDeepReading, false);
});

test('resolveEffectiveReadingFocus applies dim/hide only inside deep-reading contexts', () => {
  assert.deepEqual(
    resolveEffectiveReadingFocus({ mode: 'dim', isDeepReadingContext: false }),
    {
      effectiveMode: 'off',
      isDimmed: false,
      isHidden: false,
      isFocusApplied: false,
    }
  );

  assert.deepEqual(
    resolveEffectiveReadingFocus({ mode: 'dim', isDeepReadingContext: true }),
    {
      effectiveMode: 'dim',
      isDimmed: true,
      isHidden: false,
      isFocusApplied: true,
    }
  );

  assert.deepEqual(
    resolveEffectiveReadingFocus({ mode: 'hide', isDeepReadingContext: true }),
    {
      effectiveMode: 'hide',
      isDimmed: false,
      isHidden: true,
      isFocusApplied: true,
    }
  );

  assert.deepEqual(
    resolveEffectiveReadingFocus({ mode: 'off', isDeepReadingContext: true }),
    {
      effectiveMode: 'off',
      isDimmed: false,
      isHidden: false,
      isFocusApplied: false,
    }
  );
});
