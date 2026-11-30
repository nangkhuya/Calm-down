import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { COGNITIVE_TRAPS } from './cognitiveTrapsData.ts';
import { THOUGHT_RECORD_TRAP_DISCLAIMER } from './thoughtRecordData.ts';

interface CognitiveTrapSelectorProps {
  selectedIds: string[];
  onToggle: (id: string) => void;
  heading?: string;
}

export const CognitiveTrapSelector: React.FC<CognitiveTrapSelectorProps> = ({
  selectedIds,
  onToggle,
  heading = 'Bạn có muốn tự gắn thẻ bẫy tư duy "có thể" đang xuất hiện không? (Không bắt buộc)',
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="text-sm font-medium text-[var(--text-primary)]">{heading}</div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {THOUGHT_RECORD_TRAP_DISCLAIMER}
          </p>
        </div>
        <Link
          to="/care/cognitive-traps"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-surface-elevated)]"
        >
          <span>Tra cứu chi tiết</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {COGNITIVE_TRAPS.map((trap) => {
          const active = selectedIds.includes(trap.id);
          const expanded = expandedId === trap.id;
          return (
            <div key={trap.id} className="inline-flex items-center">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onToggle(trap.id)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-l-xl border px-3 py-2 text-xs transition-colors ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>Có thể: {trap.name}</span>
              </button>
              <button
                type="button"
                aria-expanded={expanded}
                aria-label={`Xem mô tả bẫy tư duy ${trap.name}`}
                onClick={() => setExpandedId(expanded ? null : trap.id)}
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r-xl border border-l-0 px-2 transition-colors ${
                  expanded
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {expanded ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {expandedId && (() => {
        const trap = COGNITIVE_TRAPS.find((t) => t.id === expandedId);
        if (!trap) return null;
        return (
          <div className="rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--bg-surface)] p-4 text-xs leading-relaxed">
            <div className="font-medium text-[var(--text-primary)]">{trap.name}</div>
            <p className="mt-1 text-[var(--text-secondary)]">{trap.oneSentenceDescription}</p>
            <p className="mt-1.5 italic text-[var(--text-muted)]">Ví dụ: {trap.everydayExample}</p>
          </div>
        );
      })()}
    </div>
  );
};
