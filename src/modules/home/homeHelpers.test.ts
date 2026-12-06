import test from 'node:test';
import assert from 'node:assert/strict';
import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import {
  GREETINGS,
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
  getTimeSlot,
  pickGreeting,
  resolveGreetingDate,
} from './homeHelpers.ts';
import { LUNAR_SPECIAL_GREETINGS } from './greetings.ts';
import { solarToVietnameseLunar } from '../../utils/vietnameseLunar.ts';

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

test('getTimeSlot maps all 12 windows and exact midnight/daytime boundaries accurately', () => {
  const at = (h: number, m: number) => new Date(2026, 10, 30, h, m, 0);

  assert.equal(getTimeSlot(at(4, 30)), 'early-morning');
  assert.equal(getTimeSlot(at(6, 59)), 'early-morning');
  assert.equal(getTimeSlot(at(7, 0)), 'morning');
  assert.equal(getTimeSlot(at(9, 29)), 'morning');
  assert.equal(getTimeSlot(at(9, 30)), 'late-morning');
  assert.equal(getTimeSlot(at(10, 59)), 'late-morning');
  assert.equal(getTimeSlot(at(11, 0)), 'noon');
  assert.equal(getTimeSlot(at(12, 59)), 'noon');
  assert.equal(getTimeSlot(at(13, 0)), 'early-afternoon');
  assert.equal(getTimeSlot(at(14, 59)), 'early-afternoon');
  assert.equal(getTimeSlot(at(15, 0)), 'afternoon');
  assert.equal(getTimeSlot(at(16, 59)), 'afternoon');
  assert.equal(getTimeSlot(at(17, 0)), 'late-afternoon');
  assert.equal(getTimeSlot(at(17, 59)), 'late-afternoon');
  assert.equal(getTimeSlot(at(18, 0)), 'sunset');
  assert.equal(getTimeSlot(at(18, 59)), 'sunset');
  assert.equal(getTimeSlot(at(19, 0)), 'evening');
  assert.equal(getTimeSlot(at(21, 29)), 'evening');
  assert.equal(getTimeSlot(at(21, 30)), 'night');
  assert.equal(getTimeSlot(at(23, 29)), 'night');

  // Crossing midnight: 23:30 -> 01:59
  assert.equal(getTimeSlot(at(23, 30)), 'late-night');
  assert.equal(getTimeSlot(at(23, 59)), 'late-night');
  assert.equal(getTimeSlot(at(0, 0)), 'late-night');
  assert.equal(getTimeSlot(at(1, 59)), 'late-night');

  // 02:00 -> 04:29
  assert.equal(getTimeSlot(at(2, 0)), 'pre-dawn');
  assert.equal(getTimeSlot(at(4, 29)), 'pre-dawn');

  assert.equal(getHomeGreetingByHour(7), 'Chào buổi sáng');
  assert.equal(getHomeGreetingByHour(23), 'Đêm yên');
});

test('pickGreeting is deterministic per day+slot, favors primary ~50%, and supports lunar day 1/15 specials', () => {
  const sampleDate = new Date(2026, 10, 30, 8, 15, 0);
  const g1 = pickGreeting('morning', sampleDate);
  const g2 = pickGreeting('morning', new Date(2026, 10, 30, 9, 10, 0));
  assert.equal(g1, g2);

  // Across 720 non-special days, primary should sit near 50% and all variants appear cleanly
  let primaryCount = 0;
  const variantCounts = new Map<string, number>();
  const morningDef = GREETINGS.find((g) => g.slot === 'morning')!;
  let nonSpecialTotal = 0;

  for (let i = 0; i < 800; i += 1) {
    const d = new Date(2025, 0, 1 + i, 8, 0, 0);
    const lunar = solarToVietnameseLunar(d);
    if (lunar.day === 1 || lunar.day === 15) continue;
    nonSpecialTotal += 1;
    const picked = pickGreeting('morning', d);
    if (picked === morningDef.primary) {
      primaryCount += 1;
    } else {
      variantCounts.set(picked, (variantCounts.get(picked) ?? 0) + 1);
    }
  }

  const primaryRatio = primaryCount / nonSpecialTotal;
  assert.ok(primaryRatio > 0.43 && primaryRatio < 0.57, `Unexpected primaryRatio: ${primaryRatio}`);
  for (const v of morningDef.variants) {
    const ratio = (variantCounts.get(v) ?? 0) / nonSpecialTotal;
    assert.ok(ratio > 0.18 && ratio < 0.32, `Unexpected variant ratio for "${v}": ${ratio}`);
  }

  // Across lunar 1st & 15th over 5 years, morning/evening/night include special greetings (~40%) while other slots do not
  let specialEligibleCount = 0;
  let specialHitCount = 0;
  let ineligibleHitCount = 0;

  for (let i = 0; i < 1800; i += 1) {
    const d = new Date(2024, 0, 1 + i, 8, 0, 0);
    const lunar = solarToVietnameseLunar(d);
    if (lunar.day !== 1 && lunar.day !== 15) continue;

    for (const slot of ['morning', 'evening', 'night'] as const) {
      specialEligibleCount += 1;
      const picked = pickGreeting(slot, d);
      if (
        picked === LUNAR_SPECIAL_GREETINGS.day1 ||
        picked === LUNAR_SPECIAL_GREETINGS.day15
      ) {
        specialHitCount += 1;
      }
    }

    const noonPicked = pickGreeting('noon', d);
    if (
      noonPicked === LUNAR_SPECIAL_GREETINGS.day1 ||
      noonPicked === LUNAR_SPECIAL_GREETINGS.day15
    ) {
      ineligibleHitCount += 1;
    }
  }

  const specialRatio = specialHitCount / specialEligibleCount;
  assert.ok(specialRatio > 0.30 && specialRatio < 0.50, `Unexpected lunar special ratio: ${specialRatio}`);
  assert.equal(ineligibleHitCount, 0);
});

