export const APP_SHARE_URL = 'https://calm-down-orcin.vercel.app/';

export type AppShareOutcome = 'shared' | 'copied' | 'cancelled' | 'manual';

export interface AppShareResult {
  outcome: AppShareOutcome;
  url: string;
}

export async function shareAppLink(url: string = APP_SHARE_URL): Promise<AppShareResult> {
  const shareData = {
    title: 'AN TÂM — Một khoảng lặng dành cho tâm trí',
    text: 'Không gian tĩnh lặng giúp lắng nghe cảm xúc và thực hành chánh niệm mỗi ngày.',
    url,
  };

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(shareData);
      return { outcome: 'shared', url };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { outcome: 'cancelled', url };
      }
      // Fallback to clipboard copy below when Web Share is blocked in embedded contexts
    }
  }

  let copied = false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied && typeof document !== 'undefined') {
    try {
      const tempInput = document.createElement('textarea');
      tempInput.value = url;
      tempInput.setAttribute('readonly', '');
      tempInput.style.position = 'fixed';
      tempInput.style.opacity = '0';
      document.body.appendChild(tempInput);
      tempInput.select();
      copied = document.execCommand('copy');
      document.body.removeChild(tempInput);
    } catch {
      copied = false;
    }
  }

  return {
    outcome: copied ? 'copied' : 'manual',
    url,
  };
}
