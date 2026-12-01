import test from 'node:test';
import assert from 'node:assert/strict';
import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  HOME_MONK_ROTATION_INTERVAL_MS,
  HOME_MONK_SEQUENCE,
  formatLatestCheckInLine,
  formatRelativeTimeVi,
  formatVietnameseDateLabel,
  getHomeDateMeta,
  getHomeGreetingByHour,
  getHomeMonkByHour,
  getHomeMonkByIndex,
  getInitialHomeMonkIndex,
  getNextHomeMonkIndex,
} from './homeHelpers.ts';

test('formatVietnameseDateLabel formats weekday and DD.MM in uppercase Vietnamese', () => {
  const monday = new Date(2026, 10, 30, 9, 0, 0); // Mon Nov 30 2026
  assert.equal(formatVietnameseDateLabel(monday), 'THỨ HAI · 30.11');

  const sunday = new Date(2026, 10, 29, 9, 0, 0); // Sun Nov 29 2026
  assert.equal(formatVietnameseDateLabel(sunday), 'CHỦ NHẬT · 29.11');

  const singleDigit = new Date(2026, 0, 5, 9, 0, 0); // Mon Jan 5 2026
  assert.equal(formatVietnameseDateLabel(singleDigit), 'THỨ HAI · 05.01');
});

test('getHomeDateMeta computes accurate Vietnamese lunar date and Buddhist observance', () => {
  const nov30 = new Date(2026, 10, 30, 9, 0, 0); // 22.10.Bính Ngọ
  const metaNov30 = getHomeDateMeta(nov30);
  assert.equal(metaNov30.solarLabel, 'THỨ HAI · 30.11');
  assert.equal(metaNov30.lunarLabel, '(22.10.Bính Ngọ)');
  assert.equal(metaNov30.buddhistEvent, null);

  // 15.04.Bính Ngọ (Vesak 2026 = May 31, 2026)
  const vesak2026 = new Date(2026, 4, 31, 9, 0, 0);
  const metaVesak = getHomeDateMeta(vesak2026);
  assert.equal(metaVesak.lunarLabel, '(15.04.Bính Ngọ)');
  assert.equal(metaVesak.buddhistEvent, 'Đại lễ Phật Đản (Vesak)');

  // 01.10.Bính Ngọ (Nov 9, 2026 = Mùng 1)
  const firstDay = new Date(2026, 10, 9, 9, 0, 0);
  const metaFirst = getHomeDateMeta(firstDay);
  assert.equal(metaFirst.lunarLabel, '(01.10.Bính Ngọ)');
  assert.equal(metaFirst.buddhistEvent, 'Ngày Sóc · Ngày trai giới');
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

test('getHomeMonkByHour maps morning, noon, afternoon, evening, night, and late-night correctly', () => {
  assert.equal(getHomeMonkByHour(7).src, '/assets/monks/monk-morning.png');
  assert.equal(getHomeMonkByHour(12).src, '/assets/monks/monk-night.png');
  assert.equal(getHomeMonkByHour(15).src, '/assets/monks/monk-meditate.png');
  assert.equal(getHomeMonkByHour(19).src, '/assets/monks/monk-meditate.png');
  assert.equal(getHomeMonkByHour(22).src, '/assets/monks/monk-night.png');
  assert.equal(getHomeMonkByHour(2).src, '/assets/monks/monk-meditate.png');
});

test('HOME_MONK_SEQUENCE rotates sequentially every 5 minutes across all 12 visuals', () => {
  assert.equal(HOME_MONK_ROTATION_INTERVAL_MS, 5 * 60 * 1000);
  assert.equal(HOME_MONK_SEQUENCE.length, 12);

  const uniqueSrcs = new Set(HOME_MONK_SEQUENCE.map((m) => m.src));
  assert.equal(uniqueSrcs.size, 12);
  assert.equal(uniqueSrcs.has('/assets/monks/monk-teapot.png'), true);

  assert.equal(getNextHomeMonkIndex(0), 1);
  assert.equal(getNextHomeMonkIndex(HOME_MONK_SEQUENCE.length - 1), 0);
  assert.equal(getHomeMonkByIndex(HOME_MONK_SEQUENCE.length).src, HOME_MONK_SEQUENCE[0].src);

  const slot0 = new Date(0);
  const slot1 = new Date(HOME_MONK_ROTATION_INTERVAL_MS);
  assert.equal(getInitialHomeMonkIndex(slot0), 0);
  assert.equal(getInitialHomeMonkIndex(slot1), 1);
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

