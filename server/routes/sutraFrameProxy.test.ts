import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {
  buildProxiedCss,
  buildProxiedHtml,
  buildSutraBridgeScript,
  resolveSutraFrameProxyPath,
  SUTRA_FRAME_PROXY_PREFIX,
} from './sutraFrameProxy.ts';

function extractBridgeCode(): string {
  const html = buildSutraBridgeScript();
  return html.replace(/^<script>/, '').replace(/<\/script>$/, '');
}

function createBridgeSandbox(mediaElements: unknown[] = []) {
  const parentMessages: unknown[] = [];
  const messageHandlers: Array<(ev: unknown) => void> = [];

  class FakeMediaElement {
    paused = true;
    ended = false;
    muted = false;
    volume = 1;
    currentTime = 0;
    readyState = 4;
    networkState = 1;
    error: unknown = null;
    src = '';
    currentSrc = '';
    listeners: Record<string, Array<() => void>> = {};

    addEventListener(type: string, fn: () => void) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(fn);
    }
    removeEventListener(type: string, fn: () => void) {
      if (!this.listeners[type]) return;
      this.listeners[type] = this.listeners[type].filter((f) => f !== fn);
    }
    emit(type: string) {
      for (const fn of this.listeners[type] ?? []) fn();
    }
    load() {}
    pause() {
      this.paused = true;
      this.emit('pause');
    }
    play() {
      this.paused = false;
      this.emit('playing');
      return Promise.resolve();
    }
  }

  const fakeParent = {
    postMessage: (msg: unknown) => {
      parentMessages.push(msg);
    },
  };

  const recordedSelectors: string[] = [];

  class FakeElement {
    tagName = 'SCRIPT';
    attrs: Record<string, string> = {};
    constructor(tagName = 'SCRIPT') {
      this.tagName = tagName;
    }
    setAttribute(name: string, value: string) {
      this.attrs[name.toLowerCase()] = String(value);
    }
    getAttribute(name: string): string | null {
      return this.attrs[name.toLowerCase()] ?? null;
    }
    querySelector() {
      return null;
    }
    querySelectorAll() {
      return [];
    }
  }

  class FakeDocument {
    currentScript: unknown = null;
    readyState = 'complete';
    addEventListener() {}
    querySelector(sel: string) {
      recordedSelectors.push(sel);
      return null;
    }
    querySelectorAll(sel: string) {
      recordedSelectors.push(sel);
      if (sel.includes('audio,video')) return mediaElements;
      return [];
    }
  }

  const fakeDocument = new FakeDocument();

  const sandbox: Record<string, unknown> = {
    Set,
    WeakSet,
    Object,
    String,
    Array,
    Boolean,
    Promise,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Date,
    isFinite,
    HTMLMediaElement: FakeMediaElement,
    HTMLScriptElement: { prototype: {} },
    HTMLLinkElement: { prototype: {} },
    HTMLImageElement: { prototype: {} },
    HTMLSourceElement: { prototype: {} },
    Element: FakeElement,
    Document: FakeDocument,
    document: fakeDocument,
    navigator: {},
    history: { state: null, replaceState: () => {} },
    location: {
      origin: 'https://antam.local',
      pathname: `${SUTRA_FRAME_PROXY_PREFIX}/nghe`,
      search: '',
      hash: '',
    },
  };

  const win: Record<string, unknown> = {
    ...sandbox,
    parent: fakeParent,
    addEventListener: (type: string, handler: (ev: unknown) => void) => {
      if (type === 'message') messageHandlers.push(handler);
    },
  };
  sandbox.window = win;

  vm.runInNewContext(extractBridgeCode(), sandbox);
  const bridge = (win.__antamSutraBridge ?? (sandbox.window as Record<string, unknown>).__antamSutraBridge) as {
    pause: () => boolean;
    resume: () => boolean;
  };

  return {
    bridge,
    parentMessages,
    FakeMediaElement,
    FakeElement,
    fakeDocument,
    recordedSelectors,
    dispatchMessage: (data: unknown) => {
      for (const h of messageHandlers) {
        h({ origin: 'https://antam.local', data });
      }
    },
  };
}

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

