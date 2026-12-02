import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  ENERGY_LEVEL_OPTIONS,
  getWellbeingBlessing,
  recordDailyWellbeingSelection,
  type EnergyLevelOption,
} from '../../services/app/dailyWellbeingService.ts';
import { CloverBatteryIllustration } from './CloverBatteryIllustration.tsx';

interface DailyWellbeingModalProps {
  open: boolean;
  onClose: () => void;
}

const FADE_DURATION_MS = 260;

export const DailyWellbeingModal: React.FC<DailyWellbeingModalProps> = ({ open, onClose }) => {
  const { preferences } = usePreferences();

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [selectedOption, setSelectedOption] = useState<EnergyLevelOption | null>(null);

  useMindfulnessBellDeferral('daily-wellbeing-modal', open || mounted);

  const requestClose = useCallback(() => {
    if (prefersReduced) {
      setVisible(false);
      setMounted(false);
      setSelectedOption(null);
      onClose();
      return;
    }
    setVisible(false);
    onClose();
  }, [onClose, prefersReduced]);

  useEffect(() => {
    if (open) {
      setSelectedOption(null);
      setMounted(true);
      if (prefersReduced) {
        setVisible(true);
        return;
      }
      const rafId = window.requestAnimationFrame(() => {
        setVisible(true);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    if (!mounted) return;

    if (prefersReduced) {
      setVisible(false);
      setMounted(false);
      setSelectedOption(null);
      return;
    }

    setVisible(false);
    const unmountTimer = window.setTimeout(() => {
      setMounted(false);
      setSelectedOption(null);
    }, FADE_DURATION_MS);

    return () => window.clearTimeout(unmountTimer);
  }, [open, mounted, prefersReduced]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, requestClose]);

  const handleSelectOption = (option: EnergyLevelOption) => {
    recordDailyWellbeingSelection(option.id);
    setSelectedOption(option);
  };

  if (!mounted) return null;

  const blessingText = selectedOption ? getWellbeingBlessing(selectedOption.percent) : '';

  const modalNode = (
    <div
      onClick={requestClose}
      className={`fixed inset-0 z-[95] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-6 ${
        prefersReduced ? '' : 'transition-opacity duration-300 ease-out'
      } ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-wellbeing-title"
        onClick={(e) => e.stopPropagation()}
        className={`zen-card zen-notification-surface zen-scrollbar relative max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto px-4 py-6 sm:max-h-[calc(100dvh-2.5rem)] sm:max-w-xl sm:px-8 sm:py-9 ${
          prefersReduced ? '' : 'transition-all duration-300 ease-out'
        } ${visible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
      >
        <button
          type="button"
          onClick={requestClose}
          aria-label="Đóng"
          className="absolute right-3 top-3 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-ink-faint transition-colors duration-150 hover:bg-mist/60 hover:text-ink sm:right-4 sm:top-4"
        >
          <X className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
        </button>

        {!selectedOption ? (
          <div className="text-center">
            <h2
              id="daily-wellbeing-title"
              className="font-serif-zen text-3xl font-medium tracking-wide text-ink sm:text-4xl"
            >
              Người có an không?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft sm:text-[15px]">
              Chọn mức pin năng lượng thân tâm của bạn lúc này
            </p>

            <div className="mt-6 grid grid-cols-3 gap-2.5 max-[350px]:grid-cols-1 sm:mt-7 sm:gap-4">
              {ENERGY_LEVEL_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleSelectOption(option)}
                  aria-label={`Chọn mức năng lượng ${option.percent}%, ${option.label}`}
                  className="group flex min-h-[144px] cursor-pointer flex-col items-center justify-between rounded-2xl border border-hairline bg-paper/85 px-2 py-4 text-center transition-[border-color,background-color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-sage/55 hover:bg-surface active:scale-[0.98] sm:min-h-[178px] sm:px-4 sm:py-5"
                >
                  <CloverBatteryIllustration
                    levelId={option.id}
                    className="h-20 w-20 transition-transform duration-150 ease-out group-hover:scale-[1.04] sm:h-24 sm:w-24"
                  />
                  <div className="mt-2 flex flex-col items-center">
                    <span className="font-mono-tabular text-base font-medium text-ink sm:text-lg">
                      {option.percent}%
                    </span>
                    <span className="mt-0.5 text-xs text-ink-soft sm:text-[13px]">
                      {option.label}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-5 flex justify-center sm:mt-6">
              <button
                type="button"
                onClick={requestClose}
                className="min-h-[44px] cursor-pointer px-4 text-xs font-medium text-ink-faint transition-colors hover:text-ink sm:text-sm"
              >
                Để lúc khác
              </button>
            </div>
          </div>
        ) : (
          <div className="animate-view-enter flex flex-col items-center text-center">
            <CloverBatteryIllustration
              levelId={selectedOption.id}
              className="h-24 w-24 sm:h-28 sm:w-28"
            />
            <p className="mt-2 text-xs text-ink-faint sm:text-sm">
              Năng lượng thân tâm ·{' '}
              <span className="font-mono-tabular font-medium text-ink-soft">
                {selectedOption.percent}%
              </span>
            </p>
            <h2
              id="daily-wellbeing-title"
              className="mt-4 max-w-md font-serif-zen text-2xl font-medium leading-snug text-ink sm:text-3xl"
            >
              {blessingText}
            </h2>
            <div className="mt-7 flex justify-center">
              <button
                type="button"
                onClick={requestClose}
                className="zen-btn-primary min-w-[116px] cursor-pointer px-6 text-sm"
              >
                Đóng
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
