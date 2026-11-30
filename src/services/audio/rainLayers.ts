export type RainLayerId = 'rain-yurt' | 'rain-passing' | 'rain-windchimes';
export type RainShadeId = 'mix' | RainLayerId;

export interface RainLayerConfig {
  id: RainLayerId;
  title: string;
  description: string;
  audioSrc: string;
  defaultVolume: number;
  credit: string;
}

export interface RainShadeConfig {
  id: RainShadeId;
  label: string;
  description: string;
  audioSrc: string;
  credit: string;
}

export const RAIN_LAYERS: RainLayerConfig[] = [
  {
    id: 'rain-yurt',
    title: 'Mưa nhẹ trên mái',
    description: 'Hạt mưa rơi đều và ấm trên mái hiên kín gió',
    audioSrc: '/audio/rain-yurt.mp3',
    defaultVolume: 0.6,
    credit: 'bruno.auzet (#736847 · CC0)',
  },
  {
    id: 'rain-passing',
    title: 'Mưa chậm ngang hiên',
    description: 'Cơn mưa nhẹ thoảng qua khoảng sân tĩnh lặng',
    audioSrc: '/audio/rain-passing.mp3',
    defaultVolume: 0.45,
    credit: 'speakwithanimals (#525046 · CC0)',
  },
  {
    id: 'rain-windchimes',
    title: 'Mưa gió & chuông gió',
    description: 'Gió mưa thoảng qua tiếng chuông gió ngân khẽ',
    audioSrc: '/audio/rain-windchimes.mp3',
    defaultVolume: 0.25,
    credit: 'BobVoldar (#725302 · CC BY 4.0)',
  },
];

export const RAIN_SHADES: RainShadeConfig[] = [
  {
    id: 'mix',
    label: 'Hòa trộn dịu nhẹ',
    description: 'Tiếng mưa đều bên mái hiên gỗ hòa nhịp đêm thanh vắng',
    audioSrc: '/audio/rain.mp3',
    credit:
      'Freesound: bruno.auzet (#736847 · CC0) · speakwithanimals (#525046 · CC0) · BobVoldar (#725302 · CC BY 4.0) · hafijur_rahman (#853607 · CC0)',
  },
  ...RAIN_LAYERS.map((layer) => ({
    id: layer.id,
    label: layer.title,
    description: layer.description,
    audioSrc: layer.audioSrc,
    credit: `Freesound: ${layer.credit}`,
  })),
];

export function getRainShadeConfig(shadeId: RainShadeId): RainShadeConfig {
  return RAIN_SHADES.find((s) => s.id === shadeId) ?? RAIN_SHADES[0];
}
