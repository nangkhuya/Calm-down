import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeRightDockOffsets,
  FLOATING_EDGE_STACK_GAP_PX,
  shouldShowFloatingCorner,
} from './floatingEdgeDockUtils.ts';

test('shouldShowFloatingCorner shows only on Home (/) when app is active and unlocked', () => {
  assert.equal(
    shouldShowFloatingCorner({
      pathname: '/',
      isLocked: false,
      isWelcomeVisible: false,
      isWidgetScreen: false,
    }),
    true
  );
  for (const nonHomePath of [
    '/care',
    '/care/',
    '/practice',
    '/sanctuary',
    '/companion',
    '/companion/stabilize',
    '/reminders',
    '/privacy',
  ]) {
    assert.equal(
      shouldShowFloatingCorner({
        pathname: nonHomePath,
        isLocked: false,
        isWelcomeVisible: false,
        isWidgetScreen: false,
      }),
      false,
      `Expected false for ${nonHomePath}`
    );
  }
  assert.equal(
    shouldShowFloatingCorner({
      pathname: '/',
      isLocked: true,
      isWelcomeVisible: false,
      isWidgetScreen: false,
    }),
    false
  );
  assert.equal(
    shouldShowFloatingCorner({
      pathname: '/',
      isLocked: false,
      isWelcomeVisible: true,
      isWidgetScreen: false,
    }),
    false
  );
  assert.equal(
    shouldShowFloatingCorner({
      pathname: '/',
      isLocked: false,
      isWelcomeVisible: false,
      isWidgetScreen: true,
    }),
    false
  );
});

test('computeRightDockOffsets stacks 1 trang kinh cleanly above SOS without overlap', () => {
  const desktopTucked = computeRightDockOffsets({
    sosActive: true,
    sosExpanded: false,
    sutraActive: true,
    sutraTucked: true,
    isKoiPondScreen: false,
    isDesktop: true,
  });
  assert.equal(desktopTucked.sosBottomPx, 24);
  assert.equal(desktopTucked.sutraBottomPx, 24 + 44 + FLOATING_EDGE_STACK_GAP_PX);

  const mobileExpandedSos = computeRightDockOffsets({
    sosActive: true,
    sosExpanded: true,
    sutraActive: true,
    sutraTucked: false,
    isKoiPondScreen: false,
    isDesktop: false,
  });
  assert.equal(mobileExpandedSos.sosBottomPx, 76);
  assert.equal(mobileExpandedSos.sutraBottomPx, 76 + 52 + FLOATING_EDGE_STACK_GAP_PX);

  const noSos = computeRightDockOffsets({
    sosActive: false,
    sosExpanded: false,
    sutraActive: true,
    sutraTucked: true,
    isKoiPondScreen: false,
    isDesktop: true,
  });
  assert.equal(noSos.sutraBottomPx, 24);
});
