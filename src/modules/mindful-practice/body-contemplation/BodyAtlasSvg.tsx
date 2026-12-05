import React, { useId } from 'react';
import {
  BODY_PARTS_32,
  type BodyPartItem,
} from './bodyContemplationData.ts';
import type { LayerOpacities } from './bodyContemplationEngine.ts';
import {
  ATLAS_VIEWBOX_W,
  computeLayerParallaxX,
  getAtlasOrientation,
} from './atlasViewport.ts';

interface BodyAtlasSvgProps {
  activePart: BodyPartItem;
  hoveredPartId: number | null;
  contemplatedSet: ReadonlySet<number>;
  layerOpacities: LayerOpacities;
  showAllPins: boolean;
  showScanLine: boolean;
  isGuidedRunning: boolean;
  isDark: boolean;
  reducedMotion: boolean;
  /** Continuous horizontal azimuth in degrees [0, 360). 0 = Anterior, 180 = Posterior */
  yawDeg?: number;
  /** Current zoom scale so stroke/pin accents stay crisp */
  zoomScale?: number;
  onSelectPart: (partId: number) => void;
  onHoverPart: (partId: number | null) => void;
  className?: string;
}

/** Shared smooth anatomical standing human silhouette (center x=190, y=28..654) */
const BODY_SILHOUETTE_PATH =
  'M 190 27 ' +
  'C 210 27 223 41 223 64 ' +
  'C 223 76 221 86 218 93 ' +
  'C 221 94 222 101 218 104 ' +
  'C 214 109 208 115 203 118 ' +
  'L 204 134 ' +
  'C 217 139 240 144 256 151 ' +
  'C 271 158 278 172 281 193 ' +
  'L 291 258 L 306 330 ' +
  'C 311 344 318 358 322 372 ' +
  'C 324 380 319 387 315 386 ' +
  'C 312 390 307 390 304 385 ' +
  'C 300 388 296 384 296 376 ' +
  'L 292 356 L 285 362 C 281 364 278 359 281 353 L 286 336 ' +
  'L 266 266 L 253 206 ' +
  'C 249 208 247 215 246 226 ' +
  'L 242 268 C 239 292 238 308 242 329 ' +
  'C 246 349 250 370 248 395 ' +
  'L 242 468 C 240 487 238 498 237 510 ' +
  'C 239 532 238 558 233 584 L 228 621 ' +
  'C 235 631 247 640 249 648 ' +
  'C 250 653 242 655 231 654 ' +
  'L 213 652 C 207 651 205 645 207 635 ' +
  'L 209 616 L 204 562 C 202 536 202 516 203 502 ' +
  'L 198 430 C 196 408 194 398 190 397 ' +
  'C 186 398 184 408 182 430 L 177 502 ' +
  'C 178 516 178 536 176 562 L 171 616 ' +
  'L 173 635 C 175 645 173 651 167 652 ' +
  'L 149 654 C 138 655 130 653 131 648 ' +
  'C 133 640 145 631 152 621 L 147 584 ' +
  'C 142 558 141 532 143 510 ' +
  'C 142 498 140 487 138 468 L 132 395 ' +
  'C 130 370 134 349 138 329 ' +
  'C 142 308 141 292 138 268 L 134 226 ' +
  'C 133 215 131 208 127 206 L 114 266 L 94 336 ' +
  'L 99 353 C 102 359 99 364 95 362 L 88 356 ' +
  'L 84 376 C 84 384 80 388 76 385 ' +
  'C 73 390 68 390 65 386 C 61 387 56 380 58 372 ' +
  'C 62 358 69 344 74 330 L 89 258 L 99 193 ' +
  'C 102 172 109 158 124 151 ' +
  'C 140 144 163 139 176 134 L 177 118 ' +
  'C 172 115 166 109 162 104 ' +
  'C 158 101 159 94 162 93 ' +
  'C 159 86 157 76 157 64 ' +
  'C 157 41 170 27 190 27 Z';

const REGION_TICKS: ReadonlyArray<{ label: string; yTop: number; yMid: number }> = [
  { label: 'Đầu', yTop: 28, yMid: 72 },
  { label: 'Ngực', yTop: 140, yMid: 196 },
  { label: 'Bụng', yTop: 248, yMid: 296 },
  { label: 'Chậu', yTop: 344, yMid: 374 },
  { label: 'Tứ chi', yTop: 405, yMid: 528 },
];

