import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeResumeIframeState,
  computeResumeOutcome,
  controlIframeMedia,
  isSameOriginProxyErrorDocument,
  resolveClientSutraProxyUrl,
  resolveEffectiveIframeUrl,
  resolveVerifiedProxyFrameUrl,
  shouldKeepIframeMounted,
  supportsSameOriginMediaBridge,
  SUTRA_FRAME_PROXY_PREFIX,
} from './oneSutraPauseUtils.ts';

test('resolveClientSutraProxyUrl maps nhuvaytoinghe HTTPS URLs to same-origin proxy path', () => {
  assert.equal(
    resolveClientSutraProxyUrl('https://www.nhuvaytoinghe.vn/nghe'),
    `${SUTRA_FRAME_PROXY_PREFIX}/nghe`
  );
  assert.equal(
    resolveClientSutraProxyUrl('https://nhuvaytoinghe.vn/sutta/mn10?lang=vi'),
    `${SUTRA_FRAME_PROXY_PREFIX}/sutta/mn10?lang=vi`
  );
  assert.equal(resolveClientSutraProxyUrl('https://example.com/nghe'), null);
});

test('resolveEffectiveIframeUrl uses same-origin proxy only when valid proxy prefix is provided', () => {
  const canonical = 'https://www.nhuvaytoinghe.vn/nghe';
  assert.equal(resolveEffectiveIframeUrl(canonical, null), canonical);
  assert.equal(resolveEffectiveIframeUrl(canonical, 'https://evil.example/foo'), canonical);
  assert.equal(
    resolveEffectiveIframeUrl(canonical, `${SUTRA_FRAME_PROXY_PREFIX}/nghe`),
    `${SUTRA_FRAME_PROXY_PREFIX}/nghe`
  );
  assert.equal(supportsSameOriginMediaBridge(`${SUTRA_FRAME_PROXY_PREFIX}/nghe`), true);
  assert.equal(supportsSameOriginMediaBridge(canonical), false);
});

test('shouldKeepIframeMounted keeps bridged and read-mode iframes mounted when paused', () => {
  assert.equal(
    shouldKeepIframeMounted({
      embedCheckState: 'ready',
      iframeError: false,
      isPaused: true,
      supportsLiveMediaPause: true,
    }),
    true
  );

  assert.equal(
    shouldKeepIframeMounted({
      embedCheckState: 'ready',
      iframeError: false,
      isPaused: true,
      supportsLiveMediaPause: false,
      mode: 'read',
    }),
    true
  );

  assert.equal(
    shouldKeepIframeMounted({
      embedCheckState: 'ready',
      iframeError: false,
      isPaused: true,
      supportsLiveMediaPause: false,
      mode: 'listen',
    }),
    false
  );

  assert.equal(
    shouldKeepIframeMounted({
      embedCheckState: 'ready',
      iframeError: false,
      isPaused: true,
      supportsLiveMediaPause: false,
    }),
    false
  );

  assert.equal(
    shouldKeepIframeMounted({
      embedCheckState: 'ready',
      iframeError: false,
      isPaused: false,
      supportsLiveMediaPause: false,
    }),
    true
  );

  assert.equal(
    shouldKeepIframeMounted({
      embedCheckState: 'checking',
      iframeError: false,
      isPaused: false,
      supportsLiveMediaPause: true,
    }),
    false
  );
});

test('computeResumeIframeState avoids resetting iframeLoaded when resuming a mounted iframe', () => {
  assert.deepEqual(
    computeResumeIframeState({
      supportsLiveMediaPause: true,
      wasMountedWhenPaused: true,
      currentIframeLoaded: true,
    }),
    { resetIframeLoaded: false, resetIframeError: false }
  );

  assert.deepEqual(
    computeResumeIframeState({
      supportsLiveMediaPause: false,
      wasMountedWhenPaused: true,
      currentIframeLoaded: true,
    }),
    { resetIframeLoaded: false, resetIframeError: false }
  );

  assert.deepEqual(
    computeResumeIframeState({
      supportsLiveMediaPause: false,
      wasMountedWhenPaused: false,
      currentIframeLoaded: true,
    }),
    { resetIframeLoaded: true, resetIframeError: true }
  );
});

