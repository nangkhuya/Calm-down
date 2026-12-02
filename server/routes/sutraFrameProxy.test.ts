import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProxiedCss,
  buildProxiedHtml,
  resolveSutraFrameProxyPath,
  SUTRA_FRAME_PROXY_PREFIX,
} from './sutraFrameProxy.ts';

test('resolveSutraFrameProxyPath restricts proxy strictly to nhuvaytoinghe.vn HTTPS URLs', () => {
  assert.equal(
    resolveSutraFrameProxyPath('https://www.nhuvaytoinghe.vn/nghe'),
    `${SUTRA_FRAME_PROXY_PREFIX}/nghe`
  );
  assert.equal(
    resolveSutraFrameProxyPath('https://nhuvaytoinghe.vn/'),
    `${SUTRA_FRAME_PROXY_PREFIX}/`
  );
  assert.equal(resolveSutraFrameProxyPath('https://audio.nhuvaytoinghe.vn/a.mp3'), null);
  assert.equal(resolveSutraFrameProxyPath('https://example.com/nghe'), null);
  assert.equal(resolveSutraFrameProxyPath('javascript:alert(1)'), null);
});

test('buildProxiedHtml rewrites asset paths, preserves <a href>, and injects self-removing media bridge', () => {
  const input =
    '<!DOCTYPE html><html><head><link rel="stylesheet" href="/_next/static/css/app.css"/><script src="/_next/static/chunks/main.js"></script></head><body><a href="/nghe">Nghe</a><img src="/img/lotus.png"/></body></html>';
  const output = buildProxiedHtml(input);

  assert.match(output, /<head><script>\(function\(\)\{/);
  assert.match(output, /window\.__antamSutraBridge=bridge/);
  assert.match(output, /href="\/api\/sutra-frame\/nhuvaytoinghe\/_next\/static\/css\/app\.css"/);
  assert.match(output, /src="\/api\/sutra-frame\/nhuvaytoinghe\/_next\/static\/chunks\/main\.js"/);
  assert.match(output, /src="\/api\/sutra-frame\/nhuvaytoinghe\/img\/lotus\.png"/);
  assert.match(output, /<a href="\/nghe">Nghe<\/a>/);
});

test('buildProxiedCss rewrites root-relative CSS url(/...) while keeping data/relative URLs', () => {
  const css =
    'body{background:url(/img/sky.png)}@font-face{src:url(../media/font.woff2)}.icon{background:url("data:image/svg+xml,...")}';
  const out = buildProxiedCss(css);

  assert.match(out, /url\(\/api\/sutra-frame\/nhuvaytoinghe\/img\/sky\.png\)/);
  assert.match(out, /url\(\.\.\/media\/font\.woff2\)/);
  assert.match(out, /url\("data:image\/svg\+xml,\.\.\."\)/);
});
