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
      className={`zen-card border-sage/35 p-5 text-sm leading-relaxed text-ink ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-mist text-sage-deep">
            <HeartHandshake className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="space-y-2">
            <h3 className="font-serif-zen text-xl font-medium text-ink">
              {SAFETY_NOTICE_COPY.title}
            </h3>
            <p className="text-sm leading-relaxed text-ink-soft">{SAFETY_NOTICE_COPY.body}</p>
          </div>
        </div>
        {!forceShow && (
          <button
            type="button"
            onClick={() => setDismissedText(text)}
            aria-label={SAFETY_NOTICE_COPY.dismissLabel}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-mist hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-4 space-y-2.5 border-t border-hairline pt-4">
        <div className="text-xs font-medium text-ink">{SAFETY_NOTICE_COPY.hotlinesHeading}</div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {HOTLINES.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-hairline bg-paper p-3.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                <Phone className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                <span>{item.name}</span>
              </div>
              <div className="mt-1 font-mono-tabular text-xs font-medium text-sage-deep">
                {item.phone}
              </div>
              <p className="mt-1 text-xs text-ink-soft">{item.description}</p>
              <p className="mt-0.5 text-[11px] text-ink-faint">Giờ hỗ trợ: {item.hours}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-ink-faint">{SAFETY_NOTICE_COPY.unverifiedHint}</p>
      </div>
    </aside>
  );
};

export const TherapyDisclaimer: React.FC<{ className?: string }> = ({ className = '' }) => (
  <p
    className={`rounded-2xl border border-hairline bg-surface/80 px-4 py-3 text-xs leading-relaxed text-ink-faint ${className}`}
  >
    {THERAPY_DISCLAIMER}
  </p>
);
