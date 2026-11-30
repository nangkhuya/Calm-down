import React from 'react';

interface PracticeExerciseCardProps {
  durationLabel: string;
  title: string;
  summary: string;
  onSelect: () => void;
  headingAs?: 'h2' | 'h3';
}

export const PracticeExerciseCard: React.FC<PracticeExerciseCardProps> = ({
  durationLabel,
  title,
  summary,
  onSelect,
  headingAs = 'h2',
}) => {
  const HeadingTag = headingAs;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
    >
      <div>
        <div className="font-mono-tabular text-xs text-[var(--accent-primary)]">
          {durationLabel}
        </div>
        <HeadingTag className="mt-2 font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          {title}
        </HeadingTag>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {summary}
        </p>
      </div>
      <div className="mt-5 text-xs font-medium text-[var(--accent-primary)]">
        Mở hướng dẫn
      </div>
    </button>
  );
};
