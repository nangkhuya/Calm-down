import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY_PARTS_32 } from './bodyContemplationData.ts';
import {
  computeContemplationProgress,
  computeLayerOpacities,
  createInitialBodyContemplationState,
  filterBodyPartsByGroup,
  getElementCounts,
  getNearestAnatomyLayer,
  getOrderedBodyParts,
  markPartContemplated,
  sanitizeBodyContemplationState,
  toggleContemplatedPart,
} from './bodyContemplationEngine.ts';

test('dataset contains all 32 unique canonical parts with 20 earth + 12 water elements', () => {
  assert.equal(BODY_PARTS_32.length, 32);
  const ids = BODY_PARTS_32.map((p) => p.id);
  assert.deepEqual(
    ids,
    Array.from({ length: 32 }, (_, i) => i + 1)
  );

  const counts = getElementCounts(BODY_PARTS_32);
  assert.equal(counts.earth, 20);
  assert.equal(counts.water, 12);
  assert.equal(counts.total, 32);

  // Verify exact group boundaries requested by user
  assert.equal(filterBodyPartsByGroup(BODY_PARTS_32, 'surface-frame').length, 10);
  assert.equal(filterBodyPartsByGroup(BODY_PARTS_32, 'organs-digestive').length, 9);
  assert.equal(filterBodyPartsByGroup(BODY_PARTS_32, 'fluids').length, 12);
  assert.equal(filterBodyPartsByGroup(BODY_PARTS_32, 'brain').length, 1);
  assert.equal(BODY_PARTS_32[31].pali, 'matthaluṅgaṃ');
});

test('head-to-toe and outside-to-inside ranks are exact bijections over 1..32', () => {
  const expected = Array.from({ length: 32 }, (_, i) => i + 1);
  const htRanks = BODY_PARTS_32.map((p) => p.headToToeRank).sort((a, b) => a - b);
  const oiRanks = BODY_PARTS_32.map((p) => p.outsideToInsideRank).sort((a, b) => a - b);
  assert.deepEqual(htRanks, expected);
  assert.deepEqual(oiRanks, expected);

  const headFirst = getOrderedBodyParts('head-to-toe');
  assert.equal(headFirst[0].id, 1); // Tóc at crown
  assert.equal(headFirst[1].id, 32); // Óc inside skull
  assert.equal(headFirst[31].id, 3); // Móng at tips

  const outerFirst = getOrderedBodyParts('outside-to-inside');
  assert.equal(outerFirst[0].id, 1); // Tóc outermost
  assert.equal(outerFirst.length, 32);

  const desc = getOrderedBodyParts('canonical-desc');
  assert.equal(desc[0].id, 32);
  assert.equal(desc[31].id, 1);

  const taca = getOrderedBodyParts('taca-pancaka');
  assert.deepEqual(
    taca.map((p) => p.id),
    [1, 2, 3, 4, 5]
  );
});

test('all SVG anchor coordinates sit safely inside the 380x680 viewBox', () => {
  for (const part of BODY_PARTS_32) {
    assert.ok(part.anchorX >= 40 && part.anchorX <= 340, `anchorX out of bounds for #${part.id}`);
    assert.ok(part.anchorY >= 24 && part.anchorY <= 655, `anchorY out of bounds for #${part.id}`);
    assert.ok(part.pali.length > 0 && part.english.length > 0 && part.cue.length > 0);
  }
});

test('computeLayerOpacities smoothly peels from surface to fluids and lifts focused layer', () => {
  const surface = computeLayerOpacities(0);
  assert.equal(surface.surface, 1);
  assert.ok(surface.organs < 0.1);

  const muscle = computeLayerOpacities(25);
  assert.ok(muscle.muscle > 0.9);

  const skel = computeLayerOpacities(50);
  assert.ok(skel.skeleton >= 0.95);

  const organs = computeLayerOpacities(75);
  assert.ok(organs.organs >= 0.95);

  const fluids = computeLayerOpacities(100);
  assert.ok(fluids.fluids >= 0.95);

  const boosted = computeLayerOpacities(0, { focusedLayer: 'organs' });
  assert.ok(boosted.organs >= 0.88);

  const composite = computeLayerOpacities(0, { compositeAll: true });
  assert.ok(composite.organs > 0.7 && composite.fluids > 0.6 && composite.skeleton > 0.5);

  assert.equal(getNearestAnatomyLayer(0).id, 'surface');
  assert.equal(getNearestAnatomyLayer(26).id, 'muscle');
  assert.equal(getNearestAnatomyLayer(52).id, 'skeleton');
  assert.equal(getNearestAnatomyLayer(74).id, 'organs');
  assert.equal(getNearestAnatomyLayer(96).id, 'fluids');
});

test('toggle, mark, round completion, progress, and sanitization behave safely', () => {
  let state = createInitialBodyContemplationState();
  state = toggleContemplatedPart(state, 1, 1000);
  assert.deepEqual(state.contemplatedIds, [1]);
  state = toggleContemplatedPart(state, 1, 2000);
  assert.deepEqual(state.contemplatedIds, []);

  // Complete full 32-part round via markPartContemplated
  let completedFlag = false;
  for (let id = 1; id <= 32; id += 1) {
    const res = markPartContemplated(state, id, 3000 + id);
    state = res.state;
    if (id < 32) assert.equal(res.justCompletedFullRound, false);
    else completedFlag = res.justCompletedFullRound;
  }
  assert.equal(completedFlag, true);
  assert.equal(state.completedRounds, 1);
  assert.deepEqual(computeContemplationProgress(state.contemplatedIds), {
    done: 32,
    total: 32,
    percent: 100,
  });

  // Malformed storage recovery
  const recovered = sanitizeBodyContemplationState({
    contemplatedIds: [1, 1, 0, 33, 'x', 5, 32],
    completedRounds: -4,
    scanOrder: 'invalid',
    paceSeconds: 99,
    bellEnabled: false,
    bareNoting: true,
  });
  assert.deepEqual(recovered.contemplatedIds, [1, 5, 32]);
  assert.equal(recovered.completedRounds, 0);
  assert.equal(recovered.scanOrder, 'canonical-asc');
  assert.equal(recovered.paceSeconds, 10);
  assert.equal(recovered.bellEnabled, false);
  assert.equal(recovered.bareNoting, true);

  // Legacy v1 default migrates cleanly to canonical 1->32 while preserving progress
  const migrated = sanitizeBodyContemplationState({
    schemaVersion: 1,
    contemplatedIds: [1, 2, 3],
    scanOrder: 'head-to-toe',
  });
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.scanOrder, 'canonical-asc');
  assert.deepEqual(migrated.contemplatedIds, [1, 2, 3]);
});