test('bridge script pauses, resumes, replays ended tracks, and deduplicates immediate postMessage resume', async () => {
  const mediaList: Array<{
    paused: boolean;
    ended: boolean;
    muted: boolean;
    volume: number;
    currentTime: number;
    readyState: number;
    networkState: number;
    error: unknown;
    src: string;
    currentSrc: string;
    addEventListener: (t: string, fn: () => void) => void;
    removeEventListener: (t: string, fn: () => void) => void;
    emit: (t: string) => void;
    load: () => void;
    pause: () => void;
    play: () => Promise<void>;
  }> = [];

  const env = createBridgeSandbox(mediaList);
  const el = new env.FakeMediaElement();
  el.src = 'https://audio.nhuvaytoinghe.vn/mienbac/dn/dn1.mp3';
  el.currentSrc = el.src;
  el.paused = false;
  el.currentTime = 120;
  mediaList.push(el);

  assert.equal(env.bridge.pause(), true);
  assert.equal(el.paused, true);

  let playCount = 0;
  const origPlay = el.play.bind(el);
  el.play = () => {
    playCount += 1;
    return origPlay();
  };

  assert.equal(env.bridge.resume(), true);
  env.dispatchMessage({ type: 'antam:sutra-resume' });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(playCount, 1);
  assert.equal(el.paused, false);

  // Ended track should reset to 0 and replay
  el.paused = true;
  el.ended = true;
  el.currentTime = 999;
  el.emit('ended');
  await new Promise((r) => setTimeout(r, 140));
  assert.equal(env.bridge.resume(), true);
  assert.equal(el.currentTime, 0);
  assert.equal(el.paused, false);
});

test('bridge script retries transient AbortError and reports NotAllowedError back to parent', async () => {
  const mediaList: unknown[] = [];
  const env = createBridgeSandbox(mediaList);
  const el = new env.FakeMediaElement();
  el.src = 'https://audio.nhuvaytoinghe.vn/miennam/dn/dn1.mp3';
  el.currentSrc = el.src;
  el.paused = true;
  mediaList.push(el);

  // 1) Transient AbortError followed by success
  let attempt = 0;
  el.play = () => {
    attempt += 1;
    if (attempt === 1) {
      const err = new Error('interrupted');
      err.name = 'AbortError';
      return Promise.reject(err);
    }
    el.paused = false;
    el.emit('playing');
    return Promise.resolve();
  };

  assert.equal(env.bridge.resume(), true);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(attempt, 2);
  assert.equal(el.paused, false);
  assert.ok(
    env.parentMessages.some(
      (m) =>
        typeof m === 'object' &&
        m !== null &&
        (m as { state?: string; ok?: boolean }).state === 'playing' &&
        (m as { ok?: boolean }).ok === true
    )
  );

  // 2) NotAllowedError notifies parent instead of failing silently
  env.parentMessages.length = 0;
  el.paused = true;
  el.play = () => {
    const err = new Error('gesture required');
    err.name = 'NotAllowedError';
    return Promise.reject(err);
  };
  await new Promise((r) => setTimeout(r, 140));
  env.bridge.resume();
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(
    env.parentMessages.some(
      (m) =>
        typeof m === 'object' &&
        m !== null &&
        (m as { state?: string; ok?: boolean; reason?: string }).ok === false &&
        (m as { reason?: string }).reason === 'NotAllowedError'
    )
  );
});

test('bridge script strips proxy prefix on getAttribute for Turbopack chunks and expands querySelectorAll selectors', () => {
  const env = createBridgeSandbox([]);

  const scriptEl = new env.FakeElement('SCRIPT');
  scriptEl.setAttribute('src', '/_next/static/chunks/310vm2bl3xxpt.js');
  // Underlying attribute is proxied for network fetching, while getAttribute returns upstream path for Turbopack
  assert.equal(
    scriptEl.attrs.src,
    `${SUTRA_FRAME_PROXY_PREFIX}/_next/static/chunks/310vm2bl3xxpt.js`
  );
  assert.equal(scriptEl.getAttribute('src'), '/_next/static/chunks/310vm2bl3xxpt.js');

  const anchorEl = new env.FakeElement('A');
  anchorEl.attrs.href = `${SUTRA_FRAME_PROXY_PREFIX}/nghe`;
  assert.equal(anchorEl.getAttribute('href'), `${SUTRA_FRAME_PROXY_PREFIX}/nghe`);

  env.recordedSelectors.length = 0;
  env.fakeDocument.querySelectorAll(
    'script[src="/_next/static/chunks/310vm2bl3xxpt.js"],script[src^="/_next/static/chunks/310vm2bl3xxpt.js?"]'
  );
  assert.equal(env.recordedSelectors.length, 1);
  assert.match(
    env.recordedSelectors[0],
    /script\[src="\/api\/sutra-frame\/nhuvaytoinghe\/_next\/static\/chunks\/310vm2bl3xxpt\.js"\]/
  );
});
