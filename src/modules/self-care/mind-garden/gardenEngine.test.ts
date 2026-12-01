import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GARDEN_DAY_MS,
  MAX_OFFLINE_GARDEN_DAYS,
  canWaterFlower,
  createEmptyGardenState,
  dissolvePlantIntoEmptiness,
  getCategoryStageLabel,
  getCategoryWiltLabel,
  getDisplayPlantLabel,
  getFlowerWiltState,
  inferDharmaLandscapeCategory,
  recognizeWeedInGarden,
  sowSeedInGarden,
  syncGardenState,
  waterFlowerInGarden,
} from './gardenEngine.ts';
import {
  exportGardenBackupJson,
  parseGardenBackupJson,
} from './gardenStorage.ts';

test('1 real hour equals 1 garden day and flower loses 8 vitality per unwatered garden day', () => {
  const t0 = 1_700_000_000_000;
  let state = createEmptyGardenState(t0);
  state = sowSeedInGarden(state, {
    plotIndex: 0,
    type: 'flower',
    name: 'biết ơn',
    nowMs: t0,
  });

  // Sau 3 giờ (3 ngày vườn): sinh lực 85 - 24 = 61 (> 60 vẫn tươi)
  const after3h = syncGardenState(state, t0 + 3 * GARDEN_DAY_MS);
  const flower3h = after3h.plots[0]!;
  assert.equal(flower3h.vitality, 61);
  assert.equal(getFlowerWiltState(flower3h), 'fresh');

  // Sau 5 giờ (5 ngày vườn): sinh lực 85 - 40 = 45 (30..60 -> hơi rũ lá)
  const after5h = syncGardenState(state, t0 + 5 * GARDEN_DAY_MS);
  const flower5h = after5h.plots[0]!;
  assert.equal(flower5h.vitality, 45);
  assert.equal(getFlowerWiltState(flower5h), 'drooping');

  // Sau 9 giờ: 85 - 72 = 13 (1..30 -> khô héo nhẹ)
  const after9h = syncGardenState(state, t0 + 9 * GARDEN_DAY_MS);
  const flower9h = after9h.plots[0]!;
  assert.equal(flower9h.vitality, 13);
  assert.equal(getFlowerWiltState(flower9h), 'dried');

  // Sau 11 giờ: 85 - 88 -> 0 (hóa đất mùn)
  const after11h = syncGardenState(state, t0 + 11 * GARDEN_DAY_MS);
  const flower11h = after11h.plots[0]!;
  assert.equal(flower11h.vitality, 0);
  assert.equal(flower11h.stage, 'humus');
});

test('watering gives +35 vitality (max 100) and enforces 1 garden day (1 real hour) cooldown', () => {
  const t0 = 1_700_000_000_000;
  let state = createEmptyGardenState(t0);
  state = sowSeedInGarden(state, {
    plotIndex: 2,
    type: 'flower',
    name: 'từ bi',
    nowMs: t0,
  });

  // Lần tưới đầu: +35 -> max 100
  const firstWater = waterFlowerInGarden(state, {
    plotIndex: 2,
    stillPresent: 'Còn',
    nowMs: t0 + 10_000,
  });
  assert.equal(firstWater.watered, true);
  assert.equal(firstWater.state.plots[2]!.vitality, 100);
  assert.equal(firstWater.state.plots[2]!.careCount, 1);

  // Thử tưới ngay sau 20 phút -> bị chặn cooldown
  const cooldownCheck = canWaterFlower(
    firstWater.state.plots[2]!,
    t0 + 10_000 + 20 * 60_000
  );
  assert.equal(cooldownCheck.allowed, false);
  assert.ok(cooldownCheck.remainingMs > 0);

  const blocked = waterFlowerInGarden(firstWater.state, {
    plotIndex: 2,
    stillPresent: 'Còn',
    nowMs: t0 + 10_000 + 20 * 60_000,
  });
  assert.equal(blocked.watered, false);

  // Sau đủ 1 giờ thực (1 ngày vườn) -> được phép tưới tiếp
  const secondWater = waterFlowerInGarden(firstWater.state, {
    plotIndex: 2,
    stillPresent: 'Còn',
    nowMs: t0 + 10_000 + GARDEN_DAY_MS,
  });
  assert.equal(secondWater.watered, true);
  assert.equal(secondWater.state.plots[2]!.careCount, 2);
});

