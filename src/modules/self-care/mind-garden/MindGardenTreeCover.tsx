import React, { useEffect, useRef, useState } from 'react';

interface MindGardenTreeCoverProps {
  onEnterGarden: () => void;
  reducedMotion?: boolean;
  lottieData?: Record<string, unknown> | null;
}

interface BirdFlightSpec {
  id: string;
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  rotateDeg: number;
  scale: number;
  delayMs: number;
  flapDurationMs: number;
  bodyColor: string;
  wingColor: string;
}

const CANOPY_BIRDS: readonly BirdFlightSpec[] = [
  {
    id: 'bird-nw-high',
    originX: 168,
    originY: 112,
    targetX: -102,
    targetY: -56,
    rotateDeg: -14,
    scale: 1.05,
    delayMs: 20,
    flapDurationMs: 420,
    bodyColor: '#4E6B66',
    wingColor: '#6D8D86',
  },
  {
    id: 'bird-nw-mid',
    originX: 158,
    originY: 128,
    targetX: -116,
    targetY: -18,
    rotateDeg: -8,
    scale: 0.88,
    delayMs: 90,
    flapDurationMs: 380,
    bodyColor: '#5D7A72',
    wingColor: '#81A096',
  },
  {
    id: 'bird-top-left',
    originX: 184,
    originY: 86,
    targetX: -48,
    targetY: -56,
    rotateDeg: -6,
    scale: 0.92,
    delayMs: 60,
    flapDurationMs: 450,
    bodyColor: '#7A6352',
    wingColor: '#9C826E',
  },
  {
    id: 'bird-top-right',
    originX: 204,
    originY: 92,
    targetX: 56,
    targetY: -62,
    rotateDeg: 10,
    scale: 0.98,
    delayMs: 40,
    flapDurationMs: 410,
    bodyColor: '#4E6B66',
    wingColor: '#6D8D86',
  },
  {
    id: 'bird-ne-wide',
    originX: 218,
    originY: 116,
    targetX: 108,
    targetY: -44,
    rotateDeg: 14,
    scale: 1.02,
    delayMs: 110,
    flapDurationMs: 440,
    bodyColor: '#8A6D56',
    wingColor: '#AD8D74',
  },
  {
    id: 'bird-east-low',
    originX: 222,
    originY: 134,
    targetX: 116,
    targetY: -8,
    rotateDeg: 6,
    scale: 0.84,
    delayMs: 150,
    flapDurationMs: 390,
    bodyColor: '#5D7A72',
    wingColor: '#81A096',
  },
];

