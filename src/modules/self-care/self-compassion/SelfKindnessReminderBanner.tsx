import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  pickRandomSelfKindnessReminder,
  type SelfKindnessReminderSample,
} from '../../../services/storage/therapyStorage.ts';

/**
 * Hiển thị ngẫu nhiên 1 lời nhắc từ chính người dùng khi mở app.
 * Chỉ lấy từ mục Biết ơn / Điều đã làm được (gratitude_achievements),
 * tuyệt đối không lấy từ nhật ký cảm xúc hay Thought Record.
 */
export const SelfKindnessReminderBanner: React.FC = () => {
  const [sample, setSample] = useState<SelfKindnessReminderSample | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    void pickRandomSelfKindnessReminder().then((picked) => {
      if (active && picked) {
        setSample(picked);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!sample || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/80"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
        <div className="flex items-start gap-2 text-[var(--text-primary)] sm:items-center">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)] sm:mt-0" aria-hidden="true" />
          <span>
            <strong className="font-medium text-[var(--accent-primary)]">
              Lời nhắc từ chính bạn ({sample.dateKey}):
            </strong>{' '}
            {sample.kind === 'achievement' ? 'Bạn từng làm được: ' : 'Bạn từng biết ơn: '}
            “{sample.text}”
          </span>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Đóng lời nhắc"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
