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
    <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 py-10 text-ink">
      <div className="paper-grain-overlay" aria-hidden="true" />
      <div className="zen-card relative z-10 w-full max-w-md space-y-6 p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-mist text-sage-deep">
            <Lock className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-serif-zen text-3xl font-medium text-ink">
            AN TÂM đang khóa màn hình
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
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
              className="zen-input min-h-[52px] w-full bg-paper text-center font-mono-tabular text-2xl tracking-[0.45em]"
            />
          </div>

          {error && (
            <p role="alert" className="text-center text-xs text-seal-text">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking || pin.length < 4}
            className="zen-btn-primary min-h-[48px] w-full text-sm disabled:opacity-50"
          >
            {checking ? 'Đang kiểm tra...' : 'Mở khóa'}
          </button>
        </form>

        <p className="text-center text-[11px] leading-relaxed text-ink-faint">
          Lưu ý trung thực: Đây là khóa màn hình trên trình duyệt, không phải mã hóa dữ liệu.
        </p>

        <div className="border-t border-hairline pt-4">
          <button
            type="button"
            onClick={() => setShowHotlines((v) => !v)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 text-xs text-ink-soft transition-colors hover:text-ink"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
            <span>{showHotlines ? 'Ẩn đường dây hỗ trợ' : 'Cần số hỗ trợ ngay?'}</span>
          </button>

          {showHotlines && (
            <div className="mt-3 space-y-2">
              {HOTLINES.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-2xl border border-hairline bg-paper px-3.5 py-2.5 text-xs"
                >
                  <span className="text-ink">{h.name}</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular font-medium text-sage-deep">
                    <Phone className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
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
