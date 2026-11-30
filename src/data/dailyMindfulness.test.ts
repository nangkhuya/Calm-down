import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_MINDFULNESS_EXERCISES,
  DAILY_MINDFULNESS_SECTION,
  formatCountdown,
  parseDurationMinutes,
  parseDurationSeconds,
} from './dailyMindfulness.ts';

test('DAILY_MINDFULNESS_EXERCISES includes all 9 expected exercises with complete fields', () => {
  assert.equal(DAILY_MINDFULNESS_EXERCISES.length, 9);
  const ids = DAILY_MINDFULNESS_EXERCISES.map((item) => item.id);
  assert.deepEqual(ids, [
    'an',
    'uong',
    'di',
    'tu-the',
    'noi',
    'lam-viec',
    'dien-thoai',
    'tam-rua',
    'lang-nghe',
  ]);

  for (const ex of DAILY_MINDFULNESS_EXERCISES) {
    assert.ok(ex.title.length > 0);
    assert.ok(ex.duration.includes('phút'));
    assert.ok(ex.summary.length > 0);
    assert.ok(ex.knowing.length > 0);
    assert.ok(ex.steps.length >= 5);
    assert.ok(Array.isArray(ex.notes));
  }
});

test('dien-thoai exercise includes all 6 senses reference pairs', () => {
  const phone = DAILY_MINDFULNESS_EXERCISES.find((item) => item.id === 'dien-thoai');
  assert.ok(phone);
  assert.ok(Array.isArray(phone.senses));
  assert.equal(phone.senses.length, 6);
  assert.deepEqual(
    phone.senses.map((s) => s.pair),
    [
      'Nhãn – Sắc',
      'Nhĩ – Thanh',
      'Tỷ – Hương',
      'Thiệt – Vị',
      'Thân – Xúc',
      'Ý – Pháp',
    ]
  );
});

test('duration parsing and countdown formatting work accurately', () => {
  assert.equal(parseDurationMinutes('5 phút'), 5);
  assert.equal(parseDurationSeconds('5 phút'), 300);
  assert.equal(parseDurationSeconds('3 phút'), 180);
  assert.equal(parseDurationSeconds('2 phút'), 120);
  assert.equal(formatCountdown(300), '05:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(0), '00:00');
});

test('section metadata preserves exact heading and gentle disclaimer', () => {
  assert.equal(DAILY_MINDFULNESS_SECTION.title, 'Chánh niệm trong sinh hoạt');
  assert.equal(
    DAILY_MINDFULNESS_SECTION.disclaimer,
    'Các bài này không thay thế điều trị tâm lý. Nếu bài nào gây khó chịu, bạn có thể dừng lại bất cứ lúc nào.'
  );
});
