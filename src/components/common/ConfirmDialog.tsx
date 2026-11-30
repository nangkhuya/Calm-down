import React, { useEffect } from 'react';
import { useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Hủy',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  useMindfulnessBellDeferral('confirm-dialog', open);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--backdrop-scrim)] p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="zen-card w-full max-w-md p-6 sm:p-7">
        <h2
          id="confirm-dialog-title"
          className="font-serif-zen text-2xl font-medium text-ink"
        >
          {title}
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="zen-btn-secondary px-4 text-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-5 text-sm ${destructive ? 'zen-btn-seal' : 'zen-btn-primary'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
