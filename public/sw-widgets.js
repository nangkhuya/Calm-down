/* eslint-disable no-restricted-globals */
// AN TÂM — PWA Home Screen Widget 1 Service Worker Handler (Khu ngày giờ & Kinh MN 10)

const WIDGET_TAG = 'antam-widget-1-today';
const WIDGET_TEMPLATE_PATH = '/widgets/mindful-today-template.json';
const WIDGET_DATA_PATH = '/widgets/mindful-today-data.json';
const WIDGET_STATE_CACHE = 'antam-widget-state-v1';
const WIDGET_STATE_KEY = '/__antam_widget_state.json';

const WIDGET_WEEKDAYS = [
  'CHỦ NHẬT',
  'THỨ HAI',
  'THỨ BA',
  'THỨ TƯ',
  'THỨ NĂM',
  'THỨ SÁU',
  'THỨ BẢY',
];

const WIDGET_CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const WIDGET_CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

const WIDGET_MONKS = [
  { src: '/assets/monks/monk-morning.webp', alt: 'Chú tiểu quét lá buổi sáng' },
  { src: '/assets/monks/monk-sunrise.webp', alt: 'Chú tiểu đón ánh nắng bình an' },
  { src: '/assets/monks/monk-namaste.webp', alt: 'Chú tiểu chắp tay chào an lạc' },
  { src: '/assets/monks/monk-bench.webp', alt: 'Chú tiểu ngồi ghế đá ngắm mây' },
  { src: '/assets/monks/monk-lotus-walk.webp', alt: 'Chú tiểu bước nhẹ nâng đóa sen' },
  { src: '/assets/monks/monk-tea.webp', alt: 'Chú tiểu thảnh thơi rót trà' },
  { src: '/assets/monks/monk-read.webp', alt: 'Chú tiểu lặng lẽ đọc sách' },
  { src: '/assets/monks/monk-lotus-sit.webp', alt: 'Chú tiểu chắp tay tĩnh tọa' },
  { src: '/assets/monks/monk-saffron.webp', alt: 'Chú tiểu ngồi thiền trên lá sen' },
  { src: '/assets/monks/monk-meditate.webp', alt: 'Chú tiểu ngồi thiền bên hương trầm' },
  { src: '/assets/monks/monk-night.webp', alt: 'Chú tiểu nghỉ ngơi an yên' },
];

const WIDGET_MN10_LINES = [
  'Trở về thân (Nhận biết hiện tại) (MN 10)',
  'Biết rõ hơi thở vào dài. (MN 10)',
  'Biết rõ hơi thở ra dài. (MN 10)',
  'Thở vào, cảm nhận toàn thân hơi thở. (MN 10)',
  'Thở ra, làm an tịnh thân hành. (MN 10)',
  'Quán thân khi đi. (MN 10)',
  'Quán thân khi ngồi. (MN 10)',
  'Tỉnh giác khi đi, đứng, ngồi, ngủ, thức, nói, im lặng. (MN 10)',
  'Nhận diện cảm thọ (Không bị cảm xúc cuốn đi) (MN 10)',
  'Biết rõ cảm thọ là cảm thọ. (MN 10)',
  'Không đồng hóa bản thân với cảm thọ. (MN 10)',
  'Nhận diện tâm (Hiểu trạng thái tâm) (MN 10)',
  'Niệm giác chi (Sati). (MN 10)',
  'Khinh an giác chi (Passaddhi). (MN 10)',
  'Định giác chi (Samādhi). (MN 10)',
  'Xả giác chi (Upekkhā). (MN 10)',
];

const WIDGET_BUDDHIST_EVENTS = {
  '1-1': 'Vía Đức Phật Di Lặc · Đầu năm mới',
  '1-15': 'Rằm tháng Giêng (Thượng Nguyên)',
  '2-8': 'Ngày Đức Phật Thích Ca xuất gia',
  '2-15': 'Ngày Đức Phật Thích Ca nhập Niết-bàn',
  '2-19': 'Vía Bồ-tát Quán Thế Âm Đản sanh',
  '4-8': 'Lễ Tắm Phật (truyền thống cổ)',
  '4-15': 'Đại lễ Phật Đản (Vesak)',
  '7-15': 'Đại lễ Vu Lan Báo Hiếu · Tự tứ',
  '8-15': 'Rằm tháng Tám · Ngày Vọng',
  '10-15': 'Rằm tháng Mười (Hạ Nguyên)',
  '11-17': 'Vía Đức Phật A Di Đà',
  '12-8': 'Ngày Đức Phật Thích Ca thành đạo',
};

