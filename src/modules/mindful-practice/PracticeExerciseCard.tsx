import React from 'react';

export type PracticeCardTone = 'default' | 'breath' | 'body' | 'emotion' | 'thought';

const TONE_CLASS: Record<PracticeCardTone, string> = {
  default: 'bg-surface',
  breath: 'bg-tint-breath',
  body: 'bg-tint-body',
  emotion: 'bg-tint-emotion',
  thought: 'bg-tint-thought',
};

interface PracticeExerciseCardProps {
  durationLabel: string;
  title: string;
  summary: string;
  onSelect: () => void;
  headingAs?: 'h2' | 'h3';
  tone?: PracticeCardTone;
  icon?: React.ReactNode;
}

export const PracticeExerciseCard: React.FC<PracticeExerciseCardProps> = ({
  durationLabel,
  title,
  summary,
  onSelect,
  headingAs = 'h2',
  tone = 'default',
  icon,
}) => {
  const HeadingTag = headingAs;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`zen-card zen-card-interactive flex h-full w-full flex-col justify-between p-6 text-left ${TONE_CLASS[tone]}`}
    >
      <div>
        <div className="font-mono-tabular text-xs text-sage-deep">{durationLabel}</div>
        <HeadingTag className="mt-2 flex items-center gap-2 font-serif-zen text-2xl font-medium text-ink">
          {icon}
          <span>{title}</span>
        </HeadingTag>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{summary}</p>
      </div>
      <div className="mt-5 text-xs font-medium text-sage-deep">Mở hướng dẫn</div>
    </button>
  );
};
