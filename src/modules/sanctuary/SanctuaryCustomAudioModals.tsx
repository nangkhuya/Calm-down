import React, { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image as ImageIcon, Link2, Minus, Plus, Trash2, X } from 'lucide-react';
import { TeaIcon } from '../../components/artwork/index.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { useSanctuaryAudio } from '../../hooks/useSanctuaryAudio.tsx';
import {
  describeMediaKind,
  parseSanctuaryImageUrl,
  parseSanctuaryMediaLink,
} from '../../services/audio/customSanctuaryAudio.ts';

interface SanctuaryAddSoundCardModalProps {
  open: boolean;
  onClose: () => void;
  onTrackAdded?: (trackId: string) => void;
}

export const SanctuaryAddSoundCardModal: React.FC<SanctuaryAddSoundCardModalProps> = ({
  open,
  onClose,
  onTrackAdded,
}) => {
  const { customTracks, addCustomTrack, removeCustomTrack } = useSanctuaryAudio();

  const [mediaUrl, setMediaUrl] = useState('');
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [previewImgFailed, setPreviewImgFailed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const headingId = useId();
  const mediaInputId = useId();
  const titleInputId = useId();
  const imageInputId = useId();

  useMindfulnessBellDeferral('sanctuary-add-sound-modal', open);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const liveMediaPreview = useMemo(() => {
    if (!mediaUrl.trim()) return null;
    return parseSanctuaryMediaLink(mediaUrl);
  }, [mediaUrl]);

  const liveImagePreview = useMemo(() => {
    if (!imageUrl.trim()) return { useDefaultIcon: true, src: '' };
    const parsed = parseSanctuaryImageUrl(imageUrl);
    if (!parsed.ok || parsed.useDefaultIcon) {
      return { useDefaultIcon: true, src: '' };
    }
    return { useDefaultIcon: false, src: parsed.imageSrc };
  }, [imageUrl]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    const result = addCustomTrack({
      title,
      mediaUrl,
      imageUrl,
    });
    if (!result.ok || !result.track) {
      setErrorMsg(result.error ?? 'Vui lòng kiểm tra lại link.');
      return;
    }
    setMediaUrl('');
    setTitle('');
    setImageUrl('');
    setPreviewImgFailed(false);
    onClose();
    onTrackAdded?.(result.track.id);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="zen-card zen-notification-surface max-h-[90dvh] w-full max-w-lg overflow-y-auto p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sage/30 bg-surface text-sage-deep">
              <TeaIcon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 id={headingId} className="font-serif-zen text-xl font-medium text-ink">
                Thêm ô âm thanh
              </h2>
              <p className="text-xs text-ink-soft">
                Chỉ dán link online (MP3, MP4, YouTube...) — không tải file từ máy
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="zen-btn-glass !min-h-[36px] !min-w-[36px] shrink-0 !p-0 text-ink-soft hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="space-y-3 rounded-2xl border border-hairline/80 bg-paper/75 p-3.5">
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor={mediaInputId}
                  className="flex items-center gap-1.5 text-xs font-medium text-ink"
                >
                  <Link2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                  <span>Bước 1 · Link âm thanh (MP3, MP4, YouTube...)</span>
                </label>
                {liveMediaPreview?.ok && liveMediaPreview.kind && (
                  <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-medium text-sage-deep">
                    {describeMediaKind(liveMediaPreview.kind)}
                  </span>
                )}
              </div>
              <input
                id={mediaInputId}
                type="text"
                inputMode="url"
                value={mediaUrl}
                onChange={(e) => {
                  setMediaUrl(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="https://www.youtube.com/watch?v=... hoặc https://.../audio.mp3"
                className="w-full rounded-xl border border-hairline bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:border-sage-deep focus:outline-none sm:text-[13px]"
              />
              <p className="mt-1 text-[11px] text-ink-faint">
                Ô mới thêm sẽ xuất hiện ở vị trí đầu tiên trên băng chuyền.
              </p>
            </div>

            <div>
              <label
                htmlFor={titleInputId}
                className="mb-1 block text-xs font-medium text-ink"
              >
                Bước 2 · Tên hiển thị (tùy chọn)
              </label>
              <input
                id={titleInputId}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Suối thiền ban mai (để trống sẽ tự đặt tên)"
                className="w-full rounded-xl border border-hairline bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:border-sage-deep focus:outline-none sm:text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor={imageInputId}
                className="mb-1 flex items-center gap-1.5 text-xs font-medium text-ink"
              >
                <ImageIcon className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                <span>Bước 3 · Link hình đại diện (tùy chọn)</span>
              </label>
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-hairline bg-surface shadow-sm">
                  {!liveImagePreview.useDefaultIcon &&
                  liveImagePreview.src &&
                  !previewImgFailed ? (
                    <img
                      src={liveImagePreview.src}
                      alt="Xem trước hình đại diện"
                      referrerPolicy="no-referrer"
                      onError={() => setPreviewImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <TeaIcon className="h-6 w-6 text-sage-deep" aria-hidden="true" />
                  )}
                </div>
                <input
                  id={imageInputId}
                  type="text"
                  inputMode="url"
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    setPreviewImgFailed(false);
                    setErrorMsg(null);
                  }}
                  placeholder="Dán link ảnh hoặc để trống dùng icon Bình yên"
                  className="w-full rounded-xl border border-hairline bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:border-sage-deep focus:outline-none sm:text-[13px]"
                />
              </div>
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
              <span>Thêm vào Thanh âm</span>
            </button>
          </div>
        </form>

        {customTracks.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-hairline/75 pt-3.5">
            <p className="text-xs font-medium text-ink-soft">
              Ô âm thanh bạn đã thêm ({customTracks.length})
            </p>
            <div className="space-y-1.5">
              {customTracks.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-hairline/75 bg-paper/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{item.title}</span>
                    <span className="block truncate text-[11px] text-ink-faint">
                      {item.audioSrc}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCustomTrack(item.id)}
                    aria-label={`Bớt ô ${item.title}`}
                    title={`Bớt ô ${item.title}`}
                    className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface hover:text-seal-text"
                  >
                    <Minus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

interface SanctuaryAddShadeModalProps {
  trackId: string | null;
  trackTitle?: string;
  onClose: () => void;
}

export const SanctuaryAddShadeModal: React.FC<SanctuaryAddShadeModalProps> = ({
  trackId,
  trackTitle,
  onClose,
}) => {
  const {
    getShadesForTrack,
    getSelectedShadeId,
    selectShade,
    addCustomShade,
    removeCustomShade,
  } = useSanctuaryAudio();

  const [mediaUrl, setMediaUrl] = useState('');
  const [label, setLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const headingId = useId();
  const urlInputId = useId();
  const labelInputId = useId();

  useMindfulnessBellDeferral('sanctuary-add-shade-modal', Boolean(trackId));

  useEffect(() => {
    if (!trackId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [trackId, onClose]);

  const livePreview = useMemo(() => {
    if (!mediaUrl.trim()) return null;
    return parseSanctuaryMediaLink(mediaUrl);
  }, [mediaUrl]);

  if (!trackId || typeof document === 'undefined') {
    return null;
  }

  const shades = getShadesForTrack(trackId);
  const selectedId = getSelectedShadeId(trackId);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    const res = addCustomShade({
      trackId,
      label,
      mediaUrl,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Vui lòng kiểm tra lại link.');
      return;
    }
    setMediaUrl('');
    setLabel('');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="zen-card zen-notification-surface max-h-[90dvh] w-full max-w-md overflow-y-auto p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={headingId} className="truncate font-serif-zen text-xl font-medium text-ink">
              Sắc thái · {trackTitle || 'Âm thanh'}
            </h2>
            <p className="text-xs text-ink-soft">
              Thêm hoặc bớt nguồn âm thanh online (MP3, MP4, YouTube...) không ảnh hưởng âm mặc định
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="zen-btn-glass !min-h-[36px] !min-w-[36px] shrink-0 !p-0 text-ink-soft hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-2xl border border-hairline/80 bg-paper/75 p-3.5">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor={urlInputId}
                className="flex items-center gap-1.5 text-xs font-medium text-ink"
              >
                <Link2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                <span>Dán link nguồn âm thanh (MP3, MP4, YouTube...)</span>
              </label>
              {livePreview?.ok && livePreview.kind && (
                <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-medium text-sage-deep">
                  {describeMediaKind(livePreview.kind)}
                </span>
              )}
            </div>
            <input
              id={urlInputId}
              type="text"
              inputMode="url"
              value={mediaUrl}
              onChange={(e) => {
                setMediaUrl(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="https://youtu.be/... hoặc https://.../sound.mp3"
              className="w-full rounded-xl border border-hairline bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-faint focus:border-sage-deep focus:outline-none sm:text-[13px]"
            />
          </div>

          <div>
            <label htmlFor={labelInputId} className="mb-1 block text-xs font-medium text-ink">
              Tên sắc thái (tùy chọn)
            </label>
            <input
              id={labelInputId}
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ví dụ: Mưa trên lá chuối"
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
            <span>Thêm sắc thái mới</span>
          </button>
        </form>

        {shades.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-hairline/75 pt-3.5">
            <p className="text-xs font-medium text-ink-soft">
              Các nguồn hiện có ({shades.length})
            </p>
            <div className="space-y-1.5">
              {shades.map((shade) => {
                const isSelected = selectedId === shade.id;
                return (
                  <div
                    key={shade.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      isSelected
                        ? 'border-sage/45 bg-mist/60'
                        : 'border-hairline/75 bg-paper/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectShade(trackId, shade.id)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <span className="block truncate font-medium text-ink">{shade.label}</span>
                      <span className="block truncate text-[11px] text-ink-faint">
                        {shade.isCustom ? shade.audioSrc : 'Nguồn mặc định của ứng dụng'}
                      </span>
                    </button>

                    {shade.isCustom ? (
                      <button
                        type="button"
                        onClick={() => removeCustomShade(trackId, shade.id)}
                        aria-label={`Xóa sắc thái ${shade.label}`}
                        title={`Xóa sắc thái ${shade.label}`}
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
        )}
      </div>
    </div>,
    document.body
  );
};