function jdFromDate(dd, mm, yy) {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  }
  return jd;
}

function newMoon(k) {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = Math.PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * M * dr);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(2 * Mpr * dr);
  C1 -= 0.0004 * Math.sin(3 * Mpr * dr);
  C1 = C1 + 0.0104 * Math.sin(2 * F * dr) - 0.0051 * Math.sin((M + Mpr) * dr);
  C1 = C1 - 0.0074 * Math.sin((M - Mpr) * dr) + 0.0004 * Math.sin((2 * F + M) * dr);
  C1 = C1 - 0.0004 * Math.sin((2 * F - M) * dr) - 0.0006 * Math.sin((2 * F + Mpr) * dr);
  C1 = C1 + 0.001 * Math.sin((2 * F - Mpr) * dr) + 0.0005 * Math.sin((2 * Mpr + M) * dr);
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return Jd1 + C1 - deltat;
}

function getNewMoonDay(k, timeZone) {
  return Math.floor(newMoon(k) + 0.5 + timeZone / 24);
}

function sunLongitude(jdn) {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = Math.PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L -= Math.PI * 2 * Math.floor(L / (Math.PI * 2));
  return L;
}

function getSunLongitude(dayNumber, timeZone) {
  return Math.floor((sunLongitude(dayNumber - 0.5 - timeZone / 24) / Math.PI) * 6);
}

