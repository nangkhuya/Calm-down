import React from 'react';

interface EmptyStateProps {
  message: string;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ message, className = '' }) => {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-hairline bg-surface/60 px-6 py-8 text-center ${className}`}
    >
      <svg
        viewBox="0 0 36 36"
        className="h-8 w-8 text-sage"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8 27C10.5 16.5 18 9.5 28 8C26.5 18.5 19.5 25.5 8 27Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8 27C14 21 19.5 15.5 24 11.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">{message}</p>
    </div>
  );
};
