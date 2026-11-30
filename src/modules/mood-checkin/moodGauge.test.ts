import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampIntensity,
  getDefaultIntensityForMood,
  getIntensityMeta,
  intensityToAngle,
  pointerToIntensity,
} from './moodGauge.ts';

describe('moodGauge pure utilities', () => {
  it('clamps intensity cleanly within 0..5', () => {
    assert.equal(clampIntensity(-3), 0);
    assert.equal(clampIntensity(0), 0);
    assert.equal(clampIntensity(2.6), 3);
    assert.equal(clampIntensity(9), 5);
    assert.equal(clampIntensity(Number.NaN), 0);
  });

  it('maps intensity 0..5 to -90..+90 semicircular angles', () => {
    assert.equal(intensityToAngle(0), -90);
    assert.equal(intensityToAngle(2.5), 18); // rounds to 3 -> 18deg
    assert.equal(intensityToAngle(5), 90);
    assert.equal(intensityToAngle(1), -54);
  });

  it('maps pointer offsets on upper semicircle to nearest 0..5 tick', () => {
    assert.equal(pointerToIntensity(-100, 0), 0);
    assert.equal(pointerToIntensity(-80, -40), 1);
    assert.equal(pointerToIntensity(0, -100), 3);
    assert.equal(pointerToIntensity(80, -40), 4);
    assert.equal(pointerToIntensity(100, 0), 5);
    assert.equal(pointerToIntensity(-50, 40), 0);
    assert.equal(pointerToIntensity(50, 40), 5);
  });

  it('assigns gentle default intensity 1 for khong_ro and 3 for clear emotions', () => {
    assert.equal(getDefaultIntensityForMood('khong_ro'), 1);
    assert.equal(getDefaultIntensityForMood('binh_an'), 3);
    assert.equal(getDefaultIntensityForMood('cang_thang'), 3);
  });

  it('returns Vietnamese semantic labels for each level 0..5', () => {
    assert.equal(getIntensityMeta(0).label, 'Khẽ thoáng qua / Chưa rõ');
    assert.equal(getIntensityMeta(1).label, 'Rất nhẹ');
    assert.equal(getIntensityMeta(2).label, 'Nhẹ');
    assert.equal(getIntensityMeta(3).label, 'Vừa phải');
    assert.equal(getIntensityMeta(4).label, 'Khá rõ');
    assert.equal(getIntensityMeta(5).label, 'Rất mạnh');
  });
});
