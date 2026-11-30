import React, { useState } from 'react';
import { Lock, Phone, ShieldAlert } from 'lucide-react';
import { HOTLINES } from '../../config/safetyConfig.ts';
import { verifyStoredAppPin } from '../../services/privacy/pinLockService.ts';

interface PinLockScreenProps {
  pinLengthHint?: number;
  onUnlocked: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  pinLengthHint = 4,
  onUnlocked,
}) => {
  const [pin, setPin] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHotlines, setShowHotlines] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setError(null);
    setChecking(true);
    try {
      const ok = await verifyStoredAppPin(pin);
      if (ok) {
        setPin('');
        onUnlocked();
      } else {
        setError('Mã PIN chưa khớp. Bạn thử nhập lại nhé.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-10 text-[var(--text-primary)]">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
            AN TÂM đang khóa màn hình
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            Nhập mã PIN {pinLengthHint}–6 chữ số để mở không gian riêng của bạn.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="pin-unlock-input" className="sr-only">
              Nhập mã PIN mở khóa
            </label>
            <input
              id="pin-unlock-input"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••"
              className="min-h-[52px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-center font-mono-tabular text-2xl tracking-[0.45em] text-[var(--text-primary)]"
            />
          </div>

          {error && (
            <p role="alert" className="text-center text-xs text-[#B85454]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking || pin.length < 4}
            className="min-h-[48px] w-full rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {checking ? 'Đang kiểm tra...' : 'Mở khóa'}
          </button>
        </form>

        <p className="text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
          Lưu ý trung thực: Đây là khóa màn hình trên trình duyệt, không phải mã hóa dữ liệu.
        </p>

        <div className="border-t border-[var(--border-hairline)] pt-4">
          <button
            type="button"
            onClick={() => setShowHotlines((v) => !v)}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{showHotlines ? 'Ẩn đường dây hỗ trợ' : 'Cần số hỗ trợ ngay?'}</span>
          </button>

          {showHotlines && (
            <div className="mt-3 space-y-2">
              {HOTLINES.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <span className="text-[var(--text-primary)]">{h.name}</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular font-medium text-[var(--accent-primary)]">
                    <Phone className="h-3 w-3" aria-hidden="true" />
                    {h.phone}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