export const BodyAtlasSvg: React.FC<BodyAtlasSvgProps> = React.memo(
  ({
    activePart,
    hoveredPartId,
    contemplatedSet,
    layerOpacities,
    showAllPins,
    showScanLine,
    isGuidedRunning,
    isDark,
    reducedMotion,
    yawDeg = 0,
    zoomScale = 1,
    onSelectPart,
    onHoverPart,
    className = '',
  }) => {
    const uid = useId().replace(/:/g, '');
    const orientation = getAtlasOrientation(yawDeg);
    const { isPosterior, lateralWeight, sinYaw } = orientation;
    const parallax = computeLayerParallaxX(sinYaw, isPosterior);
    const screenAnchorX = (ax: number) => (isPosterior ? ATLAS_VIEWBOX_W - ax : ax);
    const focusedId = hoveredPartId ?? activePart.id;
    const focusedPart =
      hoveredPartId !== null
        ? (BODY_PARTS_32.find((p) => p.id === hoveredPartId) ?? activePart)
        : activePart;
    const focusedScreenX = screenAnchorX(focusedPart.anchorX);

    const palette = isDark
      ? {
          outline: '#7B8579',
          outlineGhost: 'rgba(182, 194, 178, 0.28)',
          skinA: '#554D43',
          skinB: '#3E3830',
          hair: '#24201C',
          hairStroke: '#8F8578',
          muscle: '#8C534E',
          muscleStroke: '#B67B75',
          tendon: '#B7B0A1',
          bone: '#C9C2B3',
          boneShade: '#8F887A',
          marrow: '#B55B4A',
          lung: '#9A6C6B',
          heart: '#9E404A',
          liver: '#7A493C',
          spleen: '#6D4B5E',
          stomach: '#A36F5B',
          kidney: '#7D4B45',
          colon: '#976E5E',
          smallInt: '#AE8270',
          mesentery: '#9D8C63',
          membrane: '#A79F90',
          feces: '#634E3F',
          brain: '#B59B95',
          bile: '#618A52',
          bloodArt: '#B74B56',
          bloodVein: '#5A7D9B',
          fat: '#B49A57',
          water: '#73ABC2',
          synovial: '#C7B26E',
          urine: '#B9A45A',
          pus: '#C4B374',
          accent: '#DF8B78',
          accentSoft: 'rgba(223, 139, 120, 0.26)',
          sage: '#8CB091',
          rulerText: 'rgba(224, 219, 206, 0.5)',
          rulerLine: 'rgba(224, 219, 206, 0.14)',
          calloutBg: 'rgba(32, 31, 27, 0.94)',
          calloutBorder: 'rgba(162, 185, 165, 0.48)',
          calloutInk: '#F0EAE0',
          calloutSub: '#BEB5A7',
        }
      : {
          outline: '#736A5C',
          outlineGhost: 'rgba(92, 86, 74, 0.28)',
          skinA: '#EFE0CE',
          skinB: '#DEC8B0',
          hair: '#3A332D',
          hairStroke: '#574E45',
          muscle: '#B97269',
          muscleStroke: '#8F5048',
          tendon: '#E7E0CF',
          bone: '#F1ECE2',
          boneShade: '#B9B09F',
          marrow: '#BA5C4B',
          lung: '#CFA09C',
          heart: '#8F323E',
          liver: '#8B5140',
          spleen: '#734E63',
          stomach: '#C78B72',
          kidney: '#7D4842',
          colon: '#BE907D',
          smallInt: '#D6AA97',
          mesentery: '#DEC994',
          membrane: '#D7CCB9',
          feces: '#785D4A',
          brain: '#D8BEB7',
          bile: '#537E45',
          bloodArt: '#A23C47',
          bloodVein: '#4B6C89',
          fat: '#E0C57B',
          water: '#5690A9',
          synovial: '#D4BE73',
          urine: '#C8B25D',
          pus: '#CFC07D',
          accent: '#8B2635',
          accentSoft: 'rgba(139, 38, 53, 0.17)',
          sage: '#4F7258',
          rulerText: 'rgba(72, 68, 59, 0.52)',
          rulerLine: 'rgba(72, 68, 59, 0.14)',
          calloutBg: 'rgba(255, 253, 248, 0.96)',
          calloutBorder: 'rgba(79, 114, 88, 0.42)',
          calloutInk: '#2B2A26',
          calloutSub: '#6B6559',
        };

    const isFocused = (id: number) => focusedId === id;
    const transitionStyle = reducedMotion
      ? undefined
      : { transition: 'opacity 260ms cubic-bezier(0.16, 1, 0.3, 1)' };

    const bindPart = (id: number) => ({
      'data-part-id': id,
      role: 'button' as const,
      tabIndex: -1,
      className: 'cursor-pointer outline-none',
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        onSelectPart(id);
      },
      onMouseEnter: () => onHoverPart(id),
      onMouseLeave: () => onHoverPart(null),
    });

    const strokeFor = (id: number, fallback: string, baseWidth = 0.85) => ({
      stroke: isFocused(id) ? palette.accent : fallback,
      strokeWidth: isFocused(id) ? baseWidth + 1.35 : baseWidth,
    });

    // Smart auto-sized callout plate (flips side with posterior rotation, always un-mirrored)
    const onLeft = isPosterior
      ? focusedPart.calloutSide === 'right'
      : focusedPart.calloutSide === 'left';
    const shortCalloutName =
      focusedPart.name.length > 14 ? `${focusedPart.name.slice(0, 13)}…` : focusedPart.name;
    const codeText = String(focusedPart.id).padStart(2, '0');
    const subText = `${focusedPart.pali} · ${focusedPart.element === 'earth' ? 'Địa' : 'Thủy'}`;
    const estTitlePx = 28 + shortCalloutName.length * 5.6;
    const estSubPx = 16 + subText.length * 4.2;
    const boxW = Math.max(92, Math.min(126, Math.ceil(Math.max(estTitlePx, estSubPx))));
    const boxH = 35;
    const boxX = onLeft ? 6 : ATLAS_VIEWBOX_W - boxW - 6;
    const boxY = Math.max(12, Math.min(680 - boxH - 12, focusedPart.anchorY - boxH / 2));
    const boxCenterY = boxY + boxH / 2;
    const elbowX = onLeft ? boxX + boxW + 8 : boxX - 8;
    const lineStartX = onLeft ? boxX + boxW : boxX;
    const lineStartY = boxCenterY;
    // Gently scale down pins slightly when zoomed deep in so anatomy shows clearly
    const pinScale = zoomScale > 1.8 ? 0.84 : 1;
    const depthOffset = lateralWeight * (sinYaw >= 0 ? -7 : 7);

    return (
      <svg
        viewBox="0 0 380 680"
        role="img"
        aria-label={`Sơ đồ giải phẫu 32 thể trược — đang chọn phần ${activePart.id}: ${activePart.fullName} (${activePart.pali})`}
        className={`h-full w-full select-none ${className}`}
      >
        <defs>
          <clipPath id={`${uid}-body-clip`}>
            <path d={BODY_SILHOUETTE_PATH} />
          </clipPath>

          <linearGradient id={`${uid}-skin-grad`} x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0%" stopColor={palette.skinB} />
            <stop offset="46%" stopColor={palette.skinA} />
            <stop offset="100%" stopColor={palette.skinB} />
          </linearGradient>

          <linearGradient id={`${uid}-bone-grad`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={palette.boneShade} />
            <stop offset="50%" stopColor={palette.bone} />
            <stop offset="100%" stopColor={palette.boneShade} />
          </linearGradient>

          <radialGradient id={`${uid}-focus-halo`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={palette.accent} stopOpacity={isDark ? 0.42 : 0.3} />
            <stop offset="65%" stopColor={palette.accent} stopOpacity="0.08" />
            <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`${uid}-scan-grad`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.sage} stopOpacity="0" />
            <stop offset="50%" stopColor={palette.sage} stopOpacity={isDark ? 0.28 : 0.2} />
            <stop offset="100%" stopColor={palette.sage} stopOpacity="0" />
          </linearGradient>

          <radialGradient id={`${uid}-ground-shadow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={palette.outline} stopOpacity={isDark ? 0.26 : 0.16} />
            <stop offset="100%" stopColor={palette.outline} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Quiet archival background axis & vertical anatomical region ruler */}
        <g aria-hidden="true">
          <line
            x1="190"
            y1="16"
            x2="190"
            y2="664"
            stroke={palette.rulerLine}
            strokeWidth="0.75"
            strokeDasharray="2 5"
          />
          {REGION_TICKS.map((tick) => {
            const overlapsCallout = onLeft && Math.abs(tick.yMid - boxCenterY) < 28;
            return (
              <g key={tick.label} opacity={overlapsCallout ? 0.14 : 1}>
                <line
                  x1="10"
                  y1={tick.yTop}
                  x2="34"
                  y2={tick.yTop}
                  stroke={palette.rulerLine}
                  strokeWidth="0.75"
                />
                <text
                  x="10"
                  y={tick.yMid}
                  fill={palette.rulerText}
                  fontSize="8.2"
                  fontWeight="500"
                  letterSpacing="0.06em"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}
          <ellipse cx="190" cy="655" rx="76" ry="10" fill={`url(#${uid}-ground-shadow)`} />
        </g>

        {/* Subtle horizontal scan band when scanning head-to-toe or running guided session */}
        {showScanLine && (
          <g
            aria-hidden="true"
            style={
              reducedMotion
                ? undefined
                : {
                    transform: `translateY(${activePart.anchorY}px)`,
                    transition: 'transform 480ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }
            }
            transform={reducedMotion ? `translate(0, ${activePart.anchorY})` : undefined}
          >
            <rect x="46" y="-14" width="288" height="28" fill={`url(#${uid}-scan-grad)`} />
            <line
              x1="54"
              y1="0"
              x2="326"
              y2="0"
              stroke={palette.sage}
              strokeOpacity={isGuidedRunning ? 0.55 : 0.32}
              strokeWidth="0.9"
              strokeDasharray="3 4"
            />
          </g>
        )}

        {/* Sculptural lateral thickness cue while rotating near ±90° */}
        {lateralWeight > 0.04 && (
          <path
            d={BODY_SILHOUETTE_PATH}
            transform={`translate(${depthOffset.toFixed(2)}, 0)`}
            fill={palette.outline}
            fillOpacity={lateralWeight * (isDark ? 0.22 : 0.14)}
            stroke={palette.outlineGhost}
            strokeWidth="0.8"
          />
        )}

        {/* Anatomically mirrored container when viewing Posterior (Mặt sau) */}
        <g transform={isPosterior ? `translate(${ATLAS_VIEWBOX_W}, 0) scale(-1, 1)` : undefined}>
        {/* Always-present ultra-soft translucent silhouette backdrop for orientation */}
        <path
          d={BODY_SILHOUETTE_PATH}
          fill={palette.skinA}
          fillOpacity={isDark ? 0.12 : 0.22}
          stroke={palette.outlineGhost}
          strokeWidth="1.05"
        />

        {/* ===================================================================
            LAYER 1: SURFACE — Da (5), Tóc (1), Lông (2), Móng (3)
            =================================================================== */}
        <g
          transform={`translate(${parallax.surface.toFixed(2)}, 0)`}
          style={{
            opacity: layerOpacities.surface,
            pointerEvents: layerOpacities.surface < 0.08 ? 'none' : undefined,
            ...transitionStyle,
          }}
        >
          {/* #5 Da (skin envelope) */}
          <g {...bindPart(5)}>
            <path
              d={BODY_SILHOUETTE_PATH}
              fill={`url(#${uid}-skin-grad)`}
              {...strokeFor(5, palette.outline, 1.15)}
            />
            {isPosterior ? (
              /* Posterior surface contours: dorsal spine furrow, scapulae, gluteals, back of knees */
              <g
                fill="none"
                stroke={palette.outline}
                strokeLinecap="round"
              >
                <path d="M 190 124 L 190 342" strokeOpacity="0.34" strokeWidth="1.05" />
                <path
                  d="M 150 168 C 147 192 156 212 174 218 M 230 168 C 233 192 224 212 206 218"
                  strokeOpacity="0.28"
                  strokeWidth="1"
                />
                <path
                  d="M 141 372 Q 165 390 190 384 Q 215 390 239 372 M 190 346 L 190 386"
                  strokeOpacity="0.28"
                  strokeWidth="0.95"
                />
                <path
                  d="M 149 502 Q 159 506 169 502 M 211 502 Q 221 506 231 502"
                  strokeOpacity="0.24"
                  strokeWidth="0.85"
                />
                <path
                  d="M 161 598 L 160 632 M 219 598 L 220 632"
                  strokeOpacity="0.26"
                  strokeWidth="0.9"
                />
              </g>
            ) : (
              <>
                {/* Gentle meditative facial features & anatomical collar/navel lines */}
                <path
                  d="M 171 67 Q 177 64 182 67 M 198 67 Q 203 64 209 67"
                  fill="none"
                  stroke={palette.outline}
                  strokeOpacity="0.48"
                  strokeWidth="1.0"
                  strokeLinecap="round"
                />
                <path
                  d="M 172 72 Q 177 75 182 72 M 198 72 Q 203 75 208 72"
                  fill="none"
                  stroke={palette.outline}
                  strokeOpacity="0.65"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />
                <path
                  d="M 190 74 L 188 84 Q 190 86 193 84"
                  fill="none"
                  stroke={palette.outline}
                  strokeOpacity="0.42"
                  strokeWidth="0.9"
                  strokeLinecap="round"
                />
                <path
                  d="M 182 95 Q 190 99 198 95"
                  fill="none"
                  stroke={palette.outline}
                  strokeOpacity="0.52"
                  strokeWidth="1.05"
                  strokeLinecap="round"
                />
                {/* Clavicle, pectoralis & navel contour cues */}
                <path
                  d="M 152 154 Q 172 160 185 156 M 228 154 Q 208 160 195 156"
                  fill="none"
                  stroke={palette.outline}
                  strokeOpacity="0.32"
                  strokeWidth="1"
                  strokeLinecap="round"
                />
                <path
                  d="M 149 208 Q 168 218 186 208 M 231 208 Q 212 218 194 208"
                  fill="none"
                  stroke={palette.outline}
                  strokeOpacity="0.2"
                  strokeWidth="0.95"
                  strokeLinecap="round"
                />
                <circle cx="190" cy="311" r="2.2" fill={palette.outline} fillOpacity="0.35" />
                {/* Knee creases */}
                <path
                  d="M 150 500 Q 159 494 168 500 M 212 500 Q 221 494 230 500"
                  fill="none"
                  stroke={palette.outline}
                  strokeOpacity="0.22"
                  strokeWidth="0.9"
                />
              </>
            )}
          </g>

          {/* #1 Tóc (head hair crown & fine strands — full occipital drape on back view) */}
          <g {...bindPart(1)}>
            {isPosterior ? (
              <>
                <path
                  d="M 157 68 C 155 38 170 22 190 22 C 210 22 225 38 223 68 C 222 86 216 100 206 108 C 196 104 184 104 174 108 C 164 100 158 86 157 68 Z"
                  fill={palette.hair}
                  {...strokeFor(1, palette.hairStroke, 0.9)}
                />
                <path
                  d="M 166 44 Q 190 30 214 44 M 164 62 Q 190 50 216 62 M 168 82 Q 190 74 212 82 M 190 28 L 190 100"
                  fill="none"
                  stroke={palette.hairStroke}
                  strokeOpacity="0.48"
                  strokeWidth="0.7"
                />
              </>
            ) : (
              <>
                <path
                  d="M 157 62 C 155 37 170 22 190 22 C 210 22 225 37 223 62 C 221 51 215 44 207 42 C 197 45 183 45 173 42 C 165 44 159 51 157 62 Z"
                  fill={palette.hair}
                  {...strokeFor(1, palette.hairStroke, 0.9)}
                />
                <path
                  d="M 166 40 Q 178 28 190 27 Q 204 28 214 40 M 174 42 Q 186 32 199 34"
                  fill="none"
                  stroke={palette.hairStroke}
                  strokeOpacity="0.55"
                  strokeWidth="0.7"
                />
              </>
            )}
          </g>

          {/* #2 Lông (fine body hair strokes on forearms & lower legs) */}
          <g {...bindPart(2)}>
            <circle cx="93" cy="282" r="17" fill="transparent" />
            {[
              [99, 266], [92, 272], [87, 281], [95, 286], [89, 294], [97, 299], [85, 306],
              [281, 268], [287, 276], [283, 286], [290, 292],
              [152, 548], [160, 558], [154, 570], [162, 580],
              [224, 548], [218, 560], [225, 572], [219, 582],
            ].map(([hx, hy], idx) => (
              <line
                key={idx}
                x1={hx}
                y1={hy}
                x2={hx + (hx < 190 ? -3.2 : 3.2)}
                y2={hy + 4.4}
                stroke={isFocused(2) ? palette.accent : palette.hairStroke}
                strokeWidth={isFocused(2) ? 1.5 : 0.85}
                strokeLinecap="round"
                opacity={isFocused(2) ? 1 : 0.72}
              />
            ))}
          </g>

          {/* #3 Móng (20 fingernail & toenail tips) */}
          <g {...bindPart(3)}>
            <circle cx="65" cy="382" r="18" fill="transparent" />
            {[
              [59, 377], [65, 385], [71, 386], [78, 384], [95, 360],
              [321, 377], [315, 385], [309, 386], [302, 384], [285, 360],
              [134, 650], [140, 652], [146, 653], [152, 652], [158, 651],
              [246, 650], [240, 652], [234, 653], [228, 652], [222, 651],
            ].map(([nx, ny], idx) => (
              <ellipse
                key={idx}
                cx={nx}
                cy={ny}
                rx={isFocused(3) ? 2.6 : 1.9}
                ry={isFocused(3) ? 3.2 : 2.3}
                fill={palette.bone}
                stroke={isFocused(3) ? palette.accent : palette.outline}
                strokeWidth={isFocused(3) ? 1.4 : 0.65}
              />
            ))}
          </g>
        </g>

        {/* ===================================================================
            LAYER 2: MUSCLE & TENDONS — Thịt (6), Gân (7), plus Mỡ (25) cushion
            =================================================================== */}
        <g
          clipPath={`url(#${uid}-body-clip)`}
          transform={`translate(${parallax.muscle.toFixed(2)}, 0)`}
          style={{
            opacity: layerOpacities.muscle,
            pointerEvents: layerOpacities.muscle < 0.08 ? 'none' : undefined,
            ...transitionStyle,
          }}
        >
          {/* #6 Thịt (striated skeletal muscle groups) */}
          <g {...bindPart(6)}>
            {/* Neck sternocleidomastoid */}
            <path
              d="M 178 117 L 185 151 L 173 148 Z M 202 117 L 195 151 L 207 148 Z"
              fill={palette.muscle}
              fillOpacity="0.84"
              {...strokeFor(6, palette.muscleStroke, 0.7)}
            />
            {/* Deltoids & pectorals */}
            <path
              d="M 188 158 C 170 156 150 158 140 169 C 138 189 144 205 162 209 C 176 211 186 206 188 197 Z"
              fill={palette.muscle}
              fillOpacity="0.88"
              {...strokeFor(6, palette.muscleStroke, 0.75)}
            />
            <path
              d="M 192 158 C 210 156 230 158 240 169 C 242 189 236 205 218 209 C 204 211 194 206 192 197 Z"
              fill={palette.muscle}
              fillOpacity="0.88"
              {...strokeFor(6, palette.muscleStroke, 0.75)}
            />
            {/* Arms: deltoid, biceps, forearm flexors */}
            <path
              d="M 136 152 C 115 156 105 170 101 196 L 122 204 C 127 188 134 176 140 169 Z"
              fill={palette.muscle}
              fillOpacity="0.92"
              {...strokeFor(6, palette.muscleStroke, 0.75)}
            />
            <path
              d="M 101 198 C 94 222 93 245 96 263 L 112 263 C 119 243 123 221 122 204 Z"
              fill={palette.muscle}
              fillOpacity="0.94"
              {...strokeFor(6, palette.muscleStroke, 0.8)}
            />
            <path
              d="M 244 152 C 265 156 275 170 279 196 L 258 204 C 253 188 246 176 240 169 Z"
              fill={palette.muscle}
              fillOpacity="0.92"
              {...strokeFor(6, palette.muscleStroke, 0.75)}
            />
            <path
              d="M 279 198 C 286 222 287 245 284 263 L 268 263 C 261 243 257 221 258 204 Z"
              fill={palette.muscle}
              fillOpacity="0.94"
              {...strokeFor(6, palette.muscleStroke, 0.8)}
            />
            {/* Forearms */}
            <path
              d="M 94 266 L 83 324 L 94 326 L 111 268 Z M 286 266 L 297 324 L 286 326 L 269 268 Z"
              fill={palette.muscle}
              fillOpacity="0.82"
              {...strokeFor(6, palette.muscleStroke, 0.65)}
            />
            {/* Abdominal rectus & obliques */}
            {[224, 250, 276, 304].map((ry) => (
              <React.Fragment key={ry}>
                <rect x="169" y={ry} width="18" height="20" rx="6" fill={palette.muscle} fillOpacity="0.72" />
                <rect x="193" y={ry} width="18" height="20" rx="6" fill={palette.muscle} fillOpacity="0.72" />
              </React.Fragment>
            ))}
            <path
              d="M 140 218 L 164 226 L 164 326 L 143 328 Z M 240 218 L 216 226 L 216 326 L 237 328 Z"
              fill={palette.muscle}
              fillOpacity="0.58"
            />
            {/* Quadriceps & calves */}
            <path
              d="M 136 378 C 145 362 178 368 184 398 L 174 492 L 145 492 Z"
              fill={palette.muscle}
              fillOpacity="0.86"
              {...strokeFor(6, palette.muscleStroke, 0.7)}
            />
            <path
              d="M 244 378 C 235 362 202 368 196 398 L 206 492 L 235 492 Z"
              fill={palette.muscle}
              fillOpacity="0.86"
              {...strokeFor(6, palette.muscleStroke, 0.7)}
            />
            <path
              d="M 146 516 C 142 544 146 576 156 604 L 168 604 C 174 574 176 544 172 516 Z"
              fill={palette.muscle}
              fillOpacity="0.84"
              {...strokeFor(6, palette.muscleStroke, 0.65)}
            />
            <path
              d="M 234 516 C 238 544 234 576 224 604 L 212 604 C 206 574 204 544 208 516 Z"
              fill={palette.muscle}
              fillOpacity="0.84"
              {...strokeFor(6, palette.muscleStroke, 0.65)}
            />
            {/* Fine fiber striations */}
            <g stroke={palette.bone} strokeOpacity="0.28" strokeWidth="0.65" fill="none">
              <path d="M 148 173 L 184 178 M 146 186 L 184 188 M 151 198 L 183 197" />
              <path d="M 232 173 L 196 178 M 234 186 L 196 188 M 229 198 L 197 197" />
              <path d="M 106 205 L 103 255 M 114 208 L 109 255" />
              <path d="M 274 205 L 277 255 M 266 208 L 271 255" />
              <path d="M 154 398 L 154 478 M 166 402 L 164 478" />
              <path d="M 226 398 L 226 478 M 214 402 L 216 478" />
            </g>
          </g>

          {/* #7 Gân (sinews / tendons at wrists, elbows, linea alba, knees, Achilles/ankles) */}
          <g {...bindPart(7)}>
            <circle cx="295" cy="326" r="18" fill="transparent" />
            <g
              fill="none"
              stroke={isFocused(7) ? palette.accent : palette.tendon}
              strokeWidth={isFocused(7) ? 2.4 : 1.7}
              strokeLinecap="round"
            >
              {/* Linea alba & inguinal */}
              <path d="M 190 212 L 190 342 M 144 352 Q 168 370 190 374 Q 212 370 236 352" />
              {/* Left & right forearm/wrist flexor tendons */}
              <path d="M 90 306 L 78 360 M 86 308 L 70 364 M 94 312 L 84 358" />
              <path d="M 290 306 L 302 360 M 294 308 L 310 364 M 286 312 L 296 358" />
              {/* Shoulder & elbow attachment bands */}
              <path d="M 103 262 L 107 278 M 277 262 L 273 278" />
              {/* Patellar tendons */}
              <path d="M 159 482 L 159 522 M 221 482 L 221 522" />
              {/* Ankle / Achilles & foot extensor tendons */}
              <path d="M 162 596 L 158 638 M 157 602 L 146 644" />
              <path d="M 218 596 L 222 638 M 223 602 L 234 644" />
            </g>
          </g>
        </g>

        {/* ===================================================================
            LAYER 3: SKELETON & MARROW — Xương (8), Răng (4), Tủy xương (9)
            =================================================================== */}
        <g
          transform={`translate(${parallax.skeleton.toFixed(2)}, 0)`}
          style={{
            opacity: layerOpacities.skeleton,
            pointerEvents: layerOpacities.skeleton < 0.08 ? 'none' : undefined,
            ...transitionStyle,
          }}
        >
          {/* #8 Xương (articulated skull, spine, ribs, pelvis, limb bones) */}
          <g {...bindPart(8)}>
            {/* Skull cranium & jaw */}
            <path
              d="M 190 33 C 208 33 219 46 219 65 C 219 77 215 86 209 92 L 207 104 C 204 111 198 114 190 114 C 182 114 176 111 173 104 L 171 92 C 165 86 161 77 161 65 C 161 46 172 33 190 33 Z"
              fill={palette.bone}
              fillOpacity="0.88"
              {...strokeFor(8, palette.boneShade, 0.95)}
            />
            {isPosterior ? (
              /* Posterior occipital suture + scapulae shoulder blades */
              <>
                <path
                  d="M 171 78 Q 190 66 209 78 M 190 36 L 190 68"
                  fill="none"
                  stroke={palette.boneShade}
                  strokeOpacity="0.5"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
                <path
                  d="M 140 162 L 176 166 L 166 216 Q 150 212 140 162 Z M 240 162 L 204 166 L 214 216 Q 230 212 240 162 Z"
                  fill={palette.bone}
                  fillOpacity="0.92"
                  {...strokeFor(8, palette.boneShade, 0.9)}
                />
              </>
            ) : (
              <>
                {/* Eye sockets & nasal aperture */}
                <ellipse cx="178" cy="72" rx="7.2" ry="5.6" fill={palette.outline} fillOpacity="0.28" />
                <ellipse cx="202" cy="72" rx="7.2" ry="5.6" fill={palette.outline} fillOpacity="0.28" />
                <path d="M 190 76 L 186 86 L 194 86 Z" fill={palette.outline} fillOpacity="0.28" />
              </>
            )}

            {/* Cervical, thoracic & lumbar spine */}
            {Array.from({ length: 18 }, (_, i) => {
              const vy = 118 + i * 12.6;
              const vw = i < 4 ? 10 : i < 12 ? 12 : 14;
              return (
                <rect
                  key={i}
                  x={190 - vw / 2}
                  y={vy}
                  width={vw}
                  height="8.5"
                  rx="2.6"
                  fill={palette.bone}
                  stroke={isFocused(8) ? palette.accent : palette.boneShade}
                  strokeWidth={isFocused(8) ? 1.1 : 0.65}
                />
              );
            })}

            {/* Clavicles */}
            <path
              d="M 186 153 Q 162 146 130 156 M 194 153 Q 218 146 250 156"
              fill="none"
              stroke={isFocused(8) ? palette.accent : palette.bone}
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <path
              d="M 186 153 Q 162 146 130 156 M 194 153 Q 218 146 250 156"
              fill="none"
              stroke={palette.boneShade}
              strokeWidth="0.7"
              strokeLinecap="round"
            />

            {/* Sternum (anterior) or spinous process dorsal ridge (posterior) */}
            {!isPosterior ? (
              <path
                d="M 185 154 L 195 154 L 194 218 L 190 227 L 186 218 Z"
                fill={palette.bone}
                {...strokeFor(8, palette.boneShade, 0.75)}
              />
            ) : (
              <line
                x1="190"
                y1="120"
                x2="190"
                y2="342"
                stroke={isFocused(8) ? palette.accent : palette.boneShade}
                strokeWidth="2.1"
                strokeDasharray="4 8.6"
                strokeLinecap="round"
              />
            )}

            {/* 9 visible graceful curved rib pairs */}
            {[
              [162, 34, 8], [172, 42, 10], [183, 47, 11], [194, 50, 12],
              [206, 51, 13], [218, 49, 13], [230, 46, 12], [242, 41, 10], [253, 35, 8],
            ].map(([ry, rx, drop], idx) => (
              <g
                key={idx}
                fill="none"
                stroke={isFocused(8) ? palette.accent : palette.bone}
                strokeWidth={idx < 6 ? 3.9 : 3.2}
                strokeLinecap="round"
              >
                <path
                  d={`M ${190 - 5} ${ry} C ${190 - rx * 0.72} ${ry - 2} ${190 - rx} ${ry + drop * 0.45} ${190 - rx + (idx > 5 ? 9 : 2)} ${ry + drop}`}
                />
                <path
                  d={`M ${190 + 5} ${ry} C ${190 + rx * 0.72} ${ry - 2} ${190 + rx} ${ry + drop * 0.45} ${190 + rx - (idx > 5 ? 9 : 2)} ${ry + drop}`}
                />
              </g>
            ))}

            {/* Pelvis (iliac crests & sacrum) */}
            <path
              d="M 190 340 C 174 334 148 332 141 349 C 138 364 146 384 160 392 C 171 395 181 388 186 382 L 194 382 C 199 388 209 395 220 392 C 234 384 242 364 239 349 C 232 332 206 334 190 340 Z"
              fill={palette.bone}
              fillOpacity="0.92"
              {...strokeFor(8, palette.boneShade, 0.95)}
            />
            <ellipse cx="168" cy="376" rx="9" ry="7" fill={palette.skinB} fillOpacity="0.35" />
            <ellipse cx="212" cy="376" rx="9" ry="7" fill={palette.skinB} fillOpacity="0.35" />

            {/* Arm bones (humerus, radius, ulna) */}
            <g
              stroke={isFocused(8) ? palette.accent : palette.bone}
              strokeWidth="6.5"
              strokeLinecap="round"
              fill="none"
            >
              <line x1="122" y1="166" x2="104" y2="262" />
              <line x1="258" y1="166" x2="276" y2="262" />
            </g>
            <g
              stroke={isFocused(8) ? palette.accent : palette.bone}
              strokeWidth="3.6"
              strokeLinecap="round"
              fill="none"
            >
              <line x1="101" y1="268" x2="80" y2="342" />
              <line x1="107" y1="270" x2="88" y2="344" />
              <line x1="279" y1="268" x2="300" y2="342" />
              <line x1="273" y1="270" x2="292" y2="344" />
            </g>

            {/* Femurs (viewer's left + right) */}
            <path
              d="M 154 385 L 164 385 L 166 492 L 152 492 Z M 216 385 L 226 385 L 228 492 L 214 492 Z"
              fill={`url(#${uid}-bone-grad)`}
              {...strokeFor(8, palette.boneShade, 0.8)}
            />
            <circle cx="159" cy="385" r="7.5" fill={palette.bone} stroke={palette.boneShade} strokeWidth="0.7" />
            <circle cx="221" cy="385" r="7.5" fill={palette.bone} stroke={palette.boneShade} strokeWidth="0.7" />
            {/* Patellae (kneecaps) */}
            <ellipse cx="159" cy="500" rx="7.5" ry="6.2" fill={palette.bone} stroke={palette.boneShade} strokeWidth="0.75" />
            <ellipse cx="221" cy="500" rx="7.5" ry="6.2" fill={palette.bone} stroke={palette.boneShade} strokeWidth="0.75" />

            {/* Tibiae & fibulae */}
            <g
              stroke={isFocused(8) ? palette.accent : palette.bone}
              strokeWidth="6.4"
              strokeLinecap="round"
            >
              <line x1="160" y1="511" x2="162" y2="622" />
              <line x1="220" y1="511" x2="218" y2="622" />
            </g>
            <g
              stroke={isFocused(8) ? palette.accent : palette.boneShade}
              strokeWidth="2.4"
              strokeLinecap="round"
            >
              <line x1="151" y1="516" x2="154" y2="620" />
              <line x1="229" y1="516" x2="226" y2="620" />
            </g>
            {/* Foot skeletal arches */}
            <path
              d="M 162 624 L 139 648 L 165 648 Z M 218 624 L 241 648 L 215 648 Z"
              fill={palette.bone}
              fillOpacity="0.82"
              stroke={palette.boneShade}
              strokeWidth="0.7"
            />
          </g>

          {/* #4 Răng (upper & lower dental arch) */}
          <g {...bindPart(4)}>
            <rect
              x="179"
              y="91.5"
              width="22"
              height="9"
              rx="3"
              fill="#FAF8F2"
              {...strokeFor(4, palette.outline, 0.9)}
            />
            <line x1="180" y1="96" x2="200" y2="96" stroke={palette.outline} strokeWidth="0.6" />
            {[183.5, 187, 190, 193, 196.5].map((tx) => (
              <line
                key={tx}
                x1={tx}
                y1="92"
                x2={tx}
                y2="100"
                stroke={palette.outline}
                strokeOpacity="0.45"
                strokeWidth="0.55"
              />
            ))}
          </g>

          {/* #9 Tủy / tủy xương (longitudinal cutaway window inside left femur shaft) */}
          <g {...bindPart(9)}>
            <rect
              x="154.5"
              y="412"
              width="9"
              height="66"
              rx="4.2"
              fill={palette.marrow}
              {...strokeFor(9, palette.boneShade, 0.9)}
            />
            <line
              x1="159"
              y1="418"
              x2="159"
              y2="472"
              stroke="#E7B779"
              strokeWidth="2.1"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
            {/* Secondary hint in right femur */}
            <rect
              x="219"
              y="424"
              width="4"
              height="42"
              rx="2"
              fill={palette.marrow}
              fillOpacity={isFocused(9) ? 0.9 : 0.45}
            />
          </g>
        </g>

        {/* ===================================================================
            LAYER 4: INTERNAL ORGANS — Óc (32), Phổi (15), Tim (11), Màng (13),
            Gan (12), Lá lách (14), Thận (10), Bao tử (18), Ruột già (16),
            Ruột non/màng ruột (17), Phân (19)
            =================================================================== */}
        <g
          transform={`translate(${parallax.organs.toFixed(2)}, 0)`}
          style={{
            opacity: layerOpacities.organs,
            pointerEvents: layerOpacities.organs < 0.08 ? 'none' : undefined,
            ...transitionStyle,
          }}
        >
          {/* #32 Óc / não tủy (folded cerebral hemispheres inside skull vault) */}
          <g {...bindPart(32)}>
            <path
              d="M 190 36 C 175 36 165 45 165 57 C 165 65 172 70 183 69 L 190 66 L 197 69 C 208 70 215 65 215 57 C 215 45 205 36 190 36 Z"
              fill={palette.brain}
              {...strokeFor(32, palette.outline, 0.85)}
            />
            {/* Gyri / sulci meditative folds */}
            <path
              d="M 190 38 L 190 65 M 172 48 Q 178 44 185 49 M 169 57 Q 177 53 186 59 M 195 49 Q 202 44 208 48 M 194 59 Q 203 53 211 57"
              fill="none"
              stroke={palette.outline}
              strokeOpacity="0.48"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          </g>

          {/* #10 Thận (paired retroperitoneal bean kidneys + fine ureters) */}
          <g {...bindPart(10)}>
            <path
              d="M 157 279 C 147 279 144 291 146 300 C 148 308 156 310 162 306 C 165 303 163 298 160 294 C 163 290 164 281 157 279 Z"
              fill={palette.kidney}
              {...strokeFor(10, palette.outline, 0.85)}
            />
            <path
              d="M 223 282 C 233 282 236 294 234 303 C 232 311 224 313 218 309 C 215 306 217 301 220 297 C 217 293 216 284 223 282 Z"
              fill={palette.kidney}
              {...strokeFor(10, palette.outline, 0.85)}
            />
            <path
              d="M 161 298 Q 171 334 181 364 M 219 301 Q 209 336 196 364"
              fill="none"
              stroke={palette.membrane}
              strokeWidth="1.6"
              strokeOpacity="0.7"
            />
          </g>

          {/* Trachea stem behind lungs */}
          <rect
            x="186"
            y="126"
            width="8"
            height="42"
            rx="3.5"
            fill={palette.membrane}
            stroke={palette.outline}
            strokeWidth="0.55"
          />

          {/* #15 Phổi (two lobed spongy lungs with gentle bronchial sketch) */}
          <g {...bindPart(15)}>
            {/* Right lung (viewer's left, 3 lobes) */}
            <path
              d="M 183 162 C 166 164 150 183 147 212 C 145 227 148 238 161 239 C 171 239 179 234 183 226 Z"
              fill={palette.lung}
              {...strokeFor(15, palette.outline, 0.85)}
            />
            {/* Left lung (viewer's right, 2 lobes + cardiac notch) */}
            <path
              d="M 197 162 C 214 164 230 183 233 212 C 235 227 232 238 219 239 C 211 239 205 234 202 226 C 209 218 208 202 197 198 Z"
              fill={palette.lung}
              {...strokeFor(15, palette.outline, 0.85)}
            />
            {/* Fine lobe fissures & bronchioles */}
            <path
              d="M 150 206 Q 166 202 182 208 M 156 191 L 179 193 M 230 208 Q 214 204 204 214"
              fill="none"
              stroke={palette.outline}
              strokeOpacity="0.34"
              strokeWidth="0.75"
            />
          </g>

          {/* #11 Tim (heart nestled between lungs, leaning slightly to viewer's right) */}
          <g {...bindPart(11)}>
            <path
              d="M 192 188 C 192 180 201 178 202 186"
              fill="none"
              stroke={palette.heart}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M 190 190 C 181 190 177 200 180 211 C 184 221 194 229 202 231 C 209 229 212 217 209 205 C 207 194 199 189 190 190 Z"
              fill={palette.heart}
              {...strokeFor(11, palette.outline, 0.9)}
            />
            <path
              d="M 188 197 Q 194 207 200 223"
              fill="none"
              stroke={palette.bone}
              strokeOpacity="0.32"
              strokeWidth="0.9"
            />
          </g>

          {/* #13 Màng / hoành cách mô / màng bao nội tạng (arched diaphragm + pleura sheen) */}
          <g {...bindPart(13)}>
            <path
              d="M 144 246 C 156 232 178 232 190 239 C 202 232 224 232 236 246 C 224 242 204 243 190 248 C 176 243 156 242 144 246 Z"
              fill={palette.membrane}
              fillOpacity="0.92"
              {...strokeFor(13, palette.outline, 0.95)}
            />
            {/* Delicate pleural outline when focused */}
            {isFocused(13) && (
              <path
                d="M 145 236 C 144 190 162 158 190 158 C 218 158 236 190 235 236"
                fill="none"
                stroke={palette.accent}
                strokeWidth="1.4"
                strokeDasharray="3 3"
              />
            )}
          </g>

          {/* #14 Lá lách (spleen tucked high-lateral on viewer's right) */}
          <g {...bindPart(14)}>
            <path
              d="M 225 251 C 234 251 238 261 235 271 C 232 278 224 278 222 271 C 220 264 220 254 225 251 Z"
              fill={palette.spleen}
              {...strokeFor(14, palette.outline, 0.85)}
            />
          </g>

          {/* #18 Bụng / bao tử / thức ăn mới (J-shaped stomach on viewer's right) */}
          <g {...bindPart(18)}>
            <path
              d="M 193 248 C 193 256 189 266 193 277 C 197 288 214 291 222 281 C 229 272 226 254 214 249 C 206 246 201 253 199 258 C 197 255 198 249 197 246 Z"
              fill={palette.stomach}
              {...strokeFor(18, palette.outline, 0.85)}
            />
            <path
              d="M 200 265 Q 208 279 218 272"
              fill="none"
              stroke={palette.bone}
              strokeOpacity="0.34"
              strokeWidth="0.9"
            />
          </g>

          {/* #12 Gan (large wedged liver on viewer's left = body's right upper quadrant) */}
          <g {...bindPart(12)}>
            <path
              d="M 146 254 C 154 242 184 242 204 250 C 201 259 186 268 171 276 C 158 283 147 283 145 272 C 144 265 144 259 146 254 Z"
              fill={palette.liver}
              {...strokeFor(12, palette.outline, 0.9)}
            />
            <path
              d="M 179 246 L 176 266"
              fill="none"
              stroke={palette.membrane}
              strokeOpacity="0.5"
              strokeWidth="0.9"
            />
          </g>

          {/* #16 Ruột / ruột già (haustrated colon frame) */}
          <g {...bindPart(16)}>
            <path
              d="M 157 343 C 149 343 147 334 150 326 C 147 318 148 307 151 299 C 149 291 155 286 164 288 C 173 285 184 287 192 290 C 201 286 213 286 221 289 C 229 289 233 296 230 304 C 234 313 233 324 229 332 C 231 341 224 347 215 346 L 207 345 L 210 335 C 216 335 219 329 218 320 C 219 311 218 302 213 299 C 201 298 181 299 165 299 C 161 305 161 318 162 330 C 163 338 162 343 157 343 Z"
              fill={palette.colon}
              {...strokeFor(16, palette.outline, 0.85)}
            />
          </g>

          {/* #17 Màng ruột / ruột non (mesentery backdrop + coiled central loops) */}
          <g {...bindPart(17)}>
            {/* Delicate mesenteric fan supporting small intestine */}
            <ellipse
              cx="190"
              cy="321"
              rx="25"
              ry="19"
              fill={palette.mesentery}
              fillOpacity="0.5"
            />
            <path
              d="M 171 307 C 181 301 196 301 207 307 C 212 311 208 317 199 316 C 188 315 174 315 169 320 C 166 325 174 329 185 327 C 197 325 211 327 210 333 C 209 339 196 339 184 337 C 174 336 168 339 173 343 C 181 347 196 346 205 343"
              fill="none"
              stroke={isFocused(17) ? palette.accent : palette.smallInt}
              strokeWidth={isFocused(17) ? 8.6 : 7.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 171 307 C 181 301 196 301 207 307 C 212 311 208 317 199 316 C 188 315 174 315 169 320 C 166 325 174 329 185 327 C 197 325 211 327 210 333 C 209 339 196 339 184 337 C 174 336 168 339 173 343 C 181 347 196 346 205 343"
              fill="none"
              stroke={palette.outline}
              strokeOpacity="0.32"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          </g>

          {/* #19 Phân / uế vật (lower sigmoid / rectal segment — dignified schematic) */}
          <g {...bindPart(19)}>
            <path
              d="M 213 344 C 207 351 197 350 194 358 L 193 374 C 193 378 198 378 199 374 L 201 360 C 204 356 213 355 217 348 Z"
              fill={palette.feces}
              {...strokeFor(19, palette.outline, 0.85)}
            />
          </g>
        </g>

        {/* ===================================================================
            LAYER 5: FLUIDS & SECRETIONS (Thủy đại 20–31)
            =================================================================== */}
        <g
          transform={`translate(${parallax.fluids.toFixed(2)}, 0)`}
          style={{
            opacity: layerOpacities.fluids,
            pointerEvents: layerOpacities.fluids < 0.08 ? 'none' : undefined,
            ...transitionStyle,
          }}
        >
          {/* #23 Máu (arterial & venous branching network) */}
          <g {...bindPart(23)}>
            <g
              fill="none"
              stroke={isFocused(23) ? palette.accent : palette.bloodArt}
              strokeWidth={isFocused(23) ? 2.4 : 1.55}
              strokeLinecap="round"
              opacity={isFocused(23) ? 1 : 0.84}
            >
              {/* Aorta + carotids + subclavian + iliac/femoral */}
              <path d="M 188 204 L 188 338" />
              <path d="M 186 184 L 182 106 L 178 62 M 192 184 L 197 106 L 201 62" />
              <path d="M 186 174 Q 145 162 122 174 L 96 276 L 76 356" />
              <path d="M 194 174 Q 235 162 258 174 L 284 276 L 304 356" />
              <path d="M 188 338 L 166 392 L 161 504 L 160 622" />
              <path d="M 188 338 L 214 392 L 219 504 L 220 622" />
            </g>
            <g
              fill="none"
              stroke={palette.bloodVein}
              strokeWidth={isFocused(23) ? 1.8 : 1.15}
              strokeLinecap="round"
              opacity={isFocused(23) ? 0.92 : 0.65}
            >
              <path d="M 183 196 L 183 336" />
              <path d="M 182 178 Q 144 168 125 180 L 101 280 L 82 356" />
              <path d="M 196 178 Q 234 168 255 180 L 279 280 L 298 356" />
              <path d="M 183 336 L 162 392 L 156 504 L 156 620" />
              <path d="M 183 336 L 218 392 L 224 504 L 224 620" />
            </g>
          </g>

          {/* #25 Mỡ (subcutaneous abdominal & hip adipose cushion) */}
          <g {...bindPart(25)}>
            <path
              d="M 239 276 C 232 292 232 318 238 340 C 243 324 244 298 239 276 Z"
              fill={palette.fat}
              fillOpacity={isFocused(25) ? 0.96 : 0.78}
              {...strokeFor(25, palette.outline, 0.8)}
            />
            <path
              d="M 141 276 C 148 292 148 318 142 340 C 137 324 136 298 141 276 Z"
              fill={palette.fat}
              fillOpacity={isFocused(25) ? 0.92 : 0.7}
              {...strokeFor(25, palette.outline, 0.75)}
            />
          </g>

          {/* #20 Mật (gallbladder & bile duct tucked beneath liver) */}
          <g {...bindPart(20)}>
            <path
              d="M 173 272 C 169 275 167 282 170 286 C 174 289 178 286 178 280 C 178 275 176 273 173 272 Z"
              fill={palette.bile}
              {...strokeFor(20, palette.outline, 0.85)}
            />
            <path
              d="M 176 274 Q 186 275 190 284"
              fill="none"
              stroke={palette.bile}
              strokeWidth="1.4"
            />
          </g>

          {/* #21 Đàm (phlegm lining trachea & upper bronchi) */}
          <g {...bindPart(21)}>
            <path
              d="M 190 136 L 190 165 M 190 164 L 179 175 M 190 164 L 201 175"
              fill="none"
              stroke={isFocused(21) ? palette.accent : palette.pus}
              strokeWidth={isFocused(21) ? 4.4 : 3.2}
              strokeLinecap="round"
            />
            <circle cx="190" cy="148" r="3" fill={palette.bone} stroke={palette.outline} strokeWidth="0.45" />
          </g>

          {/* #22 Mủ (localized gentle schematic droplet on right forearm) */}
          <g {...bindPart(22)}>
            <circle cx="285" cy="277" r="14" fill="transparent" />
            <circle
              cx="285"
              cy="277"
              r={isFocused(22) ? 6.5 : 4.6}
              fill={palette.pus}
              {...strokeFor(22, palette.muscleStroke, 0.9)}
            />
            <circle cx="285" cy="277" r="2.1" fill={palette.bone} />
          </g>

          {/* #24 Mồ hôi (tiny translucent sweat droplets near forehead & left shoulder) */}
          <g {...bindPart(24)}>
            <circle cx="135" cy="162" r="16" fill="transparent" />
            {[
              [133, 158], [142, 165], [126, 170], [169, 54], [211, 56], [244, 162],
            ].map(([sx, sy], idx) => (
              <path
                key={idx}
                d={`M ${sx} ${sy - 4.2} Q ${sx + 3.2} ${sy + 1} ${sx} ${sy + 3.2} Q ${sx - 3.2} ${sy + 1} ${sx} ${sy - 4.2} Z`}
                fill={palette.water}
                {...strokeFor(24, palette.outline, 0.55)}
              />
            ))}
          </g>

          {/* #26 Nước mắt (lacrimal tear droplets at both eyes) */}
          <g {...bindPart(26)}>
            <circle cx="176" cy="72" r="12" fill="transparent" />
            <path
              d="M 176 70 Q 179.2 75 176 77.5 Q 172.8 75 176 70 Z"
              fill={palette.water}
              {...strokeFor(26, palette.outline, 0.55)}
            />
            <path
              d="M 204 70 Q 207.2 75 204 77.5 Q 200.8 75 204 70 Z"
              fill={palette.water}
              {...strokeFor(26, palette.outline, 0.55)}
            />
          </g>

          {/* #27 Mỡ da / dầu mỡ (subtle sebum sheen over forehead & right cheek) */}
          <g {...bindPart(27)}>
            <circle cx="208" cy="66" r="13" fill="transparent" />
            <ellipse
              cx="208"
              cy="66"
              rx={isFocused(27) ? 7.2 : 5.2}
              ry={isFocused(27) ? 4.8 : 3.4}
              transform="rotate(-24 208 66)"
              fill={palette.fat}
              fillOpacity="0.82"
              {...strokeFor(27, palette.outline, 0.6)}
            />
            <ellipse cx="190" cy="52" rx="9" ry="3.2" fill={palette.fat} fillOpacity="0.48" />
          </g>

          {/* #28 Nước miếng / nước bọt (salivary glands near jaw & mouth floor) */}
          <g {...bindPart(28)}>
            <circle cx="204" cy="101" r="11" fill="transparent" />
            <ellipse
              cx="204"
              cy="101"
              rx="4.6"
              ry="3.1"
              fill={palette.water}
              fillOpacity="0.88"
              {...strokeFor(28, palette.outline, 0.6)}
            />
            <ellipse cx="176" cy="101" rx="3.8" ry="2.6" fill={palette.water} fillOpacity="0.7" />
          </g>

          {/* #29 Nước mũi (nasal sinus & mucosa moisture) */}
          <g {...bindPart(29)}>
            <circle cx="190" cy="82" r="11" fill="transparent" />
            <path
              d="M 190 76 L 186.5 85.5 Q 190 88 193.5 85.5 Z"
              fill={palette.water}
              fillOpacity="0.88"
              {...strokeFor(29, palette.outline, 0.65)}
            />
          </g>

          {/* #30 Dầu khớp / dịch khớp (synovial fluid cushions at knees, elbows, hips, shoulders) */}
          <g {...bindPart(30)}>
            <circle cx="221" cy="502" r="18" fill="transparent" />
            {[
              [221, 502, 10.5, 6.2],
              [159, 502, 10.5, 6.2],
              [104, 265, 6.2, 4.2],
              [276, 265, 6.2, 4.2],
              [123, 166, 6.4, 4.6],
              [257, 166, 6.4, 4.6],
            ].map(([jx, jy, rx, ry], idx) => (
              <ellipse
                key={idx}
                cx={jx}
                cy={jy}
                rx={isFocused(30) ? rx * 1.18 : rx}
                ry={isFocused(30) ? ry * 1.18 : ry}
                fill={palette.synovial}
                fillOpacity={isFocused(30) ? 0.92 : 0.72}
                {...strokeFor(30, palette.outline, 0.65)}
              />
            ))}
          </g>

          {/* #31 Nước tiểu (urinary bladder in lower pelvis) */}
          <g {...bindPart(31)}>
            <path
              d="M 185 362 C 176 362 173 372 178 380 C 181 384 189 384 192 380 C 197 372 194 362 185 362 Z"
              fill={palette.urine}
              {...strokeFor(31, palette.outline, 0.85)}
            />
          </g>
        </g>
        </g>

        {/* ===================================================================
            OPTIONAL ALL 1–32 STUDY PIN OVERLAY (always un-mirrored in screen coords)
            =================================================================== */}
        {showAllPins && (
          <g>
            {BODY_PARTS_32.map((part) => {
              const active = focusedId === part.id;
              const done = contemplatedSet.has(part.id);
              const px = screenAnchorX(part.anchorX);
              const r = (active ? 8.4 : 6.1) * pinScale;
              return (
                <g
                  key={part.id}
                  {...bindPart(part.id)}
                  aria-label={`${part.id}. ${part.name}`}
                >
                  <circle
                    cx={px}
                    cy={part.anchorY}
                    r={r}
                    fill={
                      active
                        ? palette.accent
                        : done
                          ? palette.sage
                          : palette.calloutBg
                    }
                    stroke={active ? '#FFFDF8' : done ? palette.sage : palette.outline}
                    strokeWidth={active ? 1.35 : 0.8}
                  />
                  <text
                    x={px}
                    y={part.anchorY + 2.4 * pinScale}
                    textAnchor="middle"
                    fontSize={(active ? 7.3 : 6.1) * pinScale}
                    fontWeight="700"
                    fill={active || done ? '#FFFFFF' : palette.calloutInk}
                    className="font-mono-tabular pointer-events-none"
                  >
                    {part.id}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* ===================================================================
            ACTIVE / HOVERED SPOTLIGHT RING & COMPACT UN-MIRRORED LEADER CALLOUT
            =================================================================== */}
        <g className="pointer-events-none">
          {/* Ambient focus halo */}
          <circle
            cx={focusedScreenX}
            cy={focusedPart.anchorY}
            r="23"
            fill={`url(#${uid}-focus-halo)`}
            className={!reducedMotion ? 'body-atlas-halo' : undefined}
          />
          <circle
            cx={focusedScreenX}
            cy={focusedPart.anchorY}
            r="10"
            fill="none"
            stroke={palette.accent}
            strokeWidth="1.2"
            strokeOpacity="0.82"
          />
          <circle
            cx={focusedScreenX}
            cy={focusedPart.anchorY}
            r="3.2"
            fill={palette.accent}
            stroke="#FFFDF8"
            strokeWidth="1.15"
          />

          {/* Elbow leader line */}
          <polyline
            points={`${lineStartX},${lineStartY} ${elbowX},${lineStartY} ${focusedScreenX},${focusedPart.anchorY}`}
            fill="none"
            stroke={palette.accent}
            strokeWidth="1.1"
            strokeOpacity="0.8"
          />

          {/* Auto-sized archival callout plate on outer margin (never mirrors or blocks organs) */}
          <g transform={`translate(${boxX}, ${boxY})`}>
            <rect
              x="0"
              y="0"
              width={boxW}
              height={boxH}
              rx="7.5"
              fill={palette.calloutBg}
              stroke={palette.calloutBorder}
              strokeWidth="0.95"
            />
            <text x="8" y="14.5" fontSize="9.8" fontWeight="600">
              <tspan fill={palette.accent} className="font-mono-tabular">
                {codeText}
              </tspan>
              <tspan fill={palette.calloutInk}> {shortCalloutName}</tspan>
            </text>
            <text
              x="8"
              y="27"
              fill={palette.calloutSub}
              fontSize="8.5"
              fontStyle="italic"
            >
              {subText}
            </text>
          </g>
        </g>
      </svg>
    );
  }
);

BodyAtlasSvg.displayName = 'BodyAtlasSvg';
