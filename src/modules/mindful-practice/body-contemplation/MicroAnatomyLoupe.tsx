import React from 'react';
import type { BodyPartItem } from './bodyContemplationData.ts';

interface MicroAnatomyLoupeProps {
  part: BodyPartItem;
  isDark: boolean;
  compact?: boolean;
  variant?: 'default' | 'compact' | 'header';
  isPreviewing?: boolean;
  layerLabel?: string;
  className?: string;
}

/**
 * Calm archival close-up cross-section inset SVG showing the microscopic or hidden
 * tissue structure of the currently selected part (skin pore, hair follicle, sweat/sebum,
 * marrow cavity, synovial capsule, brain gyri, tooth, nail plate, bile duct, etc.).
 */
export const MicroAnatomyLoupe: React.FC<MicroAnatomyLoupeProps> = React.memo(
  ({
    part,
    isDark,
    compact = false,
    variant,
    isPreviewing = false,
    layerLabel,
    className = '',
  }) => {
  const resolvedVariant = variant ?? (compact ? 'compact' : 'default');
  const c = isDark
    ? {
        bg: '#23221D',
        ink: '#B9B2A4',
        skin: '#5D5347',
        dermis: '#7B5F55',
        fat: '#A68E50',
        bone: '#CBC4B4',
        marrow: '#B55B4A',
        tissue: '#9A635D',
        water: '#75AEC5',
        bile: '#638C54',
        pus: '#C4B374',
        accent: '#DF8B78',
      }
    : {
        bg: '#F7F3EA',
        ink: '#5E584E',
        skin: '#E8D5BF',
        dermis: '#D9AE9E',
        fat: '#E3C87E',
        bone: '#EFEAE0',
        marrow: '#BA5C4B',
        tissue: '#BE7B72',
        water: '#5590AA',
        bile: '#558046',
        pus: '#CFC07D',
        accent: '#8B2635',
      };

  const renderGlyph = () => {
    switch (part.loupeKind) {
      case 'hair':
      case 'body-hair':
        return (
          <>
            <rect x="0" y="34" width="108" height="10" fill={c.skin} />
            <rect x="0" y="44" width="108" height="28" fill={c.dermis} fillOpacity="0.6" />
            <path d="M 38 60 Q 42 42 52 10" stroke={c.ink} strokeWidth={part.loupeKind === 'hair' ? 3 : 1.7} fill="none" strokeLinecap="round" />
            <path d="M 56 60 Q 60 40 70 8" stroke={c.accent} strokeWidth={part.loupeKind === 'hair' ? 3.2 : 2} fill="none" strokeLinecap="round" />
            <ellipse cx="38" cy="60" rx="4" ry="5.5" fill={c.ink} fillOpacity="0.55" />
            <ellipse cx="56" cy="60" rx="4.2" ry="5.8" fill={c.accent} fillOpacity="0.65" />
          </>
        );
      case 'nail':
        return (
          <>
            <path d="M 14 54 C 14 34 32 24 60 24 C 82 24 94 34 94 46 C 94 56 84 62 66 62 L 14 62 Z" fill={c.skin} stroke={c.ink} strokeWidth="1" />
            <path d="M 40 24 L 84 24 C 92 24 96 29 94 35 L 40 35 Z" fill={c.bone} stroke={c.accent} strokeWidth="1.4" />
            <path d="M 40 24 C 46 25 48 34 40 35" fill="none" stroke={c.ink} strokeOpacity="0.45" strokeWidth="1" />
          </>
        );
      case 'tooth':
        return (
          <>
            <path d="M 14 48 Q 54 40 94 48 L 94 72 L 14 72 Z" fill={c.dermis} fillOpacity="0.7" />
            <path d="M 36 16 C 36 10 46 10 54 14 C 62 10 72 10 72 16 C 74 28 70 38 66 44 L 64 64 L 58 64 L 54 46 L 50 64 L 44 64 L 42 44 C 38 38 34 28 36 16 Z" fill={c.bone} stroke={c.accent} strokeWidth="1.3" />
            <path d="M 45 24 Q 54 20 63 24 L 59 42 L 49 42 Z" fill={c.tissue} fillOpacity="0.5" />
          </>
        );
      case 'skin':
        return (
          <>
            <rect x="6" y="18" width="96" height="10" rx="2" fill={c.skin} stroke={c.accent} strokeWidth="1.2" />
            <rect x="6" y="28" width="96" height="18" fill={c.dermis} fillOpacity="0.65" stroke={c.ink} strokeWidth="0.6" />
            <rect x="6" y="46" width="96" height="16" rx="2" fill={c.fat} fillOpacity="0.72" />
            {[18, 34, 50, 66, 82].map((fx) => (
              <circle key={fx} cx={fx} cy="54" r="5" fill={c.fat} stroke={c.ink} strokeOpacity="0.25" strokeWidth="0.7" />
            ))}
          </>
        );
      case 'sweat':
      case 'sebum':
        return (
          <>
            <rect x="0" y="34" width="108" height="10" fill={c.skin} />
            <rect x="0" y="44" width="108" height="28" fill={c.dermis} fillOpacity="0.55" />
            <path d="M 54 34 L 54 54 C 46 56 48 64 56 62 C 63 60 61 52 54 54" fill="none" stroke={part.loupeKind === 'sweat' ? c.water : c.fat} strokeWidth="2.4" />
            {[36, 54, 72].map((dx, i) => (
              <path
                key={dx}
                d={`M ${dx} ${14 + (i % 2) * 5} Q ${dx + 6} ${26} ${dx} ${29} Q ${dx - 6} ${26} ${dx} ${14 + (i % 2) * 5} Z`}
                fill={part.loupeKind === 'sweat' ? c.water : c.fat}
                stroke={c.ink}
                strokeWidth="0.7"
              />
            ))}
          </>
        );
      case 'fat':
        return (
          <>
            {[
              [26, 26, 12], [48, 22, 13], [72, 26, 11], [86, 40, 10],
              [34, 46, 13], [58, 46, 14], [78, 56, 10], [20, 52, 9],
            ].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r} fill={c.fat} fillOpacity="0.86" stroke={c.ink} strokeOpacity="0.4" strokeWidth="0.9" />
            ))}
          </>
        );
      case 'muscle':
        return (
          <>
            <path d="M 10 38 Q 54 12 98 38 Q 54 64 10 38 Z" fill={c.tissue} stroke={c.accent} strokeWidth="1.2" />
            <path d="M 18 38 Q 54 22 90 38 M 18 38 Q 54 54 90 38 M 26 38 L 82 38" stroke={c.bone} strokeOpacity="0.45" strokeWidth="1" fill="none" />
          </>
        );
      case 'tendon':
        return (
          <>
            <rect x="6" y="24" width="24" height="28" rx="6" fill={c.bone} stroke={c.ink} strokeWidth="0.9" />
            <path d="M 30 30 L 66 28 L 66 48 L 30 46 Z" fill={c.bone} stroke={c.accent} strokeWidth="1.3" />
            <path d="M 32 34 L 64 33 M 32 38 L 64 38 M 32 42 L 64 43" stroke={c.ink} strokeOpacity="0.45" strokeWidth="0.9" />
            <path d="M 66 24 Q 88 22 100 38 Q 88 54 66 52 Z" fill={c.tissue} stroke={c.ink} strokeWidth="0.8" />
          </>
        );
      case 'bone':
      case 'marrow':
        return (
          <>
            <ellipse cx="54" cy="38" rx="34" ry="22" fill={c.bone} stroke={part.loupeKind === 'bone' ? c.accent : c.ink} strokeWidth="1.5" />
            <ellipse cx="54" cy="38" rx="22" ry="13" fill={c.bone} stroke={c.ink} strokeOpacity="0.35" strokeDasharray="2 2" strokeWidth="1" />
            <ellipse cx="54" cy="38" rx="14" ry="8.5" fill={c.marrow} stroke={part.loupeKind === 'marrow' ? c.accent : 'none'} strokeWidth="1.5" />
            <circle cx="49" cy="37" r="2.2" fill={c.fat} />
            <circle cx="59" cy="40" r="1.8" fill={c.fat} />
          </>
        );
      case 'synovial':
        return (
          <>
            <path d="M 30 8 L 78 8 L 74 28 Q 54 36 34 28 Z" fill={c.bone} stroke={c.ink} strokeWidth="1" />
            <path d="M 34 48 Q 54 40 74 48 L 78 68 L 30 68 Z" fill={c.bone} stroke={c.ink} strokeWidth="1" />
            <ellipse cx="54" cy="38" rx="26" ry="8" fill={c.fat} fillOpacity="0.85" stroke={c.accent} strokeWidth="1.3" />
          </>
        );
      case 'brain':
        return (
          <>
            <path d="M 22 46 C 18 24 34 12 54 14 C 74 12 90 24 86 46 C 84 58 68 62 54 56 C 40 62 24 58 22 46 Z" fill={c.dermis} stroke={c.accent} strokeWidth="1.2" />
            <path d="M 54 15 L 54 55 M 31 28 Q 41 22 49 30 M 28 42 Q 39 36 49 44 M 59 30 Q 67 22 77 28 M 59 44 Q 69 36 80 42" stroke={c.ink} strokeWidth="1.2" fill="none" strokeLinecap="round" />
          </>
        );
      case 'blood':
        return (
          <>
            <path d="M 6 38 Q 54 18 102 38" stroke={c.accent} strokeWidth="16" strokeOpacity="0.22" fill="none" />
            <path d="M 6 38 Q 54 18 102 38" stroke={c.accent} strokeWidth="1.2" fill="none" strokeDasharray="3 3" />
            {[[28, 35], [46, 30], [64, 30], [82, 36]].map(([bx, by], i) => (
              <g key={i}>
                <ellipse cx={bx} cy={by} rx="7.5" ry="5" fill={c.marrow} />
                <ellipse cx={bx} cy={by} rx="3.4" ry="1.8" fill={c.bg} fillOpacity="0.35" />
              </g>
            ))}
          </>
        );
      case 'bile':
        return (
          <>
            <path d="M 48 16 C 36 22 30 40 38 52 C 46 62 64 58 66 44 C 68 32 58 24 54 16 Z" fill={c.bile} stroke={c.accent} strokeWidth="1.2" />
            <path d="M 52 16 Q 68 12 86 24" stroke={c.bile} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          </>
        );
      case 'pus':
        return (
          <>
            <rect x="0" y="38" width="108" height="34" fill={c.skin} />
            <path d="M 32 38 Q 54 18 76 38 Z" fill={c.tissue} fillOpacity="0.55" />
            <circle cx="54" cy="34" r="10" fill={c.pus} stroke={c.accent} strokeWidth="1.2" />
            <circle cx="50" cy="32" r="2.2" fill={c.bone} />
            <circle cx="58" cy="36" r="1.8" fill={c.bone} />
          </>
        );
      case 'tear':
      case 'saliva':
      case 'mucus':
      case 'urine':
      case 'phlegm': {
        const dropColor =
          part.loupeKind === 'urine'
            ? c.fat
            : part.loupeKind === 'phlegm'
              ? c.pus
              : c.water;
        return (
          <>
            <path
              d="M 54 12 C 66 30 74 42 74 50 C 74 60 65 66 54 66 C 43 66 34 60 34 50 C 34 42 42 30 54 12 Z"
              fill={dropColor}
              fillOpacity="0.88"
              stroke={c.accent}
              strokeWidth="1.2"
            />
            <path d="M 46 48 Q 48 36 53 26" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </>
        );
      }
      case 'lung':
        return (
          <>
            <path d="M 54 10 L 54 32 M 54 28 L 36 44 M 54 28 L 72 44" stroke={c.ink} strokeWidth="2.5" strokeLinecap="round" />
            {[[30, 48], [40, 52], [35, 42], [68, 52], [78, 48], [73, 42]].map(([ax, ay], i) => (
              <circle key={i} cx={ax} cy={ay} r="8" fill={c.dermis} stroke={c.accent} strokeWidth="1" />
            ))}
          </>
        );
      case 'heart':
        return (
          <>
            <path d="M 54 60 C 34 48 26 36 28 24 C 30 14 42 12 52 22 C 62 12 76 14 78 26 C 80 38 70 50 54 60 Z" fill={c.marrow} stroke={c.accent} strokeWidth="1.3" />
            <path d="M 52 24 L 54 54 M 34 34 L 72 34" stroke={c.bone} strokeOpacity="0.4" strokeWidth="1.1" />
          </>
        );
      case 'kidney':
        return (
          <>
            <path d="M 62 14 C 36 14 26 28 28 42 C 30 58 46 64 62 60 C 70 57 68 46 58 40 C 68 34 72 16 62 14 Z" fill={c.tissue} stroke={c.accent} strokeWidth="1.3" />
            <path d="M 58 40 L 82 54" stroke={c.bone} strokeWidth="3.2" strokeLinecap="round" />
          </>
        );
      case 'membrane':
        return (
          <>
            <path d="M 10 48 Q 34 22 54 34 Q 74 22 98 48" fill="none" stroke={c.accent} strokeWidth="4.5" strokeLinecap="round" />
            <path d="M 14 54 Q 36 32 54 42 Q 72 32 94 54" fill="none" stroke={c.ink} strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 3" />
          </>
        );
      case 'liver':
      case 'spleen':
        return (
          <path
            d={
              part.loupeKind === 'liver'
                ? 'M 18 32 C 26 14 68 14 92 26 C 86 42 54 58 24 58 C 16 56 14 42 18 32 Z'
                : 'M 28 38 C 28 20 48 16 68 22 C 82 28 84 48 68 56 C 48 62 28 54 28 38 Z'
            }
            fill={part.loupeKind === 'liver' ? c.marrow : c.tissue}
            fillOpacity="0.88"
            stroke={c.accent}
            strokeWidth="1.3"
          />
        );
      case 'stomach':
        return (
          <path
            d="M 42 12 C 42 24 30 34 36 48 C 44 62 72 62 78 46 C 82 32 70 20 56 26 C 50 28 50 18 50 12 Z"
            fill={c.tissue}
            stroke={c.accent}
            strokeWidth="1.3"
          />
        );
      case 'colon':
      case 'intestine':
      case 'feces':
      default:
        return (
          <>
            <path
              d="M 20 26 C 36 16 72 16 86 26 C 92 32 82 40 60 38 C 38 36 22 42 24 50 C 26 58 62 58 84 52"
              fill="none"
              stroke={part.loupeKind === 'feces' ? c.ink : c.tissue}
              strokeWidth={part.loupeKind === 'colon' ? 12 : 9}
              strokeLinecap="round"
            />
            <path
              d="M 20 26 C 36 16 72 16 86 26 C 92 32 82 40 60 38 C 38 36 22 42 24 50 C 26 58 62 58 84 52"
              fill="none"
              stroke={c.accent}
              strokeOpacity="0.55"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
          </>
        );
    }
  };

  const code = String(part.id).padStart(2, '0');
  const elementLabel = part.element === 'earth' ? 'Địa đại' : 'Thủy đại';

  if (resolvedVariant === 'header') {
    return (
      <div className={`flex min-w-0 items-center gap-2.5 ${className}`.trim()}>
        <div className="relative shrink-0 overflow-hidden rounded-lg border border-hairline bg-surface p-0.5 shadow-2xs">
          <svg
            viewBox="0 0 108 72"
            aria-hidden="true"
            className="block h-[38px] w-[57px] rounded-[5px]"
          >
            <rect width="108" height="72" fill={c.bg} />
            {renderGlyph()}
          </svg>
        </div>
        <div className="min-w-0 leading-tight">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="font-mono-tabular shrink-0 text-[11px] font-semibold text-[#7D1E2E] dark:text-[#DF7A84]">
              {code}
            </span>
            <span className="truncate text-[13px] font-medium text-ink">
              {part.name}
            </span>
            <span className="hidden truncate text-[11px] italic text-ink-soft sm:inline">
              {part.pali}
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono-tabular text-[10px] text-ink-faint">
            <span>{isPreviewing ? 'Đang rọi' : 'Cận cảnh'}</span>
            <span aria-hidden="true" className="mx-1">·</span>
            <span>{elementLabel}</span>
            {layerLabel ? (
              <>
                <span aria-hidden="true" className="mx-1">·</span>
                <span>{layerLabel}</span>
              </>
            ) : null}
          </p>
        </div>
      </div>
    );
  }

  if (resolvedVariant === 'compact') {
    return (
      <div
        className={`flex items-center gap-2 rounded-xl border border-hairline/90 bg-surface/95 p-1.5 shadow-xs backdrop-blur-sm ${className}`.trim()}
      >
        <svg
          viewBox="0 0 108 72"
          aria-hidden="true"
          className="h-9 w-[54px] shrink-0 overflow-hidden rounded-md border border-hairline/70"
        >
          <rect width="108" height="72" fill={c.bg} />
          {renderGlyph()}
        </svg>
        <div className="min-w-0 pr-1 leading-tight">
          <p className="font-mono-tabular text-[9.5px] text-ink-faint">
            Cận cảnh · {code}
          </p>
          <p className="max-w-[92px] truncate text-[11px] font-medium text-ink">
            {part.name}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl border border-hairline bg-surface/95 p-2 shadow-xs ${className}`.trim()}
    >
      <svg
        viewBox="0 0 108 72"
        aria-hidden="true"
        className="h-12 w-[72px] shrink-0 overflow-hidden rounded-lg border border-hairline/70"
      >
        <rect width="108" height="72" fill={c.bg} />
        {renderGlyph()}
      </svg>
      <div className="min-w-0 pr-1">
        <p className="font-mono-tabular text-[10px] text-ink-faint">
          Cận cảnh · {code}
        </p>
        <p className="truncate text-xs font-medium text-ink">{part.name}</p>
        <p className="truncate text-[10.5px] italic text-ink-soft">{part.pali}</p>
      </div>
    </div>
  );
  }
);

MicroAnatomyLoupe.displayName = 'MicroAnatomyLoupe';
