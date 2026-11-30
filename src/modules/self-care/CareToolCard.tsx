import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3 } from 'lucide-react';
import type { CareToolDefinition } from '../../types/selfCare.ts';

interface CareToolCardProps {
  tool: CareToolDefinition;
  checkInCount?: number;
}

export const CareToolCard: React.FC<CareToolCardProps> = ({ tool, checkInCount }) => {
  return (
    <div className="flex flex-col justify-between rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 transition-colors hover:bg-[var(--bg-surface-elevated)]">
      <div>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="rounded-lg bg-[var(--accent-primary)]/12 px-2.5 py-1 font-medium text-[var(--accent-primary)]">
            {tool.approach}
          </span>
          <span className="font-mono-tabular text-[var(--text-muted)]">
            {tool.durationHint}
          </span>
        </div>
        <h3 className="mt-4 font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          {tool.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {tool.subtitle}
        </p>
        {tool.id === 'quick-checkin' && typeof checkInCount === 'number' && (
          <p className="mt-3 font-mono-tabular text-xs text-[var(--text-muted)]">
            Đã lưu trên máy: {checkInCount} lượt check-in
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <Link
          to={tool.to}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          <span>Bắt đầu</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        {tool.secondaryLink && (
          <Link
            to={tool.secondaryLink.to}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{tool.secondaryLink.label}</span>
          </Link>
        )}
      </div>
    </div>
  );
};
