import React from 'react';
import { resolveAssetSrc } from '../../utils/standaloneAssets.ts';

export const APP_ICON_ASSETS = {
  koi: '/assets/icons/koi.webp',
  meditation: '/assets/icons/meditation.webp',
  tea: '/assets/icons/tea.webp',
  garden: '/assets/icons/garden.webp',
  meal: '/assets/icons/meal.webp',
  home: '/assets/icons/home.webp',
  companion: '/assets/icons/companion.webp',
  menu: '/assets/icons/menu.webp',
} as const;

export interface SystemIconProps {
  className?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean | 'true' | 'false';
}

const MaskAssetIcon: React.FC<{ assetPath: string; className?: string }> = ({
  assetPath,
  className = 'h-4 w-4',
}) => {
  const src = resolveAssetSrc(assetPath);
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 select-none bg-current align-middle ${className}`}
      style={{
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
      }}
    />
  );
};

export const KoiPondIcon: React.FC<SystemIconProps> = ({
  className = 'h-4 w-4',
}) => (
  <img
    src={resolveAssetSrc(APP_ICON_ASSETS.koi)}
    alt=""
    aria-hidden="true"
    draggable={false}
    className={`inline-block shrink-0 select-none object-contain dark:drop-shadow-[0_0_1.5px_rgba(246,241,231,0.45)] ${className}`}
  />
);

export const MeditationIcon: React.FC<SystemIconProps> = ({ className }) => (
  <MaskAssetIcon assetPath={APP_ICON_ASSETS.meditation} className={className} />
);

export const TeaIcon: React.FC<SystemIconProps> = ({ className }) => (
  <MaskAssetIcon assetPath={APP_ICON_ASSETS.tea} className={className} />
);

export const GardenIcon: React.FC<SystemIconProps> = ({ className }) => (
  <MaskAssetIcon assetPath={APP_ICON_ASSETS.garden} className={className} />
);

export const MealIcon: React.FC<SystemIconProps> = ({ className }) => (
  <MaskAssetIcon assetPath={APP_ICON_ASSETS.meal} className={className} />
);

export const HomeIcon: React.FC<SystemIconProps> = ({ className }) => (
  <MaskAssetIcon assetPath={APP_ICON_ASSETS.home} className={className} />
);

export const CompanionIcon: React.FC<SystemIconProps> = ({ className }) => (
  <MaskAssetIcon assetPath={APP_ICON_ASSETS.companion} className={className} />
);

export const MenuIcon: React.FC<SystemIconProps> = ({ className }) => (
  <MaskAssetIcon assetPath={APP_ICON_ASSETS.menu} className={className} />
);

