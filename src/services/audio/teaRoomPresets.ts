export type TeaLayerId = 'tea-room-ambience' | 'tea-kettle' | 'tea-fire';
export type TeaFoleyId = 'tea-scoop' | 'tea-pour' | 'tea-cup';
export type TeaStatePresetId = 'brewing' | 'tasting' | 'custom';

export interface TeaLayerConfig {
  id: TeaLayerId;
  title: string;
  description: string;
  audioSrc: string;
  defaultVolume: number;
}

export interface TeaFoleyConfig {
  id: TeaFoleyId;
  label: string;
  description: string;
  audioSrc: string;
}

export interface TeaStatePreset {
  id: Exclude<TeaStatePresetId, 'custom'>;
  label: string;
  description: string;
  volumes: Record<TeaLayerId, number>;
}

export const TEA_ROOM_LAYERS: TeaLayerConfig[] = [
  {
    id: 'tea-room-ambience',
    title: 'Không gian ấm áp',
    description: 'Tiếng gió nhẹ ngoài hiên và độ vang dịu của gian phòng gỗ trúc',
    audioSrc: '/audio/tea-room-ambience.mp3',
    defaultVolume: 0.55,
  },
  {
    id: 'tea-kettle',
    title: 'Ấm nước sôi khẽ',
    description: 'Tiếng sủi tăm nhỏ đều đặn và làn hơi nước rì rào',
    audioSrc: '/audio/tea-kettle.mp3',
    defaultVolume: 0.45,
  },
  {
    id: 'tea-fire',
    title: 'Củi than lách tách',
    description: 'Tiếng than hồng ấm áp nổ nhẹ vừa phải trong lò đất',
    audioSrc: '/audio/tea-fire.mp3',
    defaultVolume: 0.35,
  },
];

export const TEA_FOLEY_ACTIONS: TeaFoleyConfig[] = [
  {
    id: 'tea-scoop',
    label: 'Xúc lá trà',
    description: 'Tiếng lá trà khô chạm nhẹ muỗng trúc',
    audioSrc: '/audio/tea-scoop.mp3',
  },
  {
    id: 'tea-pour',
    label: 'Rót nước nóng',
    description: 'Tiếng nước ấm chảy chậm vào ấm gốm',
    audioSrc: '/audio/tea-pour.mp3',
  },
  {
    id: 'tea-cup',
    label: 'Đặt chén gốm',
    description: 'Tiếng chén trà đặt khẽ lên khay gỗ',
    audioSrc: '/audio/tea-cup.mp3',
  },
];

export const TEA_STATE_PRESETS: TeaStatePreset[] = [
  {
    id: 'brewing',
    label: 'Đun nước',
    description: 'Tăng nhẹ tiếng ấm nước sôi và củi lửa, hạ bớt tiếng gió ngoài hiên.',
    volumes: {
      'tea-room-ambience': 0.35,
      'tea-kettle': 0.78,
      'tea-fire': 0.58,
    },
  },
  {
    id: 'tasting',
    label: 'Thưởng trà · Tĩnh tọa',
    description: 'Hạ lửa và nước sôi xuống mức nền khẽ, giữ độ ấm áp của không gian.',
    volumes: {
      'tea-room-ambience': 0.58,
      'tea-kettle': 0.22,
      'tea-fire': 0.18,
    },
  },
];

export function getTeaPresetVolumes(
  presetId: Exclude<TeaStatePresetId, 'custom'>
): Record<TeaLayerId, number> {
  const found = TEA_STATE_PRESETS.find((p) => p.id === presetId);
  return found ? { ...found.volumes } : { ...TEA_STATE_PRESETS[0].volumes };
}

export function computeOrganicFoleyParams(
  randRate: number,
  randGain: number
): { playbackRate: number; gain: number } {
  const r1 = Math.max(0, Math.min(1, randRate));
  const r2 = Math.max(0, Math.min(1, randGain));
  return {
    playbackRate: Number((0.96 + r1 * 0.08).toFixed(4)),
    gain: Number((0.84 + r2 * 0.16).toFixed(4)),
  };
}
