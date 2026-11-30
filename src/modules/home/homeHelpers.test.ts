import test from 'node:test';
import assert from 'node:assert/strict';
import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  formatLatestCheckInLine,
  formatRelativeTimeVi,
  formatVietnameseDateLabel,
  getHomeGreetingByHour,
} from './homeHelpers.ts';

test('formatVietnameseDateLabel formats weekday and DD.MM in uppercase Vietnamese', () => {
  const monday = new Date(2026, 10, 30, 9, 0, 0); // Mon Nov 30 2026
  assert.equal(formatVietnameseDateLabel(monday), 'THỨ HAI · 30.11');

  const sunday = new Date(2026, 10, 29, 9, 0, 0); // Sun Nov 29 2026
  assert.equal(formatVietnameseDateLabel(sunday), 'CHỦ NHẬT · 29.11');

  const singleDigit = new Date(2026, 0, 5, 9, 0, 0); // Mon Jan 5 2026
  assert.equal(formatVietnameseDateLabel(singleDigit), 'THỨ HAI · 05.01');
});

test('getHomeGreetingByHour matches every requested time window', () => {
  assert.equal(getHomeGreetingByHour(5), 'Chào buổi sáng');
  assert.equal(getHomeGreetingByHour(10), 'Chào buổi sáng');
  assert.equal(getHomeGreetingByHour(11), 'Chào buổi trưa');
  assert.equal(getHomeGreetingByHour(13), 'Chào buổi trưa');
  assert.equal(getHomeGreetingByHour(14), 'Buổi chiều an lành');
  assert.equal(getHomeGreetingByHour(17), 'Buổi chiều an lành');
  assert.equal(getHomeGreetingByHour(18), 'Chào buổi tối');
  assert.equal(getHomeGreetingByHour(21), 'Chào buổi tối');
  assert.equal(getHomeGreetingByHour(22), 'Đêm yên');
  assert.equal(getHomeGreetingByHour(0), 'Đêm yên');
  assert.equal(getHomeGreetingByHour(4), 'Đêm yên');
});

test('formatRelativeTimeVi returns gentle relative time phrases in Vietnamese', () => {
  const base = Date.UTC(2026, 10, 30, 12, 0, 0);
  assert.equal(formatRelativeTimeVi(base - 20_000, base), 'vừa xong');
  assert.equal(formatRelativeTimeVi(base - 15 * 60_000, base), '15 phút trước');
  assert.equal(formatRelativeTimeVi(base - 3 * 3600_000, base), '3 giờ trước');
  assert.equal(formatRelativeTimeVi(base - 26 * 3600_000, base), 'hôm qua');
  assert.equal(formatRelativeTimeVi(base - 4 * 24 * 3600_000, base), '4 ngày trước');
});

test('formatLatestCheckInLine caps emotion labels at 2 and returns null when empty', () => {
  assert.equal(formatLatestCheckInLine(null), null);
  assert.equal(formatLatestCheckInLine(undefined), null);

  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  const entry: EmotionCheckInEntry = {
    id: 'c1',
    timestamp: now - 30 * 60_000,
    emotions: ['binh_yen', 'biet_on', 'nhe_nhom'],
    intensity: 4,
    contexts: [],
    sleepHours: 7,
    sleepQuality: 4,
  };

  assert.equal(
    formatLatestCheckInLine(entry, now),
    'Lần gần nhất: 30 phút trước · Bình yên, Biết ơn'
  );
});
