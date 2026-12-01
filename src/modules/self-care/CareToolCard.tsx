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
    <div className="zen-card zen-card-interactive flex h-full flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="rounded-full bg-mist px-3 py-1 font-medium text-sage-deep">
            {tool.approach}
          </span>
          <span className="font-mono-tabular text-ink-faint">{tool.durationHint}</span>
        </div>
        <h3 className="mt-3.5 font-serif-zen text-2xl font-medium text-ink sm:mt-4">{tool.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{tool.subtitle}</p>
        {tool.id === 'quick-checkin' && typeof checkInCount === 'number' && (
          <p className="mt-3 font-mono-tabular text-xs text-ink-faint">
            Đã lưu trên máy: {checkInCount} lượt check-in
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <Link to={tool.to} className="zen-btn-primary px-4 text-xs">
          <span>Bắt đầu</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        </Link>
        {tool.secondaryLink && (
          <Link to={tool.secondaryLink.to} className="zen-btn-secondary px-4 text-xs">
            <BarChart3 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
            <span>{tool.secondaryLink.label}</span>
          </Link>
        )}
      </div>
    </div>
  );
};
