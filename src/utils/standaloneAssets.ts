export function isStandaloneHtml(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'file:' ||
    Boolean((window as unknown as { __AN_TAM_STANDALONE__?: boolean }).__AN_TAM_STANDALONE__)
  );
}

export function resolveAssetSrc(src: string): string {
  if (typeof window === 'undefined') return src;
  const map = (window as unknown as { __AN_TAM_ASSETS__?: Record<string, string> })
    .__AN_TAM_ASSETS__;
  if (map && map[src]) {
    return map[src];
  }
  return src;
}