function getLunarMonth11(yy, timeZone) {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = Math.floor(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  if (getSunLongitude(nm, timeZone) >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11, timeZone) {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

function solarToLunar(date) {
  const timeZone = 7;
  const dd = date.getDate();
  const mm = date.getMonth() + 1;
  const yy = date.getFullYear();
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  let nextMonthStart;
  if (monthStart > dayNumber) {
    nextMonthStart = monthStart;
    monthStart = getNewMoonDay(k, timeZone);
  } else {
    nextMonthStart = getNewMoonDay(k + 2, timeZone);
  }
  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = Math.floor((monthStart - a11) / 29);
  let lunarLeap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapOffset = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapOffset) {
      lunarMonth = diff + 10;
      if (diff === leapOffset) lunarLeap = true;
    }
  }
  if (lunarMonth > 12) lunarMonth -= 12;
  if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;

  const can = WIDGET_CAN[((lunarYear + 6) % 10 + 10) % 10];
  const chi = WIDGET_CHI[((lunarYear + 8) % 12 + 12) % 12];
  return {
    day: lunarDay,
    month: lunarMonth,
    year: lunarYear,
    isLeapMonth: lunarLeap,
    yearCanChi: `${can} ${chi}`,
    monthDays: nextMonthStart - monthStart,
  };
}

function getGreetingByHour(hour) {
  if (hour >= 5 && hour < 11) return 'Chào buổi sáng';
  if (hour >= 11 && hour < 14) return 'Chào buổi trưa';
  if (hour >= 14 && hour < 18) return 'Buổi chiều an lành';
  if (hour >= 18 && hour < 22) return 'Chào buổi tối';
  return 'Đêm yên';
}

async function readContemplationIndex() {
  try {
    const cache = await caches.open(WIDGET_STATE_CACHE);
    const res = await cache.match(WIDGET_STATE_KEY);
    if (!res) return 0;
    const json = await res.json();
    return typeof json.index === 'number' ? json.index : 0;
  } catch {
    return 0;
  }
}

async function writeContemplationIndex(index) {
  try {
    const cache = await caches.open(WIDGET_STATE_CACHE);
    await cache.put(
      WIDGET_STATE_KEY,
      new Response(JSON.stringify({ index }), {
        headers: { 'Content-Type': 'application/json' },
      })
    );
  } catch {
    // Ignore storage errors
  }
}

async function buildLiveWidgetData(overrideIndex) {
  const now = new Date();
  const weekday = WIDGET_WEEKDAYS[now.getDay()] || 'HÔM NAY';
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const lunar = solarToLunar(now);
  const ld = String(lunar.day).padStart(2, '0');
  const lm = String(lunar.month).padStart(2, '0');
  const leap = lunar.isLeapMonth ? ' nhuận' : '';
  const dateLine = `${weekday} · ${day}.${month} (${ld}.${lm}${leap}.${lunar.yearCanChi})`;

  let buddhistEvent = '';
  if (!lunar.isLeapMonth) {
    if (lunar.month === 7 && lunar.day === lunar.monthDays) {
      buddhistEvent = 'Vía Bồ-tát Địa Tạng';
    } else if (lunar.month === 9 && lunar.day === lunar.monthDays) {
      buddhistEvent = 'Vía Đức Phật Dược Sư';
    } else {
      buddhistEvent = WIDGET_BUDDHIST_EVENTS[`${lunar.month}-${lunar.day}`] || '';
    }
  }
  if (!buddhistEvent && lunar.day === 1) buddhistEvent = 'Ngày Sóc · Ngày trai giới';
  if (!buddhistEvent && lunar.day === 15) buddhistEvent = 'Ngày Rằm · Ngày trai giới';

  const monkIndex = Math.floor(now.getTime() / (5 * 60 * 1000)) % WIDGET_MONKS.length;
  const monk = WIDGET_MONKS[monkIndex] || WIDGET_MONKS[2];

  const idx =
    typeof overrideIndex === 'number' ? overrideIndex : await readContemplationIndex();
  const safeIdx = ((idx % WIDGET_MN10_LINES.length) + WIDGET_MN10_LINES.length) % WIDGET_MN10_LINES.length;

  const origin = self.location?.origin || '';
  return {
    dateLine,
    buddhistEvent,
    greeting: getGreetingByHour(now.getHours()),
    contemplationLine: WIDGET_MN10_LINES[safeIdx],
    monkImageUrl: `${origin}${monk.src}`,
    monkAlt: monk.alt,
    sealImageUrl: `${origin}/pwa-192x192.png`,
    backgroundUrl: '',
  };
}

async function renderWidgetByTag(tag, overrideIndex) {
  if (!('widgets' in self) || !self.widgets) return;
  try {
    const widget = await self.widgets.getByTag(tag);
    if (!widget) return;
    const templateRes = await fetch(WIDGET_TEMPLATE_PATH, { cache: 'no-cache' });
    const templateText = await templateRes.text();
    const dataObj = await buildLiveWidgetData(overrideIndex);
    await self.widgets.updateByTag(tag, {
      template: templateText,
      data: JSON.stringify(dataObj),
    });
  } catch {
    // Graceful no-op when host OS does not expose widgets manager
  }
}

self.addEventListener('fetch', (event) => {
  try {
    const url = new URL(event.request.url);
    if (event.request.method === 'GET' && url.pathname === WIDGET_DATA_PATH) {
      event.respondWith(
        buildLiveWidgetData().then(
          (payload) =>
            new Response(JSON.stringify(payload, null, 2), {
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store',
              },
            })
        )
      );
    }
  } catch {
    // Ignore URL parse error
  }
});

self.addEventListener('widgetinstall', (event) => {
  const tag = event.widget?.definition?.tag || WIDGET_TAG;
  event.waitUntil(renderWidgetByTag(tag));
});

self.addEventListener('widgetuninstall', () => {
  // No-op cleanup
});

self.addEventListener('widgetclick', (event) => {
  const action = event.action;
  const tag = event.widget?.definition?.tag || WIDGET_TAG;

  if (action === 'next-contemplation') {
    event.waitUntil(
      (async () => {
        const current = await readContemplationIndex();
        const next = (current + 1) % WIDGET_MN10_LINES.length;
        await writeContemplationIndex(next);
        await renderWidgetByTag(tag, next);
      })()
    );
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const targetUrl = action === 'open-widget' ? '/widget/1' : '/';
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === WIDGET_TAG) {
    event.waitUntil(renderWidgetByTag(WIDGET_TAG));
  }
});

self.addEventListener('message', (event) => {
  if (!event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'ANTAM_REFRESH_WIDGET') {
    event.waitUntil(renderWidgetByTag(WIDGET_TAG, event.data.contemplationIndex));
  }
});
