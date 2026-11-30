export type BambooShadeId = 'default' | 'walking';

export interface BambooShadeConfig {
  id: BambooShadeId;
  label: string;
  description: string;
  audioSrc: string;
  credit: string;
}

export const BAMBOO_SHADES: BambooShadeConfig[] = [
  {
    id: 'default',
    label: 'Gió lướt khóm trúc',
    description: 'Gió nhẹ lướt qua khóm trúc trong màn sương mỏng',
    audioSrc: '/audio/bamboo-night.mp3',
    credit: 'Freesound: indieground (#404688 · CC0)',
  },
  {
    id: 'walking',
    label: 'Đi bộ',
    description: 'Bước chân chậm rãi trên thảm lá khô trong rừng trúc',
    audioSrc: '/audio/bamboo-walking.mp3',
    credit: 'Freesound: dobroide (#234456 · CC BY 4.0)',
  },
];

export function getBambooShadeConfig(shadeId: BambooShadeId): BambooShadeConfig {
  return BAMBOO_SHADES.find((s) => s.id === shadeId) ?? BAMBOO_SHADES[0];
}
