import React, { useMemo, useState } from 'react';
import { HeartHandshake, Phone, X } from 'lucide-react';
import {
  checkSafetyKeywords,
  HOTLINES,
  SAFETY_NOTICE_COPY,
  THERAPY_DISCLAIMER,
} from '../../config/safetyConfig.ts';

interface SafetyNoticeProps {
  text?: string;
  forceShow?: boolean;
  className?: string;
}

export const SafetyNotice: React.FC<SafetyNoticeProps> = ({
  text = '',
  forceShow = false,
  className = '',
}) => {
  const [dismissedText, setDismissedText] = useState<string | null>(null);

  const matched = useMemo(() => {
    if (forceShow) return true;
    return checkSafetyKeywords(text);
  }, [forceShow, text]);

  if (!matched || (dismissedText !== null && dismissedText === text && !forceShow)) {
    return null;
  }

  return (
    <aside
      role="status"
      aria-live="polite"
      className={`rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] p-5 text-sm leading-relaxed text-[var(--text-primary)] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
            <HeartHandshake className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-2">
            <h3 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
              {SAFETY_NOTICE_COPY.title}
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {SAFETY_NOTICE_COPY.body}
            </p>
          </div>
        </div>
        {!forceShow && (
          <button
            type="button"
            onClick={() => setDismissedText(text)}
            aria-label={SAFETY_NOTICE_COPY.dismissLabel}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-4 space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
        <div className="text-xs font-medium text-[var(--text-primary)]">
          {SAFETY_NOTICE_COPY.hotlinesHeading}
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {HOTLINES.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{item.name}</span>
              </div>
              <div className="mt-1 font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
                {item.phone}
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.description}</p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Giờ hỗ trợ: {item.hours}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">{SAFETY_NOTICE_COPY.unverifiedHint}</p>
      </div>
    </aside>
  );
};

export const TherapyDisclaimer: React.FC<{ className?: string }> = ({ className = '' }) => (
  <p
    className={`rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-4 py-2.5 text-xs leading-relaxed text-[var(--text-muted)] ${className}`}
  >
    {THERAPY_DISCLAIMER}
  </p>
);
