import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { DhammapadaVerse } from '../../data/dhammapada.ts';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';

interface DhammapadaModalProps {
  open: boolean;
  verse: DhammapadaVerse;
  dateLabel?: string;
  onClose: () => void;
}

export const DhammapadaModal: React.FC<DhammapadaModalProps> = ({
  open,
  verse,
  dateLabel,
  onClose,
}) => {
  useMindfulnessBellDeferral('dhammapada-modal', open);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dhammapada-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-view-enter relative inline-block overflow-hidden rounded-[28px] border border-hairline shadow-2xl">
        {/* Background letter sheet & pen artwork, harmonized softly for light/dark modes */}
        <img
          src="/src/assets/images/dhammapada_sheet_bg_1796062751009.webp"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          draggable={false}
          className="block h-auto max-h-[90dvh] w-auto max-w-[92vw] select-none object-contain transition-[filter] duration-300 dark:brightness-[0.86] dark:contrast-[1.04] dark:sepia-[0.08] sm:max-w-[500px]"
        />

        {/* Subtle warm atmospheric glaze so the sheet blends seamlessly with Giấy – Mực – Lá */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#F6F1E7]/10 fresh:bg-[#EBF1F6]/12 dark:bg-[#1C1B18]/16"
        />

        {/* Frosted glass close button matching app button language */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bài kệ Kinh Pháp Cú"
          className="zen-btn-glass absolute right-3 top-3 z-30 min-h-[40px] min-w-[40px] !text-[#2B2823]"
        >
          <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
        </button>

        {/* VÙNG NGOÀI (TRÊN): Ngày dương lịch & âm lịch */}
        {dateLabel && (
          <div className="pointer-events-none absolute inset-x-[16%] top-[6.2%] z-20 flex items-center justify-center text-center">
            <span className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.11em] text-[#353028] drop-shadow-[0_1px_1px_rgba(255,250,242,0.55)] sm:text-[11px]">
              {dateLabel}
            </span>
          </div>
        )}

        {/* VÙNG TRANG GIẤY (BÊN TRONG): Tiêu đề, số thứ tự kệ & nội dung bài kệ */}
        <div className="absolute bottom-[19%] left-[18%] right-[18%] top-[18.2%] z-10 flex flex-col items-center justify-between overflow-y-auto no-scrollbar text-center text-[#2B2823]">
          <div className="space-y-1.5">
            <h2
              id="dhammapada-modal-title"
              className="font-script-zen text-[1.5rem] font-bold leading-none text-[#B04A3A] sm:text-[1.85rem]"
            >
              Kinh Pháp Cú
            </h2>
            <p className="font-mono-tabular text-[9px] uppercase tracking-[0.03em] text-[#5E5A52] sm:text-[10px]">
              Kệ số {verse.number} · {verse.chapterVi} ({verse.chapterPali})
            </p>
          </div>

          <div className="my-auto py-3">
            <blockquote className="font-serif-zen whitespace-pre-line text-[clamp(0.9rem,3.6vw,1.08rem)] font-medium leading-[1.65] text-[#24211C] sm:text-[1.1rem]">
              {verse.verseVi}
            </blockquote>
            {verse.paliOpening && (
              <p className="mt-3 font-serif-zen text-[11px] italic leading-snug text-[#6B665C] sm:text-xs">
                {verse.paliOpening}
              </p>
            )}
          </div>
        </div>

        {/* VÙNG NGOÀI (DƯỚI): Chiêm nghiệm & Nguồn tham chiếu */}
        <div className="absolute inset-x-[6%] bottom-[1.5%] top-[84.2%] z-20 flex items-center justify-center">
          <div className="max-h-full w-full overflow-y-auto no-scrollbar px-2 py-0.5 text-center drop-shadow-[0_1px_1px_rgba(255,250,242,0.55)]">
            <p className="text-[10.5px] leading-snug text-[#2D2923] sm:text-[11.5px]">
              <span className="font-semibold text-[#3E5443]">Chiêm nghiệm: </span>
              {verse.reflection}
            </p>
            <p className="mt-1 text-[9.5px] leading-tight text-[#4F4A41] sm:text-[10px]">
              {verse.sourceRef}
            </p>
            <p className="mt-0.5 text-[9.5px] leading-tight text-[#4F4A41] sm:text-[10px]">
              Bản dịch {verse.translator}
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
