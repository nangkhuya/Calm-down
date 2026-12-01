import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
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

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="zen-card zen-notification-surface max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto p-5 zen-scrollbar sm:max-h-[calc(100dvh-2.5rem)] sm:p-7">
        <h2
          id="confirm-dialog-title"
          className="font-serif-zen text-xl font-medium text-ink sm:text-2xl"
        >
          {title}
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{description}</p>
        <div className="mt-5 flex items-center justify-end gap-3 sm:mt-6">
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
    </div>,
    document.body
  );
};
