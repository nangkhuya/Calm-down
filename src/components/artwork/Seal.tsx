import React from 'react';

interface SealProps {
  size?: 'sm' | 'md';
  animate?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md', string> = {
  sm: 'h-[22px] w-[22px] text-[10px]',
  md: 'h-10 w-10 text-base',
};

export const Seal: React.FC<SealProps> = ({
  size = 'sm',
  animate = false,
  className = '',
}) => {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none inline-flex shrink-0 select-none items-center justify-center rounded-[4px] bg-seal-fill font-serif-zen font-semibold leading-none text-btn-primary-text -rotate-3 ${SIZE_CLASSES[size]} ${animate ? 'animate-seal-fade' : ''} ${className}`}
    >
      Tâm
    </span>
  );
};
