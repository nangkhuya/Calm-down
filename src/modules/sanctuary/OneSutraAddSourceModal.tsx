import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Globe, Headphones, Plus, Trash2, X } from 'lucide-react';
import {
  describeSourceCapability,
  type OneSutraSourceCapability,
} from '../../config/oneSutraPageConfig.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useOneSutraPage } from '../../hooks/useOneSutraPage.tsx';

const CAPABILITY_OPTIONS: readonly {
  id: OneSutraSourceCapability;
  label: string;
  guide: string;
}[] = [
  {
    id: 'read',
    label: 'Chỉ Đọc',
    guide: 'Dùng khi trang web chỉ có kinh bản chữ để đọc.',
  },
  {
    id: 'listen',
    label: 'Chỉ Nghe',
    guide: 'Dùng khi trang web chỉ có pháp thoại hoặc kinh âm thanh để nghe.',
  },
  {
    id: 'both',
    label: 'Đọc & Nghe',
    guide: 'Dùng khi nguồn có cả trang Đọc và trang Nghe (có thể giống hoặc khác link).',
  },
] as const;

export const OneSutraAddSourceModal: React.FC = () => {
  const {
    isSourceManagerOpen,
    closeSourceManager,
    allSources,
    activeSource,
    selectSource,
    addCustomSource,
    removeCustomSource,
  } = useOneSutraPage();

  const [capability, setCapability] = useState<OneSutraSourceCapability>('both');
  const [readUrl, setReadUrl] = useState('');
  const [listenUrl, setListenUrl] = useState('');
  const [label, setLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const titleId = useId();
  const readInputId = useId();
  const listenInputId = useId();
  const labelInputId = useId();

  useMindfulnessBellDeferral('one-sutra-add-source', isSourceManagerOpen);

  useEffect(() => {
    if (!isSourceManagerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeSourceManager();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSourceManagerOpen, closeSourceManager]);

  if (!isSourceManagerOpen || typeof document === 'undefined') {
    return null;
  }

  const activeCapabilityInfo =
    CAPABILITY_OPTIONS.find((item) => item.id === capability) ?? CAPABILITY_OPTIONS[2];

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);

    const result = addCustomSource({
      capability,
      readUrl,
      listenUrl,
      label,
    });

    if (!result.ok) {
      setErrorMsg(result.error ?? 'Vui lòng kiểm tra lại đường dẫn.');
      return;
    }

    setReadUrl('');
    setListenUrl('');
    setLabel('');
    closeSourceManager();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeSourceManager();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="zen-card zen-notification-surface max-h-[90dvh] w-full max-w-lg overflow-y-auto p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sage/30 bg-surface text-sage-deep">
              <Globe className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <div>
              <h2 id={titleId} className="font-serif-zen text-xl font-medium text-ink">
                Nguồn đọc & nghe
              </h2>
              <p className="text-xs text-ink-soft">
                Thêm trang mới hoặc bỏ bớt nguồn bạn đã lưu
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeSourceManager}
            aria-label="Đóng"
            className="zen-btn-glass !min-h-[36px] !min-w-[36px] shrink-0 !p-0 text-ink-soft hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Guided Add Source Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="rounded-2xl border border-hairline/80 bg-paper/75 p-3.5">
            <p className="text-xs font-medium text-ink">
              Bước 1 · Chọn loại trang nguồn
            </p>
            <div
              role="radiogroup"
              aria-label="Chọn loại nguồn đọc hoặc nghe"
              className="mt-2 grid grid-cols-3 gap-1.5"
            >
              {CAPABILITY_OPTIONS.map((option) => {
                const selected = capability === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setCapability(option.id);
                      setErrorMsg(null);
                    }}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-medium transition-all ${
                      selected
                        ? 'zen-btn-glass-active'
                        : 'zen-btn-glass text-ink-soft hover:text-ink'
                    }`}
                  >
                    {option.id === 'read' && (
                      <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.65} aria-hidden="true" />
                    )}
                    {option.id === 'listen' && (
                      <Headphones className="h-3.5 w-3.5 shrink-0" strokeWidth={1.65} aria-hidden="true" />
                    )}
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
              {activeCapabilityInfo.guide}
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-hairline/80 bg-paper/75 p-3.5">
            <p className="text-xs font-medium text-ink">
              Bước 2 · Dán đường dẫn (URL)
            </p>

            {(capability === 'read' || capability === 'both') && (
              <div>
                <label
                  htmlFor={readInputId}
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-ink-soft"
                >
                  <BookOpen className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.65} aria-hidden="true" />
                  <span>Đường dẫn trang Đọc</span>
                </label>
                <input
                  id={readInputId}
                  type="text"
                  inputMode="url"
                  value={readUrl}
                  onChange={(e) => {
                    setReadUrl(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="https://thuvienhoasen.org"
                  className="w-full rounded-xl border border-hairline bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:border-sage-deep focus:outline-none sm:text-[13px]"
                />
              </div>
            )}

            {(capability === 'listen' || capability === 'both') && (
              <div>
                <label
                  htmlFor={listenInputId}
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-ink-soft"
                >
                  <Headphones className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.65} aria-hidden="true" />
                  <span>Đường dẫn trang Nghe</span>
                </label>
                <input
                  id={listenInputId}
                  type="text"
                  inputMode="url"
                  value={listenUrl}
                  onChange={(e) => {
                    setListenUrl(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="https://www.nhuvaytoinghe.vn/nghe"
                  className="w-full rounded-xl border border-hairline bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:border-sage-deep focus:outline-none sm:text-[13px]"
                />
                {capability === 'both' && (
                  <p className="mt-1 text-[11px] text-ink-faint">
                    Nếu trang đọc và trang nghe dùng chung một địa chỉ, hãy dán giống nhau ở cả hai ô.
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor={labelInputId}
                className="mb-1 block text-xs font-medium text-ink-soft"
              >
                Tên hiển thị (tuỳ chọn)
              </label>
              <input
                id={labelInputId}
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Để trống sẽ tự lấy tên miền trang web"
                className="w-full rounded-xl border border-hairline bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:border-sage-deep focus:outline-none sm:text-[13px]"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-seal-text">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              className="zen-btn-primary min-h-[40px] w-full justify-center px-4 text-xs font-medium sm:text-sm"
            >
              <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              <span>Thêm nguồn</span>
            </button>
          </div>
        </form>

        {/* Saved Sources List (Add/Remove) */}
        <div className="mt-4 space-y-2 border-t border-hairline/75 pt-3.5">
          <p className="text-xs font-medium text-ink-soft">
            Các nguồn hiện có ({allSources.length})
          </p>
          <div className="space-y-1.5">
            {allSources.map((src) => {
              const isCurrent = src.id === activeSource.id;
              return (
                <div
                  key={src.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                    isCurrent
                      ? 'border-sage/45 bg-mist/60'
                      : 'border-hairline/75 bg-paper/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      selectSource(src);
                      closeSourceManager();
                    }}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <span className="block truncate font-medium text-ink">{src.label}</span>
                    <span className="block truncate text-[11px] text-ink-faint">
                      {describeSourceCapability(src)} · {src.domain}
                    </span>
                  </button>

                  {src.isCustom ? (
                    <button
                      type="button"
                      onClick={() => removeCustomSource(src.id)}
                      aria-label={`Xóa nguồn ${src.label}`}
                      title={`Xóa nguồn ${src.label}`}
                      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface hover:text-seal-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="shrink-0 rounded-full bg-surface/80 px-2 py-0.5 text-[10px] font-medium text-ink-faint">
                      Mặc định
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