test('computeResumeOutcome handles bridged, pending-load, no-media, and cross-origin listen resumes', () => {
  assert.deepEqual(
    computeResumeOutcome({
      supportsLiveMediaPause: true,
      mode: 'listen',
      isMinimized: true,
      bridgeInvoked: true,
      iframeLoaded: true,
    }),
    {
      shouldAutoExpand: false,
      nextPausedState: false,
      awaitPlaybackConfirm: true,
      pendingResumeOnLoad: false,
    }
  );

  assert.deepEqual(
    computeResumeOutcome({
      supportsLiveMediaPause: true,
      mode: 'listen',
      isMinimized: true,
      bridgeInvoked: false,
      iframeLoaded: true,
    }),
    {
      shouldAutoExpand: true,
      nextPausedState: true,
      awaitPlaybackConfirm: false,
      pendingResumeOnLoad: false,
      reason: 'no_media',
    }
  );

  assert.deepEqual(
    computeResumeOutcome({
      supportsLiveMediaPause: true,
      mode: 'listen',
      isMinimized: true,
      bridgeInvoked: false,
      iframeLoaded: false,
    }),
    {
      shouldAutoExpand: false,
      nextPausedState: false,
      awaitPlaybackConfirm: true,
      pendingResumeOnLoad: true,
    }
  );

  assert.deepEqual(
    computeResumeOutcome({
      supportsLiveMediaPause: false,
      mode: 'listen',
      isMinimized: true,
      bridgeInvoked: false,
      iframeLoaded: false,
    }),
    {
      shouldAutoExpand: true,
      nextPausedState: false,
      awaitPlaybackConfirm: false,
      pendingResumeOnLoad: false,
      reason: 'cross_origin_listen',
    }
  );

  assert.deepEqual(
    computeResumeOutcome({
      supportsLiveMediaPause: false,
      mode: 'read',
      isMinimized: true,
      bridgeInvoked: false,
      iframeLoaded: true,
    }),
    {
      shouldAutoExpand: false,
      nextPausedState: false,
      awaitPlaybackConfirm: false,
      pendingResumeOnLoad: false,
    }
  );
});

test('controlIframeMedia invokes synchronous bridge pause/resume, respects false return, and replays ended media', () => {
  const calls: string[] = [];
  const posted: unknown[] = [];
  const fakeIframe = {
    contentWindow: {
      __antamSutraBridge: {
        pause: () => calls.push('bridge:pause'),
        resume: () => {
          calls.push('bridge:resume');
        },
      },
      postMessage: (msg: unknown) => posted.push(msg),
    },
  } as unknown as HTMLIFrameElement;

  assert.equal(controlIframeMedia(fakeIframe, 'pause'), true);
  assert.equal(controlIframeMedia(fakeIframe, 'resume'), true);
  assert.deepEqual(calls, ['bridge:pause', 'bridge:resume']);
  assert.deepEqual(posted, [
    { type: 'antam:sutra-pause' },
    { type: 'antam:sutra-resume' },
  ]);

  const noMediaIframe = {
    contentWindow: {
      __antamSutraBridge: {
        pause: () => true,
        resume: () => false,
      },
      postMessage: () => {},
    },
  } as unknown as HTMLIFrameElement;
  assert.equal(controlIframeMedia(noMediaIframe, 'resume'), false);

  let playCalls = 0;
  const fakeEndedMedia = {
    paused: true,
    ended: true,
    currentTime: 42,
    muted: true,
    src: 'https://audio.nhuvaytoinghe.vn/track.mp3',
    dataset: { antamPausedByHost: '1' },
    play: () => {
      playCalls += 1;
      return Promise.resolve();
    },
  };
  const docFallbackIframe = {
    contentWindow: { postMessage: () => {} },
    contentDocument: {
      querySelectorAll: () => [fakeEndedMedia],
    },
  } as unknown as HTMLIFrameElement;
  assert.equal(controlIframeMedia(docFallbackIframe, 'resume'), true);
  assert.equal(fakeEndedMedia.currentTime, 0);
  assert.equal(fakeEndedMedia.muted, false);
  assert.equal(playCalls, 1);
});

test('resolveVerifiedProxyFrameUrl returns proxy path only when explicitly verified by backend', () => {
  assert.equal(resolveVerifiedProxyFrameUrl(null), null);
  assert.equal(resolveVerifiedProxyFrameUrl({ embeddable: 'unknown' }), null);
  assert.equal(resolveVerifiedProxyFrameUrl({ embeddable: false, frameUrl: `${SUTRA_FRAME_PROXY_PREFIX}/` }), null);
  assert.equal(resolveVerifiedProxyFrameUrl({ embeddable: true, frameUrl: 'https://evil.example/' }), null);
  assert.equal(
    resolveVerifiedProxyFrameUrl({ embeddable: true, frameUrl: `${SUTRA_FRAME_PROXY_PREFIX}/` }),
    `${SUTRA_FRAME_PROXY_PREFIX}/`
  );
});

test('isSameOriginProxyErrorDocument detects Vercel 404, proxy errors, and app-shell fallbacks', () => {
  assert.equal(isSameOriginProxyErrorDocument(null), false);
  assert.equal(
    isSameOriginProxyErrorDocument({
      title: '404: This page could not be found.',
      body: { innerText: "This page doesn't exist\n404 NOT_FOUND\nhkg1::wjqsb" },
      getElementById: () => null,
    } as unknown as Document),
    true
  );
  assert.equal(
    isSameOriginProxyErrorDocument({
      title: 'AN TÂM — Một khoảng lặng dành cho tâm trí',
      body: { innerText: 'AN TÂM' },
      getElementById: (id: string) => (id === 'root' ? {} : null),
    } as unknown as Document),
    true
  );
  assert.equal(
    isSameOriginProxyErrorDocument({
      title: 'Như Vậy Tôi Nghe — Thư viện Kinh điển',
      body: { innerText: 'Kinh Trung Bộ · Đọc và nghe kinh' },
      getElementById: () => null,
    } as unknown as Document),
    false
  );
});
