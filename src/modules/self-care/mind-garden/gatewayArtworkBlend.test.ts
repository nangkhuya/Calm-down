import test from 'node:test';
import assert from 'node:assert/strict';
import { blendGatewayPixel, evaluateArchPortalGeometry } from './gatewayArtworkBlend.ts';

test('outer grey background and corner watermark dissolve to transparent across all themes', () => {
  const themes = ['light', 'fresh', 'dark'] as const;
  const outerSamples = [
    { u: 0.05, v: 0.05, rgb: [234, 235, 230] as const },
    { u: 0.5, v: 0.05, rgb: [245, 245, 237] as const },
    { u: 0.95, v: 0.05, rgb: [226, 227, 221] as const },
    { u: 0.06, v: 0.45, rgb: [218, 219, 214] as const },
    { u: 0.94, v: 0.55, rgb: [183, 188, 184] as const },
    { u: 0.9, v: 0.96, rgb: [215, 216, 210] as const },
    { u: 0.5, v: 0.94, rgb: [219, 220, 214] as const },
  ];

  for (const theme of themes) {
    for (const sample of outerSamples) {
      const out = blendGatewayPixel(
        sample.rgb[0],
        sample.rgb[1],
        sample.rgb[2],
        255,
        sample.u,
        sample.v,
        theme
      );
      assert.equal(
        out.a,
        0,
        `Expected transparent outer pixel at (${sample.u}, ${sample.v}) in ${theme} theme, got alpha=${out.a}`
      );
    }
  }
});

test('green foliage preserves full opacity and natural green hue in every theme', () => {
  const themes = ['light', 'fresh', 'dark'] as const;
  for (const theme of themes) {
    const brightLeaf = blendGatewayPixel(155, 192, 97, 255, 0.66, 0.19, theme);
    const deepLeaf = blendGatewayPixel(77, 130, 52, 255, 0.56, 0.28, theme);

    assert.ok(brightLeaf.a >= 245, `Bright leaf alpha should remain opaque in ${theme}`);
    assert.ok(deepLeaf.a >= 245, `Deep leaf alpha should remain opaque in ${theme}`);
    assert.ok(brightLeaf.g > brightLeaf.r && brightLeaf.g > brightLeaf.b);
    assert.ok(deepLeaf.g > deepLeaf.r && deepLeaf.g > deepLeaf.b);
  }
});

test('archway portal stays luminous in light/fresh and softly moonlit in dark theme', () => {
  assert.ok(evaluateArchPortalGeometry(0.39, 0.56) > 0.9);
  assert.equal(evaluateArchPortalGeometry(0.1, 0.1), 0);

  const lightPortal = blendGatewayPixel(254, 254, 252, 255, 0.39, 0.56, 'light');
  const freshPortal = blendGatewayPixel(254, 254, 252, 255, 0.39, 0.56, 'fresh');
  const darkPortal = blendGatewayPixel(254, 254, 252, 255, 0.39, 0.56, 'dark');

  assert.ok(lightPortal.a > 200 && lightPortal.r >= lightPortal.b);
  assert.ok(freshPortal.a > 200 && freshPortal.b >= freshPortal.r);
  assert.ok(darkPortal.a >= 100 && darkPortal.a <= 170);
  assert.ok(darkPortal.r < 225, 'Dark portal should avoid glaring pure white');
});

test('dark theme softens bright sunlit stone faces without dimming crevices away', () => {
  const darkMidStone = blendGatewayPixel(142, 148, 136, 255, 0.58, 0.52, 'dark');
  const darkLeftHighlight = blendGatewayPixel(248, 248, 246, 255, 0.23, 0.65, 'dark');

  assert.ok(darkMidStone.a >= 240);
  assert.ok(darkLeftHighlight.a >= 240);
  assert.ok(darkLeftHighlight.r < 150, 'Moonlit stone highlight should stay restful in dark mode');
});