test('flower only blooms after joy-to-others confirmation and reaches seeds-fallen -> dissolves with Hoa con suggestion', () => {
  const t0 = 1_700_000_000_000;
  let state = createEmptyGardenState(t0);
  state = sowSeedInGarden(state, {
    plotIndex: 1,
    type: 'flower',
    name: 'tùy hỷ',
    nowMs: t0,
  });

  // Tưới lần 1 lúc 1h, lần 2 lúc 5h -> đủ điều kiện mature (tuổi >= 4.5, careCount >= 2)
  state = waterFlowerInGarden(state, {
    plotIndex: 1,
    stillPresent: 'Còn',
    nowMs: t0 + 1 * GARDEN_DAY_MS,
  }).state;
  state = waterFlowerInGarden(state, {
    plotIndex: 1,
    stillPresent: 'Còn',
    nowMs: t0 + 5 * GARDEN_DAY_MS,
  }).state;
  assert.equal(state.plots[1]!.stage, 'mature');

  // Chưa xác nhận "Có" mang lại niềm vui cho người khác -> không thể lên nở hoa
  state = waterFlowerInGarden(state, {
    plotIndex: 1,
    stillPresent: 'Còn',
    bringsJoyToOthers: 'Chưa',
    nowMs: t0 + 6 * GARDEN_DAY_MS,
  }).state;
  assert.equal(state.plots[1]!.stage, 'mature');

  // Xác nhận "Có" -> lên Nở hoa ngay
  state = waterFlowerInGarden(state, {
    plotIndex: 1,
    stillPresent: 'Còn',
    bringsJoyToOthers: 'Có',
    nowMs: t0 + 7 * GARDEN_DAY_MS,
  }).state;
  assert.equal(state.plots[1]!.stage, 'blooming');

  // Sau thêm 2 ngày vườn -> Kết trái
  state = syncGardenState(state, t0 + 9 * GARDEN_DAY_MS);
  assert.equal(state.plots[1]!.stage, 'fruiting');

  // Sau thêm 2 ngày vườn nữa -> Hạt rơi
  state = syncGardenState(state, t0 + 11 * GARDEN_DAY_MS);
  assert.equal(state.plots[1]!.stage, 'seeds-fallen');

  const dissolved = dissolvePlantIntoEmptiness(state, 1, t0 + 10 * GARDEN_DAY_MS);
  assert.equal(dissolved.state.plots[1], null);
  assert.equal(dissolved.childSuggestion?.suggestedName, 'Hoa con — tùy hỷ');
});

test('weed grows ~2x faster, spreads -3/day penalty to adjacent flowers, and dissolves after Nhận biết', () => {
  const t0 = 1_700_000_000_000;
  let state = createEmptyGardenState(t0);

  // Gieo hoa ở ô 0 và cỏ ở ô 1 (kề nhau)
  state = sowSeedInGarden(state, { plotIndex: 0, type: 'flower', name: 'chánh niệm', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 1, type: 'weed', name: 'sân', nowMs: t0 });

  // Sau 3 giờ thực -> cỏ 2x tốc độ đạt stage 'weed-spreading' (3 * 2 = 6)
  state = syncGardenState(state, t0 + 3 * GARDEN_DAY_MS);
  assert.equal(state.plots[1]!.stage, 'weed-spreading');
  assert.equal(state.plots[1]!.vitality, 100); // không tự héo khi bỏ quên

  // Hoa bên cạnh chịu thêm -3 sinh lực/ngày từ cỏ lan (8 + 3 = 11/ngày)
  const beforeFlowerVitality = state.plots[0]!.vitality;
  state = syncGardenState(state, t0 + 4 * GARDEN_DAY_MS);
  assert.equal(state.plots[0]!.vitality, Math.round((beforeFlowerVitality - 11) * 10) / 10);

  // Nhận biết cỏ 4 lần (-30 mỗi lần) -> về 0 và tan thành cỏ tàn
  for (let i = 0; i < 3; i += 1) {
    const r = recognizeWeedInGarden(state, {
      plotIndex: 1,
      stillPushing: 'Vẫn còn',
      nowMs: t0 + 4 * GARDEN_DAY_MS + i * 1000,
    });
    state = r.state;
    assert.equal(r.dissolved, false);
  }
  const finalRec = recognizeWeedInGarden(state, {
    plotIndex: 1,
    stillPushing: 'Đã lắng dịu',
    nowMs: t0 + 4 * GARDEN_DAY_MS + 4000,
  });
  assert.equal(finalRec.dissolved, true);
  assert.equal(finalRec.state.plots[1]!.stage, 'weed-withered');
});

