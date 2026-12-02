import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { Check, Sparkles, UserRound, X } from 'lucide-react';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import type { HomeMonkGalleryItem } from './homeHelpers.ts';
import type {
  HomeAvatarDisplayMode,
  HomeAvatarGender,
  HomeAvatarMood,
  HomeAvatarPreferenceState,
} from './homeAvatarStorage.ts';

interface HomeAvatarSwitcherModalProps {
  open: boolean;
  avatarState: HomeAvatarPreferenceState;
  monkPreview: HomeMonkGalleryItem;
  onSelectMode: (mode: HomeAvatarDisplayMode) => void;
  onClose: () => void;
}

const GENDER_LABEL: Record<HomeAvatarGender, string> = {
  female: 'Nữ',
  male: 'Nam',
  neutral: 'Trung tính',
};

const MOOD_LABEL: Record<HomeAvatarMood, string> = {
  binh_an: 'Bình an',
  vui_ve: 'Vui vẻ',
  tram_lang: 'Trầm lắng',
  tu_bi: 'Từ bi',
};

export const HomeAvatarSwitcherModal: React.FC<HomeAvatarSwitcherModalProps> = ({
  open,
  avatarState,
  monkPreview,
  onSelectMode,
  onClose,
}) => {
  const titleId = useId();
  const hasCustomAvatar = Boolean(avatarState.customAvatar);
  const effectiveMode: HomeAvatarDisplayMode =
    avatarState.displayMode === 'custom' && hasCustomAvatar ? 'custom' : 'monk';

  useMindfulnessBellDeferral('home-avatar-switcher', open);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const handleChooseMode = (mode: HomeAvatarDisplayMode) => {
    if (mode === 'custom' && !hasCustomAvatar) return;
    onSelectMode(mode);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[var(--backdrop-scrim)] p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-view-enter zen-card zen-notification-surface max-h-[90dvh] w-full max-w-md overflow-y-auto p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="font-serif-zen text-xl font-medium text-ink">
              Hình hiển thị trang chủ
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
              Chọn giữa bộ chú tiểu mặc định hoặc avatar riêng của bạn và chuyển đổi qua lại bất kỳ lúc nào.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tùy chọn hiển thị"
            className="zen-btn-glass min-h-[38px] min-w-[38px] shrink-0 !p-0 text-ink-soft hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-3" role="radiogroup" aria-label="Tùy chọn hiển thị đồng hành">
          {/* Option 1: Các chú tiểu (Mặc định) */}
          <button
            type="button"
            role="radio"
            aria-checked={effectiveMode === 'monk'}
            onClick={() => handleChooseMode('monk')}
            className={`flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-all ${
              effectiveMode === 'monk'
                ? 'border-sage-deep/55 bg-mist/45 shadow-sm dark:bg-white/[0.06]'
                : 'border-hairline bg-paper/65 hover:border-sage/40 hover:bg-paper'
            }`}
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-hairline bg-surface p-1.5">
              <img
                src={monkPreview.src}
                alt=""
                aria-hidden="true"
                draggable={false}
                className={`max-h-full max-w-full object-contain ${
                  monkPreview.darkInvert ? 'dark:invert-[0.88] dark:sepia-[0.1]' : ''
                }`}
              />
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-ink">Các chú tiểu</span>
                <span className="rounded-md border border-hairline bg-surface/85 px-1.5 py-0.5 text-[10.5px] font-medium text-ink-soft">
                  Mặc định
                </span>
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-ink-soft">
                Hiển thị hình chú tiểu đồng hành nhẹ nhàng luân phiên theo nhịp trong ngày.
              </span>
            </span>

            <span
              aria-hidden="true"
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                effectiveMode === 'monk'
                  ? 'border-sage-deep bg-sage-deep text-white'
                  : 'border-hairline bg-surface text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
            </span>
          </button>

          {/* Option 2: Avatar người dùng */}
          <button
            type="button"
            role="radio"
            aria-checked={effectiveMode === 'custom'}
            aria-disabled={!hasCustomAvatar}
            disabled={!hasCustomAvatar}
            onClick={() => handleChooseMode('custom')}
            className={`flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-all ${
              !hasCustomAvatar
                ? 'cursor-not-allowed border-dashed border-hairline bg-paper/45 opacity-85'
                : effectiveMode === 'custom'
                  ? 'cursor-pointer border-sage-deep/55 bg-mist/45 shadow-sm dark:bg-white/[0.06]'
                  : 'cursor-pointer border-hairline bg-paper/65 hover:border-sage/40 hover:bg-paper'
            }`}
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-hairline bg-surface text-sage-deep">
              {avatarState.customAvatar ? (
                <img
                  src={avatarState.customAvatar.imageDataUrl}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound className="h-6 w-6 opacity-75" strokeWidth={1.6} aria-hidden="true" />
              )}
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-ink">Avatar của bạn</span>
                {!hasCustomAvatar && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-sage/30 bg-surface/85 px-1.5 py-0.5 text-[10.5px] font-medium text-sage-deep">
                    <Sparkles className="h-2.5 w-2.5" strokeWidth={1.8} aria-hidden="true" />
                    <span>Sắp ra mắt</span>
                  </span>
                )}
              </span>

              {avatarState.customAvatar ? (
                <span className="mt-1 block text-xs leading-relaxed text-ink-soft">
                  Hiển thị avatar riêng đã tạo
                  {avatarState.customAvatar.gender || avatarState.customAvatar.mood
                    ? ` (${[
                        avatarState.customAvatar.gender
                          ? GENDER_LABEL[avatarState.customAvatar.gender]
                          : null,
                        avatarState.customAvatar.mood
                          ? MOOD_LABEL[avatarState.customAvatar.mood]
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')})`
                    : ''}
                  .
                </span>
              ) : (
                <span className="mt-1 block text-xs leading-relaxed text-ink-soft">
                  Tính năng tạo avatar riêng theo giới tính và cảm xúc sẽ sớm có mặt để bạn tùy chọn thay thế và chuyển qua lại với chú tiểu.
                </span>
              )}
            </span>

            <span
              aria-hidden="true"
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                effectiveMode === 'custom'
                  ? 'border-sage-deep bg-sage-deep text-white'
                  : 'border-hairline bg-surface text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
