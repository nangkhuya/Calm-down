import React, { useCallback, useState } from 'react';
import { ExternalLink, Link2, Plus, X } from 'lucide-react';
import {
  formatJournalLinkDisplay,
  sanitizeSafeHttpUrl,
  type JournalLink,
} from '../../services/storage/mindfulnessJournalStorage.ts';

export interface JournalLinkDraftState {
  links: JournalLink[];
  draftUrl: string;
  draftLabel: string;
  isExpanded: boolean;
  error: string | null;
  setLinks: React.Dispatch<React.SetStateAction<JournalLink[]>>;
  setDraftUrl: (value: string) => void;
  setDraftLabel: (value: string) => void;
  setIsExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  addPendingLink: () => boolean;
  removeLink: (url: string) => void;
  reset: (nextLinks?: JournalLink[]) => void;
  resolveForSave: () => JournalLink[] | null;
}

export function useJournalLinkDraft(
  initialLinks: readonly JournalLink[] = []
): JournalLinkDraftState {
  const [links, setLinks] = useState<JournalLink[]>(() => [...initialLinks]);
  const [draftUrl, setDraftUrlState] = useState('');
  const [draftLabel, setDraftLabel] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setDraftUrl = useCallback((value: string) => {
    setDraftUrlState(value);
    setError(null);
  }, []);

  const addPendingLink = useCallback((): boolean => {
    const trimmed = draftUrl.trim();
    if (!trimmed) {
      setError('Vui lòng nhập địa chỉ URL.');
      return false;
    }

    const safeUrl = sanitizeSafeHttpUrl(trimmed);
    if (!safeUrl) {
      setError('Liên kết cần hợp lệ và bắt đầu bằng http:// hoặc https://.');
      return false;
    }

    const cleanLabel = draftLabel.trim().slice(0, 80);
    setLinks((prev) => {
      if (prev.some((item) => item.url === safeUrl)) {
        return prev.map((item) =>
          item.url === safeUrl && cleanLabel
            ? { url: safeUrl, label: cleanLabel }
            : item
        );
      }
      if (prev.length >= 8) return prev;
      return [...prev, cleanLabel ? { url: safeUrl, label: cleanLabel } : { url: safeUrl }];
    });

    setDraftUrlState('');
    setDraftLabel('');
    setError(null);
    return true;
  }, [draftUrl, draftLabel]);

  const removeLink = useCallback((url: string) => {
    setLinks((prev) => prev.filter((item) => item.url !== url));
  }, []);

  const reset = useCallback((nextLinks: JournalLink[] = []) => {
    setLinks([...nextLinks]);
    setDraftUrlState('');
    setDraftLabel('');
    setIsExpanded(false);
    setError(null);
  }, []);

  const resolveForSave = useCallback((): JournalLink[] | null => {
    const trimmed = draftUrl.trim();
    if (!trimmed) {
      return links;
    }
    const safeUrl = sanitizeSafeHttpUrl(trimmed);
    if (!safeUrl) {
      setError('Liên kết chưa hợp lệ. Hãy kiểm tra lại URL trước khi lưu.');
      setIsExpanded(true);
      return null;
    }
    const cleanLabel = draftLabel.trim().slice(0, 80);
    const exists = links.some((item) => item.url === safeUrl);
    const nextLinks = exists
      ? links
      : [...links, cleanLabel ? { url: safeUrl, label: cleanLabel } : { url: safeUrl }].slice(
          0,
          8
        );
    return nextLinks;
  }, [draftUrl, draftLabel, links]);

  return {
    links,
    draftUrl,
    draftLabel,
    isExpanded,
    error,
    setLinks,
    setDraftUrl,
    setDraftLabel,
    setIsExpanded,
    addPendingLink,
    removeLink,
    reset,
    resolveForSave,
  };
}

interface JournalLinksEditorProps {
  draft: JournalLinkDraftState;
  compact?: boolean;
}

export const JournalLinksEditor: React.FC<JournalLinksEditorProps> = ({
  draft,
  compact = false,
}) => {
  const {
    links,
    draftUrl,
    draftLabel,
    isExpanded,
    error,
    setDraftUrl,
    setDraftLabel,
    setIsExpanded,
    addPendingLink,
    removeLink,
  } = draft;

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      addPendingLink();
    }
  };

  return (
    <div className={compact ? 'mt-2.5' : 'mt-3'} onClick={(event) => event.stopPropagation()}>
      {/* Danh sách link đã gắn */}
      {links.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {links.map((link) => (
            <span
              key={link.url}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sage/35 bg-mist/45 px-2.5 py-1 text-xs text-ink"
            >
              <ExternalLink
                className="h-3 w-3 shrink-0 text-sage-deep"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate underline-offset-2 hover:underline"
                title={link.url}
              >
                {formatJournalLinkDisplay(link)}
              </a>
              <button
                type="button"
                onClick={() => removeLink(link.url)}
                aria-label={`Gỡ liên kết ${formatJournalLinkDisplay(link)}`}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-ink-faint hover:bg-black/10 hover:text-ink dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {!isExpanded ? (
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-dashed border-hairline px-3 py-1 text-xs font-medium text-ink-soft transition-colors hover:border-sage/50 hover:text-ink"
        >
          <Link2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
          <span>{links.length > 0 ? 'Thêm link URL khác' : 'Chèn link URL'}</span>
        </button>
      ) : (
        <div className="rounded-xl border border-hairline bg-surface/85 p-2.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              inputMode="url"
              value={draftUrl}
              onChange={(event) => setDraftUrl(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Dán hoặc nhập URL (vd: https://suttacentral.net/...)"
              aria-label="Địa chỉ URL đính kèm"
              className="min-h-[36px] flex-1 rounded-lg border border-hairline bg-paper/70 px-3 py-1.5 text-xs text-ink placeholder:text-ink-faint focus:border-sage focus:outline-none"
            />
            <input
              type="text"
              value={draftLabel}
              onChange={(event) => setDraftLabel(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Tên gọi (tùy chọn)"
              aria-label="Tên hiển thị liên kết"
              className="min-h-[36px] sm:w-40 rounded-lg border border-hairline bg-paper/70 px-3 py-1.5 text-xs text-ink placeholder:text-ink-faint focus:border-sage focus:outline-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => addPendingLink()}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-sage/40 bg-mist/60 px-2.5 py-1 text-xs font-medium text-sage-deep transition-colors hover:bg-mist"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>Thêm</span>
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                aria-label="Thu gọn khung chèn liên kết"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-faint hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          </div>
          {error && (
            <p role="alert" className="mt-1.5 text-xs text-seal-text">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