test('offline catch-up caps elapsed delta at 72 garden days and JSON backup roundtrips safely', () => {
  const t0 = 1_700_000_000_000;
  let state = createEmptyGardenState(t0);
  state = sowSeedInGarden(state, { plotIndex: 4, type: 'weed', name: 'trì hoãn', nowMs: t0 });

  // Mở lại sau 500 giờ -> giới hạn tối đa 72 ngày vườn
  const synced = syncGardenState(state, t0 + 500 * GARDEN_DAY_MS);
  assert.equal(synced.plots[4]!.gardenAgeDays, MAX_OFFLINE_GARDEN_DAYS);

  const json = exportGardenBackupJson(synced, t0 + 500 * GARDEN_DAY_MS);
  const restored = parseGardenBackupJson(json, t0 + 500 * GARDEN_DAY_MS);
  assert.equal(restored.plots[4]!.name, 'trì hoãn');
  assert.equal(restored.plots[4]!.gardenAgeDays, MAX_OFFLINE_GARDEN_DAYS);
});

test('Dharma landscape classification maps 5 categories accurately and persists through backup', () => {
  assert.equal(inferDharmaLandscapeCategory('kham nhẫn'), 'mountain');
  assert.equal(inferDharmaLandscapeCategory('tinh tấn'), 'mountain');
  assert.equal(inferDharmaLandscapeCategory('chánh kiến'), 'celestial');
  assert.equal(inferDharmaLandscapeCategory('chánh tư duy'), 'celestial');
  assert.equal(inferDharmaLandscapeCategory('trí tuệ'), 'celestial');
  assert.equal(inferDharmaLandscapeCategory('trạch pháp'), 'celestial');
  assert.equal(inferDharmaLandscapeCategory('từ'), 'water');
  assert.equal(inferDharmaLandscapeCategory('bi'), 'water');
  assert.equal(inferDharmaLandscapeCategory('hỷ'), 'water');
  assert.equal(inferDharmaLandscapeCategory('xả'), 'water');
  assert.equal(inferDharmaLandscapeCategory('chánh ngữ'), 'tree');
  assert.equal(inferDharmaLandscapeCategory('chánh nghiệp'), 'tree');
  assert.equal(inferDharmaLandscapeCategory('chánh mạng'), 'tree');
  assert.equal(inferDharmaLandscapeCategory('chánh niệm'), 'tree');
  assert.equal(inferDharmaLandscapeCategory('chánh định'), 'tree');
  assert.equal(inferDharmaLandscapeCategory('ngũ giới'), 'flower');
  assert.equal(inferDharmaLandscapeCategory('bát giới'), 'flower');
  assert.equal(inferDharmaLandscapeCategory('thập thiện'), 'flower');
  assert.equal(inferDharmaLandscapeCategory('hỷ giác chi'), 'flower');

  const t0 = 1_700_000_000_000;
  let state = createEmptyGardenState(t0);
  state = sowSeedInGarden(state, { plotIndex: 0, type: 'flower', name: 'kham nhẫn', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 1, type: 'flower', name: 'trí tuệ', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 2, type: 'flower', name: 'từ', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 3, type: 'flower', name: 'chánh niệm', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 4, type: 'flower', name: 'ngũ giới', nowMs: t0 });

  assert.equal(getDisplayPlantLabel(state.plots[0]!), 'Núi kham nhẫn');
  assert.equal(getDisplayPlantLabel(state.plots[1]!), 'Ánh trí tuệ');
  assert.equal(getDisplayPlantLabel(state.plots[2]!), 'Suối từ');
  assert.equal(getDisplayPlantLabel(state.plots[3]!), 'Cây chánh niệm');
  assert.equal(getDisplayPlantLabel(state.plots[4]!), 'Hoa ngũ giới');

  const restored = parseGardenBackupJson(exportGardenBackupJson(state, t0), t0);
  assert.equal(restored.plots[0]!.landscapeCategory, 'mountain');
  assert.equal(restored.plots[1]!.landscapeCategory, 'celestial');
  assert.equal(restored.plots[2]!.landscapeCategory, 'water');
  assert.equal(restored.plots[3]!.landscapeCategory, 'tree');
  assert.equal(restored.plots[4]!.landscapeCategory, 'flower');
});

