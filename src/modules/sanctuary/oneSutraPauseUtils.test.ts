import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeResumeIframeState,
  controlIframeMedia,
  resolveEffectiveIframeUrl,
  shouldKeepIframeMounted,
  supportsSameOriginMediaBridge,
  SUTRA_FRAME_PROXY_PREFIX,
} from './oneSutraPauseUtils.ts';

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

test('shouldKeepIframeMounted keeps same-origin bridged iframe mounted when paused', () => {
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

test('computeResumeIframeState avoids resetting iframeLoaded when resuming a mounted bridged iframe', () => {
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
      wasMountedWhenPaused: false,
      currentIframeLoaded: true,
    }),
    { resetIframeLoaded: true, resetIframeError: true }
  );
});

test('controlIframeMedia invokes synchronous bridge pause/resume and posts fallback message', () => {
  const calls: string[] = [];
  const posted: unknown[] = [];
  const fakeIframe = {
    contentWindow: {
      __antamSutraBridge: {
        pause: () => calls.push('bridge:pause'),
        resume: () => calls.push('bridge:resume'),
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
});
