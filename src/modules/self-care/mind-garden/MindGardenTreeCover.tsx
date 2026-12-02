import React, { useEffect, useRef } from 'react';

interface MindGardenTreeCoverProps {
  onEnterGarden: () => void;
  reducedMotion?: boolean;
  lottieData?: Record<string, unknown> | null;
}

export const MindGardenTreeCover: React.FC<MindGardenTreeCoverProps> = ({
  onEnterGarden,
  reducedMotion = false,
  lottieData = null,
}) => {
  const lottieContainerRef = useRef<HTMLDivElement | null>(null);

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

  return (
    <div className="flex w-full flex-col items-center justify-center rounded-[22px] border border-hairline bg-[#E7F0E1] px-4 py-7 text-center transition-colors dark:bg-[#16221A] sm:min-h-[360px] sm:py-9 md:min-h-[400px]">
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
            viewBox="0 0 280 280"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="h-[200px] w-[200px] sm:h-[240px] sm:w-[240px] md:h-[260px] md:w-[260px]"
          >
            {/* Soft morning aura behind tree */}
            <circle
              cx="140"
              cy="126"
              r="96"
              className="fill-[#F7F9EF]/70 dark:fill-[#24382A]/55"
            />

            {/* Gentle grassy mound */}
            <ellipse
              cx="140"
              cy="236"
              rx="78"
              ry="14"
              className="fill-[#BBD3AC] dark:fill-[#284231]"
            />
            <ellipse
              cx="140"
              cy="233"
              rx="52"
              ry="8"
              className="fill-[#9DC18B] dark:fill-[#34543E]"
            />

            {/* Canopy group (gentle breathing sway when motion allowed) */}
            <g
              style={
                reducedMotion
                  ? undefined
                  : {
                      animation: 'gentleBreatheFloat 5.6s ease-in-out infinite',
                      transformOrigin: '140px 180px',
                    }
              }
            >
              {/* Back foliage */}
              <circle
                cx="98"
                cy="122"
                r="44"
                className="fill-[#7DA974] dark:fill-[#446D4B]"
              />
              <circle
                cx="182"
                cy="124"
                r="42"
                className="fill-[#74A16D] dark:fill-[#3D6445]"
              />
              <circle
                cx="140"
                cy="86"
                r="52"
                className="fill-[#8BB67F] dark:fill-[#4D7A54]"
              />

              {/* Mid lush foliage */}
              <circle
                cx="116"
                cy="132"
                r="38"
                className="fill-[#9BC48D] dark:fill-[#5A8961]"
              />
              <circle
                cx="166"
                cy="132"
                r="36"
                className="fill-[#93BD86] dark:fill-[#54825B]"
              />
              <circle
                cx="140"
                cy="108"
                r="44"
                className="fill-[#A8CF98] dark:fill-[#65966B]"
              />

              {/* Sunlit leaf highlights */}
              <circle
                cx="126"
                cy="84"
                r="18"
                className="fill-[#C2E0AE]/75 dark:fill-[#7DAD80]/55"
              />
              <circle
                cx="162"
                cy="102"
                r="14"
                className="fill-[#C2E0AE]/65 dark:fill-[#7DAD80]/45"
              />
              <circle
                cx="102"
                cy="118"
                r="12"
                className="fill-[#C2E0AE]/60 dark:fill-[#7DAD80]/40"
              />

              {/* Subtle tiny blossom buds */}
              <circle cx="114" cy="96" r="3.5" className="fill-[#FFF5D6]" />
              <circle cx="168" cy="116" r="3" className="fill-[#FFF5D6]" />
              <circle cx="146" cy="76" r="3" className="fill-[#FFF5D6]" />
            </g>

            {/* Trunk & organic roots */}
            <path
              d="M132 232C133 206 134 180 132 152C125 142 115 135 106 128C104 126 106 123 109 124C119 128 128 135 134 143C135 129 135 114 134 99C134 96 139 96 140 99C142 114 143 130 143 144C151 135 162 128 172 124C175 123 177 126 174 129C164 137 154 145 147 155C145 182 146 207 150 232C151 235 146 237 141 237C135 237 131 235 132 232Z"
              className="fill-[#7A5B47] dark:fill-[#8F6E58]"
            />
            <path
              d="M136 229C129 233 121 236 113 237C111 237 111 234 114 233C122 231 129 226 134 221"
              className="fill-[#6B4E3C] dark:fill-[#7C5E4A]"
            />
            <path
              d="M145 228C152 232 160 235 167 236C169 236 169 233 166 232C159 230 152 226 147 221"
              className="fill-[#6B4E3C] dark:fill-[#7C5E4A]"
            />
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