test('resolveGreetingDate applies ?hour=HH:MM test simulation cleanly', () => {
  const base = new Date(2026, 10, 30, 8, 28, 0);
  assert.equal(getTimeSlot(resolveGreetingDate(base, '?hour=23:30')), 'late-night');
  assert.equal(getTimeSlot(resolveGreetingDate(base, '?hour=00:00')), 'late-night');
  assert.equal(getTimeSlot(resolveGreetingDate(base, '?hour=02:00')), 'pre-dawn');
  assert.equal(getTimeSlot(resolveGreetingDate(base, '?hour=04:30')), 'early-morning');
  assert.equal(resolveGreetingDate(base, '?hour=invalid').getHours(), 8);
});

test('getHomeMonkByHour maps morning, noon, afternoon, evening, night, and late-night correctly', () => {
  assert.equal(getHomeMonkByHour(7).src, '/assets/monks/monk-morning.webp');
  assert.equal(getHomeMonkByHour(12).src, '/assets/monks/monk-night.webp');
  assert.equal(getHomeMonkByHour(15).src, '/assets/monks/monk-meditate.webp');
  assert.equal(getHomeMonkByHour(19).src, '/assets/monks/monk-meditate.webp');
  assert.equal(getHomeMonkByHour(22).src, '/assets/monks/monk-night.webp');
  assert.equal(getHomeMonkByHour(2).src, '/assets/monks/monk-meditate.webp');
});

test('HOME_MONK_SEQUENCE rotates sequentially every 5 minutes across all 12 visuals', () => {
  assert.equal(HOME_MONK_ROTATION_INTERVAL_MS, 5 * 60 * 1000);
  assert.equal(HOME_MONK_SEQUENCE.length, 12);

  const uniqueSrcs = new Set(HOME_MONK_SEQUENCE.map((m) => m.src));
  assert.equal(uniqueSrcs.size, 12);
  assert.equal(uniqueSrcs.has('/assets/monks/monk-teapot.webp'), true);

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

import { getHeroSkyPhase, summarizeMindGardenForHome } from './homeHelpers.ts';

test('summarizeMindGardenForHome handles empty gardens and active flower/weed states', () => {
  const empty = summarizeMindGardenForHome([null, null]);
  assert.equal(empty.totalActive, 0);
  assert.match(empty.summaryLine, /Nơi cất giữ cảm xúc/);

  const populated = summarizeMindGardenForHome([
    { type: 'flower', stage: 'blooming' },
    { type: 'flower', stage: 'sprout' },
    { type: 'weed', stage: 'weed-young' },
    null,
  ]);
  assert.equal(populated.totalActive, 3);
  assert.equal(populated.flowerCount, 2);
  assert.equal(populated.bloomingCount, 1);
  assert.equal(populated.weedCount, 1);
  assert.equal(
    populated.summaryLine,
    '2 mầm lành đang nuôi dưỡng · 1 đã nở rộ · 1 điều đang được nhận diện'
  );
});

test('getHeroSkyPhase maps morning, noon, sunset, and night boundaries accurately', () => {
  const at = (h: number, m: number) => new Date(2026, 11, 5, h, m, 0);

  // Sáng (04:30 - 10:59)
  assert.equal(getHeroSkyPhase(at(4, 30)), 'morning');
  assert.equal(getHeroSkyPhase(at(6, 15)), 'morning');
  assert.equal(getHeroSkyPhase(at(10, 59)), 'morning');

  // Trưa (11:00 - 14:59)
  assert.equal(getHeroSkyPhase(at(11, 0)), 'noon');
  assert.equal(getHeroSkyPhase(at(12, 30)), 'noon');
  assert.equal(getHeroSkyPhase(at(14, 59)), 'noon');

  // Chiều / Hoàng hôn (15:00 - 18:59)
  assert.equal(getHeroSkyPhase(at(15, 0)), 'sunset');
  assert.equal(getHeroSkyPhase(at(17, 30)), 'sunset');
  assert.equal(getHeroSkyPhase(at(18, 59)), 'sunset');

  // Tối / Đêm (19:00 - 04:29)
  assert.equal(getHeroSkyPhase(at(19, 0)), 'night');
  assert.equal(getHeroSkyPhase(at(22, 15)), 'night');
  assert.equal(getHeroSkyPhase(at(0, 0)), 'night');
  assert.equal(getHeroSkyPhase(at(4, 29)), 'night');
});
