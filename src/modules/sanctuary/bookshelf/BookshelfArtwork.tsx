import React, { useState } from 'react';
import { type BookOrientation, type BookshelfNote } from './bookshelfTypes.ts';
import {
  getBookSpineMetrics,
  getBookWidthPx,
  getReadableInkForColor,
  resolveIconOption,
} from './bookshelfUtils.ts';
import { resolveAssetSrc } from '../../../utils/standaloneAssets.ts';

export const BookshelfIconGlyph: React.FC<{
  iconId: string;
  color?: string;
  sizeClass?: string;
}> = ({ iconId, color = 'currentColor', sizeClass = 'h-4 w-4' }) => {
  const option = resolveIconOption(iconId);
  if (option.kind !== 'svg') {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center leading-none select-none ${sizeClass}`}
      >
        {option.fallbackSymbol}
      </span>
    );
  }

  switch (iconId) {
    case 'svg:lotus':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M12 4.5C10.2 7.4 9.5 10.6 12 14.5C14.5 10.6 13.8 7.4 12 4.5Z" />
          <path d="M12 14.5C8.8 13.5 6.8 11 6.3 7.8C8.4 8.2 10.3 9.7 11.4 12" />
          <path d="M12 14.5C15.2 13.5 17.2 11 17.7 7.8C15.6 8.2 13.7 9.7 12.6 12" />
          <path d="M4.5 13.8C6.6 12.7 9 13.4 12 16.5C15 13.4 17.4 12.7 19.5 13.8C17.8 16.7 15.1 18.2 12 18.2C8.9 18.2 6.2 16.7 4.5 13.8Z" />
          <path d="M7.5 19.8H16.5" />
        </svg>
      );
    case 'svg:leaf':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M18.5 5.5C11.5 5.5 6.5 9.8 6.5 16.5C12.8 16.5 18.5 12 18.5 5.5Z" />
          <path d="M5.5 18.5C8.5 15.5 12 12 15.5 8.8" />
        </svg>
      );
    case 'svg:tea':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M5.5 10.5H16.5V14.2C16.5 17.2 14.1 19.2 11 19.2C7.9 19.2 5.5 17.2 5.5 14.2V10.5Z" />
          <path d="M16.5 11.5H18C19.2 11.5 20 12.4 20 13.5C20 14.6 19.2 15.5 18 15.5H16.5" />
          <path d="M9 5.5C8.4 6.5 9.5 7.3 9 8.4" />
          <path d="M13 5C12.4 6.1 13.5 7 13 8.2" />
        </svg>
      );
    case 'svg:moon':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M18 14.8A6.8 6.8 0 0 1 9.2 6A6.8 6.8 0 1 0 18 14.8Z" />
        </svg>
      );
    case 'svg:sun':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3.8V5.5M12 18.5V20.2M3.8 12H5.5M18.5 12H20.2M6.2 6.2L7.4 7.4M16.6 16.6L17.8 17.8M17.8 6.2L16.6 7.4M7.4 16.6L6.2 17.8" />
        </svg>
      );
    case 'svg:enso':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" className={sizeClass} aria-hidden="true">
          <path d="M17.6 7.4A7.6 7.6 0 1 0 18.8 15.4" />
        </svg>
      );
    case 'svg:cloud':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M7.5 17.5H16.8A3.4 3.4 0 0 0 17.2 10.7A4.8 4.8 0 0 0 7.9 9.5A3.9 3.9 0 0 0 7.5 17.5Z" />
        </svg>
      );
    case 'svg:wave':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M3.8 10.2C5.6 8.6 7.8 8.6 9.6 10.2C11.4 11.8 13.6 11.8 15.4 10.2C17.2 8.6 18.9 8.6 20.2 9.8" />
          <path d="M3.8 14.8C5.6 13.2 7.8 13.2 9.6 14.8C11.4 16.4 13.6 16.4 15.4 14.8C17.2 13.2 18.9 13.2 20.2 14.4" />
        </svg>
      );
    case 'svg:candle':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M12 4.5C13.3 6.2 13.5 7.8 12 8.8C10.5 7.8 10.7 6.2 12 4.5Z" />
          <rect x="9" y="10.5" width="6" height="9" rx="1.2" />
          <path d="M7 19.5H17" />
        </svg>
      );
    case 'svg:feather':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M19 5C14.2 5.4 9.5 9 7.8 14.5L5.5 19.5L10.5 17.2C15.5 15.2 18.6 10.2 19 5Z" />
          <path d="M5.5 19.5L14.5 10.5" />
        </svg>
      );
    case 'svg:bell':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M6.5 16.5H17.5L16.3 14.4V10.5A4.3 4.3 0 0 0 7.7 10.5V14.4L6.5 16.5Z" />
          <path d="M10.5 18.8A1.6 1.6 0 0 0 13.5 18.8" />
        </svg>
      );
    case 'svg:sprout':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={sizeClass} aria-hidden="true">
          <path d="M12 19V10.5" />
          <path d="M12 12.5C12 8.8 9 6.5 5.8 6.8C5.6 10 8 12.5 12 12.5Z" />
          <path d="M12 10.5C12 7.2 14.8 5.2 18.2 5.5C18.4 8.6 16 10.8 12 10.5Z" />
        </svg>
      );
  }
};

/**
 * Reddish-brown flat ink-line wooden plank with pale yellow grain and two grey bracket supports.
 */
export const WoodenShelfPlank: React.FC = () => {
  return (
    <div className="pointer-events-none relative w-full select-none" aria-hidden="true">
      {/* Wood plank */}
      <svg
        viewBox="0 0 800 26"
        preserveAspectRatio="none"
        className="block h-[17px] w-full sm:h-[20px]"
      >
        <rect
          x="1"
          y="1"
          width="798"
          height="22"
          rx="2.5"
          fill="#974834"
          stroke="#462218"
          strokeWidth="1.8"
          className="dark:fill-[#7D3C2C] dark:stroke-[#23140F]"
        />
        <line
          x1="2"
          y1="3.5"
          x2="798"
          y2="3.5"
          stroke="#B4624B"
          strokeWidth="1.5"
          opacity="0.72"
        />
        {/* Pale yellow wood grain curves */}
        <g fill="none" stroke="#E7C27E" strokeWidth="1.35" strokeLinecap="round" opacity="0.78">
          <path d="M14 9 C 65 7, 115 11, 175 8.5" />
          <path d="M28 15 C 88 18, 128 13, 198 16" />
          <path d="M155 11.5 C 185 11.5, 200 13.5, 224 12" />
          <path d="M236 7.5 C 295 10, 345 6.8, 412 9.5" />
          <path d="M250 17 C 318 14, 378 18.5, 444 15.5" />
          <path d="M366 12 C 398 11, 415 13, 446 11.8" />
          <path d="M468 8 C 520 6.5, 576 11.5, 636 8.5" />
          <path d="M482 16 C 542 18.2, 594 13.2, 658 16.4" />
          <path d="M622 12 C 655 11.2, 682 13, 710 12" />
          <path d="M674 8 C 722 6.8, 756 10.5, 788 8.5" />
          <path d="M686 16.5 C 728 14.5, 760 17.8, 788 16" />
        </g>
      </svg>

      {/* Two grey rounded bracket supports */}
      <div className="flex items-start justify-between px-[8%] sm:px-[7%]">
        <svg viewBox="0 0 28 18" className="h-[13px] w-[20px] sm:h-[15px] sm:w-[24px]">
          <path
            d="M3 1 H25 V7 C25 13, 19 16.5, 14 16.5 C9 16.5, 3 13, 3 7 Z"
            fill="#8D908D"
            stroke="#444644"
            strokeWidth="1.6"
            className="dark:fill-[#6E726F] dark:stroke-[#2A2C2A]"
          />
          <path d="M6.5 4.5 H21.5" stroke="#B6B8B5" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
        </svg>
        <svg viewBox="0 0 28 18" className="h-[13px] w-[20px] sm:h-[15px] sm:w-[24px]">
          <path
            d="M3 1 H25 V7 C25 13, 19 16.5, 14 16.5 C9 16.5, 3 13, 3 7 Z"
            fill="#8D908D"
            stroke="#444644"
            strokeWidth="1.6"
            className="dark:fill-[#6E726F] dark:stroke-[#2A2C2A]"
          />
          <path d="M6.5 4.5 H21.5" stroke="#B6B8B5" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
        </svg>
      </div>
    </div>
  );
};

/**
 * Background-removed potted Monstera plant artwork (/assets/bookshelf-plant.webp) with resilient SVG fallback.
 */
export const PottedPlantArt: React.FC<{ className?: string }> = ({
  className = 'h-[104px] w-[88px] sm:h-[120px] sm:w-[102px]',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <svg viewBox="0 0 96 128" className={className} aria-hidden="true">
        <path d="M31 76 H65 L61 106 C60 110, 36 110, 35 106 Z" fill="#C97F3A" stroke="#5A391C" strokeWidth="1.5" />
        <ellipse cx="48" cy="54" rx="22" ry="22" fill="#427B58" opacity="0.88" />
      </svg>
    );
  }

  return (
    <img
      src={resolveAssetSrc('/assets/bookshelf-plant.webp')}
      alt=""
      aria-hidden="true"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`select-none object-contain object-bottom drop-shadow-[0_3px_5px_rgba(35,28,20,0.18)] ${className}`}
    />
  );
};

export interface BookSpineArtProps {
  note: BookshelfNote;
  orientation?: BookOrientation;
  isLifted?: boolean;
  isCompactViewport?: boolean;
}

export const BookSpineArt: React.FC<BookSpineArtProps> = ({
  note,
  orientation = note.orientation ?? 'standing',
  isLifted = false,
  isCompactViewport = false,
}) => {
  const metrics = getBookSpineMetrics(note.id);
  const { ink, subtleInk, borderInk } = getReadableInkForColor(note.color);

  if (orientation === 'lying') {
    const widthPx = getBookWidthPx(note.id, 'lying', isCompactViewport);
    const heightPx = isCompactViewport
      ? 23 + metrics.widthStep * 3
      : 26 + metrics.widthStep * 3;

    return (
      <div
        style={{
          width: `${widthPx}px`,
          height: `${heightPx}px`,
          backgroundColor: note.color,
          borderColor: borderInk,
          color: ink,
        }}
        className={`relative flex items-center justify-between gap-1.5 overflow-hidden rounded-l-[5px] rounded-r-[4px] border-[1.5px] px-2 transition-transform duration-200 select-none ${
          isLifted
            ? '-translate-y-1.5 scale-[1.03] shadow-[0_12px_20px_-6px_rgba(43,42,38,0.34)]'
            : 'shadow-[inset_0_2px_0_rgba(255,255,255,0.28),inset_0_-2px_0_rgba(0,0,0,0.08),0_1.5px_4px_rgba(43,42,38,0.14)] group-hover:-translate-y-0.5'
        }`}
      >
        {/* Left ink spine bands + icon */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex h-3.5 items-center gap-[2px]">
            <span className="block h-full w-[1.5px]" style={{ backgroundColor: subtleInk }} />
            {metrics.patternIndex % 2 === 0 && (
              <span className="block h-[72%] w-[1px]" style={{ backgroundColor: subtleInk }} />
            )}
          </div>
          <BookshelfIconGlyph iconId={note.icon} color={ink} sizeClass="h-3.5 w-3.5 text-[12px]" />
        </div>

        {/* Horizontal single-line title */}
        <span className="min-w-0 flex-1 truncate text-center font-serif-zen text-[11.5px] font-semibold leading-none tracking-[0.01em] sm:text-[12px]">
          {note.title}
        </span>

        {/* Right ink spine ornament */}
        <div className="flex shrink-0 items-center gap-1">
          {metrics.patternIndex === 1 && (
            <span
              className="block h-2 w-2 rounded-full border-[1.1px]"
              style={{ borderColor: subtleInk }}
            />
          )}
          {metrics.patternIndex === 2 && (
            <span
              className="block h-2 w-2.5 rounded-[1px] border-[1.1px]"
              style={{ borderColor: subtleInk }}
            />
          )}
          <span className="block h-3.5 w-[1.5px]" style={{ backgroundColor: subtleInk }} />
        </div>
      </div>
    );
  }

  const heightPx = isCompactViewport
    ? Math.round(104 + metrics.heightFactor * 24)
    : Math.round(114 + metrics.heightFactor * 28);
  const widthPx = getBookWidthPx(note.id, 'standing', isCompactViewport);

  return (
    <div
      style={{
        height: `${heightPx}px`,
        width: `${widthPx}px`,
        backgroundColor: note.color,
        borderColor: borderInk,
        color: ink,
      }}
      className={`relative flex flex-col items-center justify-between overflow-hidden rounded-t-[6px] rounded-b-[2px] border-[1.5px] py-2 transition-transform duration-200 select-none ${
        isLifted
          ? '-translate-y-3 scale-[1.04] shadow-[0_14px_24px_-8px_rgba(43,42,38,0.34)]'
          : 'shadow-[inset_2px_0_0_rgba(255,255,255,0.28),inset_-2px_0_0_rgba(0,0,0,0.06),0_2px_6px_rgba(43,42,38,0.12)] group-hover:-translate-y-1.5'
      }`}
    >
      {/* Top ink spine bands (flat ink-line style) */}
      <div className="flex w-full flex-col items-center gap-[3px] px-1">
        <span className="block h-[1.5px] w-full" style={{ backgroundColor: subtleInk }} />
        {metrics.patternIndex % 2 === 0 && (
          <span className="block h-[1px] w-[72%]" style={{ backgroundColor: subtleInk }} />
        )}
      </div>

      {/* Chosen Icon */}
      <div className="my-0.5 flex shrink-0 items-center justify-center">
        <BookshelfIconGlyph iconId={note.icon} color={ink} sizeClass="h-4 w-4 text-[14px]" />
      </div>

      {/* Vertical Title (gracefully truncated) */}
      <div
        className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden px-0.5 py-0.5"
        style={{
          writingMode: 'vertical-rl',
          textOrientation: 'mixed',
        }}
      >
        <span className="max-h-full truncate text-center font-serif-zen text-[12px] font-semibold leading-none tracking-[0.015em]">
          {note.title}
        </span>
      </div>

      {/* Bottom ink spine ornament */}
      <div className="flex w-full flex-col items-center gap-[3px] px-1">
        {metrics.patternIndex === 1 && (
          <span
            className="mb-0.5 block h-2.5 w-2.5 rounded-full border-[1.2px]"
            style={{ borderColor: subtleInk }}
          />
        )}
        {metrics.patternIndex === 2 && (
          <span
            className="mb-0.5 block h-2.5 w-3 rounded-[1px] border-[1.2px]"
            style={{ borderColor: subtleInk }}
          />
        )}
        {metrics.patternIndex === 3 && (
          <svg viewBox="0 0 24 8" className="mb-0.5 h-1.5 w-4" aria-hidden="true">
            <path
              d="M2 5 Q 5 1, 8 5 T 14 5 T 20 5"
              fill="none"
              stroke={subtleInk}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        )}
        <span className="block h-[1.5px] w-full" style={{ backgroundColor: subtleInk }} />
        <span className="block h-[1px] w-[68%]" style={{ backgroundColor: subtleInk }} />
      </div>
    </div>
  );
};
