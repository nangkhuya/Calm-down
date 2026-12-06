import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveWebpTargetPath,
  rewriteCodeImageRefsToWebp,
  shouldKeepPngAsset,
} from './imageWebpOptimizer.ts';

test('shouldKeepPngAsset protects PWA manifest and Apple Touch PNG icons', () => {
  assert.equal(shouldKeepPngAsset('public/pwa-192x192.png'), true);
  assert.equal(shouldKeepPngAsset('public/pwa-512x512.png'), true);
  assert.equal(shouldKeepPngAsset('public/pwa-maskable-512x512.png'), true);
  assert.equal(shouldKeepPngAsset('public/apple-touch-icon.png'), true);
  assert.equal(shouldKeepPngAsset('public/customer.png'), false);
  assert.equal(shouldKeepPngAsset('public/assets/monks/monk-morning.png'), false);
  assert.equal(shouldKeepPngAsset('src/assets/images/sanctuary_rain_veranda.jpg'), false);
});

test('resolveWebpTargetPath replaces raster extension with .webp cleanly', () => {
  assert.equal(
    resolveWebpTargetPath('public/assets/monks/monk-morning.png'),
    'public/assets/monks/monk-morning.webp'
  );
  assert.equal(
    resolveWebpTargetPath('src/assets/images/sanctuary_tea_room.jpg'),
    'src/assets/images/sanctuary_tea_room.webp'
  );
});

test('rewriteCodeImageRefsToWebp updates root-relative and bare asset paths without touching external URLs', () => {
  const sample = `
    export const A = '/assets/icons/koi.png';
    export const B = 'assets/icons/tea.png';
    export const C = '/src/assets/images/sanctuary_rain_veranda_1795995823520.jpg';
    export const EXT = 'https://cdn.example.com/cover.jpg';
  `;
  const { nextContent, changed } = rewriteCodeImageRefsToWebp(sample, [
    ['/assets/icons/koi.png', '/assets/icons/koi.webp'],
    ['/assets/icons/tea.png', '/assets/icons/tea.webp'],
    [
      '/src/assets/images/sanctuary_rain_veranda_1795995823520.jpg',
      '/src/assets/images/sanctuary_rain_veranda_1795995823520.webp',
    ],
  ]);

  assert.equal(changed, true);
  assert.match(nextContent, /'\/assets\/icons\/koi\.webp'/);
  assert.match(nextContent, /'assets\/icons\/tea\.webp'/);
  assert.match(nextContent, /'\/src\/assets\/images\/sanctuary_rain_veranda_1795995823520\.webp'/);
  assert.match(nextContent, /'https:\/\/cdn\.example\.com\/cover\.jpg'/);
});
