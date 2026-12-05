import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { GardenIcon } from '../../components/artwork/index.ts';
import type { HomeGardenSummary } from './homeHelpers.ts';

interface HomeGardenSummaryCardProps {
  summary: HomeGardenSummary;
  style?: React.CSSProperties;
}

export const HomeGardenSummaryCard: React.FC<HomeGardenSummaryCardProps> = ({
  summary,
  style,
}) => {
  return (
    <section
      aria-labelledby="home-garden-heading"
      style={style}
      className="animate-stagger-enter rounded-[24px] border border-hairline bg-surface px-5 py-5 shadow-[var(--card-shadow)] sm:px-7 sm:py-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <h2
            id="home-garden-heading"
            className="zen-label inline-flex items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-[#7D1E2E] dark:text-[#DF7A84]"
          >
            <GardenIcon className="h-[19px] w-[19px] shrink-0" />
            <span>Vườn Tâm</span>
          </h2>
          <p className="text-[15px] leading-relaxed text-ink-soft sm:text-base">
            {summary.summaryLine}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/care"
            className="zen-btn-secondary whitespace-nowrap text-sm"
          >
            <span>Ghé Vườn Tâm</span>
            <ArrowRight className="h-4 w-4 text-sage-deep" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link
            to="/care/check-in?tab=trends"
            className="zen-btn-link whitespace-nowrap px-1 text-sm"
          >
            Xem xu hướng &amp; lịch sử
          </Link>
        </div>
      </div>
    </section>
  );
};