export const MindGardenTreeCover: React.FC<MindGardenTreeCoverProps> = ({
  onEnterGarden,
  reducedMotion = false,
  lottieData = null,
}) => {
  const lottieContainerRef = useRef<HTMLDivElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  useEffect(() => {
    const container = lottieContainerRef.current;
    if (!container || !lottieData) return;

    let cancelled = false;
    let destroyAnim: (() => void) | undefined;

    void import('lottie-web/build/player/lottie_light').then(({ default: lottie }) => {
      if (cancelled || !lottieContainerRef.current) return;
      const anim = lottie.loadAnimation({
        container: lottieContainerRef.current,
        renderer: 'svg',
        loop: !reducedMotion,
        autoplay: !reducedMotion,
        animationData: lottieData,
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
        },
      });

      if (reducedMotion && anim.totalFrames > 0) {
        anim.goToAndStop(Math.floor(anim.totalFrames * 0.5), true);
      }

      destroyAnim = () => {
        anim.destroy();
      };
    });

    return () => {
      cancelled = true;
      destroyAnim?.();
    };
  }, [lottieData, reducedMotion]);

  const handlePointerEnter = () => {
    setHasInteracted(true);
    setIsHovered(true);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
  };

  return (
    <div
      onMouseEnter={handlePointerEnter}
      onMouseLeave={handlePointerLeave}
      onFocus={handlePointerEnter}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          handlePointerLeave();
        }
      }}
      className="flex w-full flex-col items-center justify-center overflow-hidden rounded-[22px] border border-hairline bg-[#E7F0E1] px-4 py-7 text-center transition-colors dark:bg-[#16221A] sm:min-h-[360px] sm:py-9 md:min-h-[400px]"
    >
      <button
        type="button"
        onClick={onEnterGarden}
        aria-label="Cây Vườn Tâm — bấm để vào thăm vườn tâm"
        className="group relative flex cursor-pointer items-center justify-center rounded-3xl p-2 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sage-deep)]"
      >
        {lottieData ? (
          <div
            ref={lottieContainerRef}
            aria-hidden="true"
            className="h-[210px] w-[210px] sm:h-[250px] sm:w-[250px] md:h-[275px] md:w-[275px]"
          />
        ) : (
          <svg
            viewBox="0 0 380 280"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="h-[210px] w-[285px] overflow-visible sm:h-[245px] sm:w-[335px] md:h-[265px] md:w-[360px]"
          >
            {/* Soft morning aura behind tree */}
            <circle
              cx="190"
              cy="126"
              r="96"
              className="fill-[#F7F9EF]/70 dark:fill-[#24382A]/55"
            />

            {/* Gentle grassy mound (expanded slightly to host bunny & squirrel) */}
            <ellipse
              cx="190"
              cy="236"
              rx="108"
              ry="15"
              className="fill-[#BBD3AC] dark:fill-[#284231]"
            />
            <ellipse
              cx="190"
              cy="233"
              rx="74"
              ry="9"
              className="fill-[#9DC18B] dark:fill-[#34543E]"
            />

            {/* White Rabbit — starts behind trunk center (190, 224), hops out left */}
            <g
              style={{
                transform: isHovered
                  ? 'translate3d(104px, 204px, 0) scale(1)'
                  : 'translate3d(176px, 212px, 0) scale(0.74)',
                opacity: isHovered ? 1 : 0,
                transition: isHovered
                  ? 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out'
                  : 'transform 620ms cubic-bezier(0.4, 0, 0.2, 1), opacity 240ms ease-in 340ms',
              }}
            >
              <g
                style={
                  !reducedMotion && hasInteracted
                    ? {
                        animation: isHovered
                          ? 'gardenCritterHopIn 680ms ease-out both'
                          : 'gardenCritterHopOut 620ms ease-in both',
                        transformOrigin: '16px 26px',
                      }
                    : undefined
                }
              >
                {/* Ground shadow */}
                <ellipse cx="16" cy="28" rx="11" ry="2.8" fill="rgba(40,66,49,0.16)" />
                {/* Fluffy cotton tail */}
                <circle cx="27" cy="20" r="4.2" fill="#FFFFFF" stroke="#CFC9BA" strokeWidth="0.9" />
                {/* Hind leg & body */}
                <ellipse cx="18" cy="20" rx="9.5" ry="7.2" fill="#FCFBF7" stroke="#CFC9BA" strokeWidth="1" />
                <ellipse cx="20.5" cy="24" rx="4.5" ry="2.6" fill="#F2EFE7" />
                {/* Front paws */}
                <ellipse cx="9.5" cy="25.5" rx="3.2" ry="1.8" fill="#FCFBF7" stroke="#CFC9BA" strokeWidth="0.8" />
                {/* Back ear */}
                <ellipse
                  cx="13.5"
                  cy="4.5"
                  rx="2.6"
                  ry="7.5"
                  transform="rotate(-8 13.5 4.5)"
                  fill="#F3EFE6"
                  stroke="#CFC9BA"
                  strokeWidth="0.9"
                />
                {/* Head */}
                <circle cx="10.5" cy="14" r="6.2" fill="#FFFFFF" stroke="#CFC9BA" strokeWidth="1" />
                {/* Front ear with soft pink inner */}
                <ellipse
                  cx="11.2"
                  cy="4.2"
                  rx="2.7"
                  ry="8"
                  transform="rotate(8 11.2 4.2)"
                  fill="#FFFFFF"
                  stroke="#CFC9BA"
                  strokeWidth="0.9"
                />
                <ellipse
                  cx="11.3"
                  cy="4.6"
                  rx="1.2"
                  ry="5"
                  transform="rotate(8 11.3 4.6)"
                  fill="#F4C2C2"
                />
                {/* Eye, rosy cheek & tiny pink nose */}
                <circle cx="8.2" cy="13.2" r="1.15" fill="#2E302C" />
                <circle cx="7.9" cy="12.8" r="0.35" fill="#FFFFFF" />
                <circle cx="9.8" cy="15.4" r="1.35" fill="#F6C8C4" opacity="0.7" />
                <ellipse cx="4.8" cy="14.5" rx="1.1" ry="0.85" fill="#EA9B9B" />
              </g>
            </g>

            {/* Brown Squirrel — starts behind trunk center (190, 224), hops out right */}
            <g
              style={{
                transform: isHovered
                  ? 'translate3d(244px, 203px, 0) scale(1)'
                  : 'translate3d(178px, 212px, 0) scale(0.74)',
                opacity: isHovered ? 1 : 0,
                transition: isHovered
                  ? 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1) 45ms, opacity 220ms ease-out 45ms'
                  : 'transform 620ms cubic-bezier(0.4, 0, 0.2, 1), opacity 240ms ease-in 340ms',
              }}
            >
              <g
                style={
                  !reducedMotion && hasInteracted
                    ? {
                        animation: isHovered
                          ? 'gardenCritterHopIn 700ms ease-out 45ms both'
                          : 'gardenCritterHopOut 620ms ease-in both',
                        transformOrigin: '16px 26px',
                      }
                    : undefined
                }
              >
                {/* Ground shadow */}
                <ellipse cx="16" cy="29" rx="11.5" ry="2.8" fill="rgba(40,66,49,0.16)" />
                {/* Bushy S-curved squirrel tail */}
                <path
                  d="M11 24 C3 22 0 12 4 5 C7 0 14 2 14 8 C14 13 10 16 12 20 Z"
                  fill="#A66A3E"
                  stroke="#7D4C29"
                  strokeWidth="0.9"
                />
                <path
                  d="M7 18 C4 14 4 8 7 5.5 C9.5 4 11.5 6.5 11 10.5"
                  fill="#C48655"
                />
                {/* Body */}
                <ellipse cx="17" cy="21" rx="7.6" ry="6.8" fill="#9B6239" stroke="#7D4C29" strokeWidth="0.9" />
                {/* Cream tummy */}
                <ellipse cx="19.5" cy="21.5" rx="3.4" ry="4.8" fill="#E8CFB2" />
                {/* Hind & front paws */}
                <ellipse cx="16.5" cy="26.8" rx="4.5" ry="2" fill="#84502C" />
                <ellipse cx="23.2" cy="21.5" rx="2.4" ry="1.4" transform="rotate(-18 23.2 21.5)" fill="#84502C" />
                {/* Ear */}
                <path d="M18.5 10.5 L20.2 5.2 L23 9.5 Z" fill="#8A5430" stroke="#7D4C29" strokeWidth="0.8" />
                {/* Head */}
                <circle cx="22.5" cy="14" r="5.5" fill="#A66A3E" stroke="#7D4C29" strokeWidth="0.9" />
                {/* Eye & dark nose */}
                <circle cx="24.2" cy="13.2" r="1.15" fill="#2A2019" />
                <circle cx="24.5" cy="12.8" r="0.35" fill="#FFFFFF" />
                <circle cx="27.7" cy="14.5" r="1.05" fill="#4A2E1B" />
              </g>
            </g>

            {/* Canopy group (gentle breathing sway when motion allowed) */}
            <g
              style={
                reducedMotion
                  ? undefined
                  : {
                      animation: 'gentleBreatheFloat 5.6s ease-in-out infinite',
                      transformOrigin: '190px 180px',
                    }
              }
            >
              {/* Back foliage */}
              <circle
                cx="148"
                cy="122"
                r="44"
                className="fill-[#7DA974] dark:fill-[#446D4B]"
              />
              <circle
                cx="232"
                cy="124"
                r="42"
                className="fill-[#74A16D] dark:fill-[#3D6445]"
              />
              <circle
                cx="190"
                cy="86"
                r="52"
                className="fill-[#8BB67F] dark:fill-[#4D7A54]"
              />

              {/* Mid lush foliage */}
              <circle
                cx="166"
                cy="132"
                r="38"
                className="fill-[#9BC48D] dark:fill-[#5A8961]"
              />
              <circle
                cx="216"
                cy="132"
                r="36"
                className="fill-[#93BD86] dark:fill-[#54825B]"
              />
              <circle
                cx="190"
                cy="108"
                r="44"
                className="fill-[#A8CF98] dark:fill-[#65966B]"
              />

              {/* Sunlit leaf highlights */}
              <circle
                cx="176"
                cy="84"
                r="18"
                className="fill-[#C2E0AE]/75 dark:fill-[#7DAD80]/55"
              />
              <circle
                cx="212"
                cy="102"
                r="14"
                className="fill-[#C2E0AE]/65 dark:fill-[#7DAD80]/45"
              />
              <circle
                cx="152"
                cy="118"
                r="12"
                className="fill-[#C2E0AE]/60 dark:fill-[#7DAD80]/40"
              />

              {/* Subtle tiny blossom buds */}
              <circle cx="164" cy="96" r="3.5" className="fill-[#FFF5D6]" />
              <circle cx="218" cy="116" r="3" className="fill-[#FFF5D6]" />
              <circle cx="196" cy="76" r="3" className="fill-[#FFF5D6]" />
            </g>

            {/* Trunk & organic roots (drawn after hidden critters so they truly emerge from behind the trunk) */}
            <path
              d="M182 232C183 206 184 180 182 152C175 142 165 135 156 128C154 126 156 123 159 124C169 128 178 135 184 143C185 129 185 114 184 99C184 96 189 96 190 99C192 114 193 130 193 144C201 135 212 128 222 124C225 123 227 126 224 129C214 137 204 145 197 155C195 182 196 207 200 232C201 235 196 237 191 237C185 237 181 235 182 232Z"
              className="fill-[#7A5B47] dark:fill-[#8F6E58]"
            />
            <path
              d="M186 229C179 233 171 236 163 237C161 237 161 234 164 233C172 231 179 226 184 221"
              className="fill-[#6B4E3C] dark:fill-[#7C5E4A]"
            />
            <path
              d="M195 228C202 232 210 235 217 236C219 236 219 233 216 232C209 230 202 226 197 221"
              className="fill-[#6B4E3C] dark:fill-[#7C5E4A]"
            />

            {/* Flock of birds bursting out from canopy in multiple directions on hover */}
            {CANOPY_BIRDS.map((bird) => {
              const destX = bird.originX + bird.targetX;
              const destY = bird.originY + bird.targetY;
              const facingLeft = bird.targetX < 0;
              const tiltDeg = facingLeft
                ? Math.abs(bird.rotateDeg)
                : -Math.abs(bird.rotateDeg);
              return (
                <g
                  key={bird.id}
                  style={{
                    transform: isHovered
                      ? `translate3d(${destX}px, ${destY}px, 0) rotate(${tiltDeg}deg) scale(${bird.scale})`
                      : `translate3d(${bird.originX}px, ${bird.originY}px, 0) rotate(0deg) scale(0.32)`,
                    opacity: isHovered ? 1 : 0,
                    transition: isHovered
                      ? `transform 760ms cubic-bezier(0.22, 1, 0.36, 1) ${bird.delayMs}ms, opacity 240ms ease-out ${bird.delayMs}ms`
                      : `transform 640ms cubic-bezier(0.4, 0, 0.2, 1) ${Math.round(bird.delayMs * 0.4)}ms, opacity 220ms ease-in ${320 + Math.round(bird.delayMs * 0.4)}ms`,
                  }}
                >
                  <g
                    style={
                      isHovered && !reducedMotion
                        ? {
                            animation: `gardenBirdGlideFloat 2.4s ease-in-out ${bird.delayMs}ms infinite`,
                          }
                        : undefined
                    }
                  >
                    <g transform={facingLeft ? 'scale(-1, 1)' : undefined}>
                      {/* Cute curved songbird silhouette with flapping wings */}
                      <path
                        d="M-9 2 C-5 -3 3 -3 8 1 C3 2 -4 3 -9 2 Z"
                        fill={bird.bodyColor}
                      />
                      <g
                        style={
                          !reducedMotion
                            ? {
                                animation: `gardenBirdWingFlap ${bird.flapDurationMs}ms ease-in-out ${bird.delayMs}ms infinite`,
                                transformOrigin: '0px 0px',
                              }
                            : undefined
                        }
                      >
                        <path
                          d="M-5 0 C-3 -8 3 -9 5 -1 C2 -2 -2 -2 -5 0 Z"
                          fill={bird.wingColor}
                        />
                      </g>
                      <path
                        d="M7 0.5 L10.5 -0.2 L7.6 1.8 Z"
                        fill="#D99B52"
                      />
                    </g>
                  </g>
                </g>
              );
            })}
          </svg>
        )}
      </button>

      <button
        type="button"
        onClick={onEnterGarden}
        className="mt-2 cursor-pointer rounded-full px-4 py-1.5 font-serif-zen text-base italic text-sage-deep transition-colors hover:bg-surface/65 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] sm:text-lg"
      >
        (vào thăm vườn tâm)
      </button>
    </div>
  );
};
