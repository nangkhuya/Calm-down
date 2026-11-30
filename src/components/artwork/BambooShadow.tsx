import React from 'react';

interface BambooShadowProps {
  className?: string;
}

export const BambooShadow: React.FC<BambooShadowProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden text-ink opacity-[0.07] dark:opacity-[0.05] ${className}`}
    >
      <svg
        viewBox="0 0 280 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="animate-bamboo-sway h-full w-full"
      >
        {/* Main soft ink bamboo stalks leaning gently from top-right */}
        <path
          d="M242 -12 C230 34 218 82 204 136 C198 160 192 184 186 210"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M272 18 C252 68 236 118 220 174"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Bamboo nodes */}
        <path d="M223 44 L232 47" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M206 112 L215 115" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M238 98 L246 101" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />

        {/* Delicate twigs */}
        <path
          d="M227 45 C198 48 176 58 148 74"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.75"
        />
        <path
          d="M210 113 C182 118 158 130 132 148"
          stroke="currentColor"
          strokeWidth="1.05"
          strokeLinecap="round"
          opacity="0.65"
        />
        <path
          d="M242 99 C252 118 256 138 254 162"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
          opacity="0.6"
        />

        {/* Ink-wash bamboo leaves */}
        <path
          d="M174 58 C152 54 134 62 122 76 C140 74 160 68 174 58 Z"
          fill="currentColor"
          opacity="0.9"
        />
        <path
          d="M188 52 C164 38 144 38 126 48 C148 54 168 56 188 52 Z"
          fill="currentColor"
          opacity="0.75"
        />
        <path
          d="M158 68 C142 82 134 98 130 116 C144 102 154 86 158 68 Z"
          fill="currentColor"
          opacity="0.68"
        />
        <path
          d="M162 126 C138 122 118 130 104 146 C126 144 146 138 162 126 Z"
          fill="currentColor"
          opacity="0.82"
        />
        <path
          d="M176 122 C156 106 136 104 118 112 C138 119 158 124 176 122 Z"
          fill="currentColor"
          opacity="0.62"
        />
        <path
          d="M144 138 C128 154 120 172 116 190 C130 176 140 158 144 138 Z"
          fill="currentColor"
          opacity="0.55"
        />
        <path
          d="M250 132 C238 150 234 170 236 190 C246 172 252 152 250 132 Z"
          fill="currentColor"
          opacity="0.65"
        />
        <path
          d="M254 124 C264 144 268 164 264 184 C256 164 252 144 254 124 Z"
          fill="currentColor"
          opacity="0.5"
        />
      </svg>
    </div>
  );
};