test('All 5 landscape categories have distinct growth and waning labels as vitality fluctuates', () => {
  const t0 = 1_700_000_000_000;
  let state = createEmptyGardenState(t0);
  state = sowSeedInGarden(state, { plotIndex: 0, type: 'flower', name: 'tinh tấn', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 1, type: 'flower', name: 'chánh kiến', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 2, type: 'flower', name: 'từ', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 3, type: 'flower', name: 'chánh định', nowMs: t0 });
  state = sowSeedInGarden(state, { plotIndex: 4, type: 'flower', name: 'ngũ giới', nowMs: t0 });

  assert.equal(getCategoryStageLabel(state.plots[0]!), 'Viên đá nhỏ');
  assert.equal(getCategoryStageLabel(state.plots[1]!), 'Tia sáng nhỏ');
  assert.equal(getCategoryStageLabel(state.plots[2]!), 'Giọt nước');
  assert.equal(getCategoryStageLabel(state.plots[3]!), 'Hạt mầm');
  assert.equal(getCategoryStageLabel(state.plots[4]!), 'Hạt');

  // Nuôi dưỡng đến nở hoa/toàn mãn rồi để khô dần
  for (let i = 0; i < 5; i += 1) {
    state = waterFlowerInGarden(state, { plotIndex: i, stillPresent: 'Còn', nowMs: t0 + 1 * GARDEN_DAY_MS }).state;
    state = waterFlowerInGarden(state, { plotIndex: i, stillPresent: 'Còn', nowMs: t0 + 4.6 * GARDEN_DAY_MS }).state;
    state = waterFlowerInGarden(state, {
      plotIndex: i,
      stillPresent: 'Còn',
      bringsJoyToOthers: 'Có',
      nowMs: t0 + 5.7 * GARDEN_DAY_MS,
    }).state;
  }

  assert.equal(getCategoryStageLabel(state.plots[0]!), 'Đỉnh tuyết sáng');
  assert.equal(getCategoryStageLabel(state.plots[1]!), 'Rạng rỡ');
  assert.equal(getCategoryStageLabel(state.plots[2]!), 'Suối thác trong');
  assert.equal(getCategoryStageLabel(state.plots[3]!), 'Cây to tỏa bóng');
  assert.equal(getCategoryStageLabel(state.plots[4]!), 'Nở hoa');

  // Sau 6 ngày vườn không tưới: vitality 100 - 48 = 52 (drooping)
  const droopingState = syncGardenState(state, t0 + 11.7 * GARDEN_DAY_MS);
  assert.equal(getCategoryWiltLabel(droopingState.plots[0]!), 'Mờ đỉnh tuyết');
  assert.equal(getCategoryWiltLabel(droopingState.plots[1]!), 'Dịu mờ');
  assert.equal(getCategoryWiltLabel(droopingState.plots[2]!), 'Nước vơi dần');
  assert.equal(getCategoryWiltLabel(droopingState.plots[3]!), 'Úa lá nhẹ');
  assert.equal(getCategoryWiltLabel(droopingState.plots[4]!), 'Hơi rũ lá');

  // Sau 10 ngày vườn không tưới: vitality 100 - 80 = 20 (dried)
  const driedState = syncGardenState(state, t0 + 15.7 * GARDEN_DAY_MS);
  assert.equal(getCategoryWiltLabel(driedState.plots[0]!), 'Xói mòn nhẹ');
  assert.equal(getCategoryWiltLabel(driedState.plots[1]!), 'Khuất ánh');
  assert.equal(getCategoryWiltLabel(driedState.plots[2]!), 'Suối cạn dần');
  assert.equal(getCategoryWiltLabel(driedState.plots[3]!), 'Rụng lá khô');
  assert.equal(getCategoryWiltLabel(driedState.plots[4]!), 'Khô héo nhẹ');

  // Sau 13 ngày vườn không tưới: vitality = 0 (humus)
  const humusState = syncGardenState(state, t0 + 18.7 * GARDEN_DAY_MS);
  assert.equal(humusState.plots[0]!.stage, 'humus');
  assert.equal(getCategoryWiltLabel(humusState.plots[1]!), 'Tan vào hư không');
});
