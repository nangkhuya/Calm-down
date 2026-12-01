export const WIDGET_1_TAG = 'antam-widget-1-today';
export const WIDGET_1_ROUTE = '/widget/1';

export function notifyServiceWorkerWidgetRefresh(contemplationIndex?: number): boolean {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const controller = navigator.serviceWorker.controller;
    if (controller) {
      controller.postMessage({
        type: 'ANTAM_REFRESH_WIDGET',
        contemplationIndex,
      });
      return true;
    }
  } catch {
    // Ignore SW messaging failures
  }
  return false;
}

export async function refreshInstalledPwaWidgets(
  contemplationIndex?: number
): Promise<{ synced: boolean; registrationFound: boolean }> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { synced: false, registrationFound: false };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const target = reg?.active ?? navigator.serviceWorker.controller;
    if (!target) {
      return { synced: false, registrationFound: false };
    }
    target.postMessage({
      type: 'ANTAM_REFRESH_WIDGET',
      contemplationIndex,
    });
    return { synced: true, registrationFound: true };
  } catch {
    return { synced: false, registrationFound: false };
  }
}
