export const BELL_SRC = '/assets/aistudio/med-bell_540821d7.mp3';

export const MINUTE_MS = 60_000;

export const BELL_POPUP_AUTO_CLOSE_MS = 10_000;

export const MINDFULNESS_BELL_STORAGE_KEY = 'an_tam_mindfulness_bell_v1';

export type BellIntervalMinutes = 10 | 15 | 30 | 60;

export const BELL_INTERVAL_OPTIONS: readonly BellIntervalMinutes[] = [10, 15, 30, 60];

export interface MindfulnessBellSettings {
  version: 1;
  enabled: boolean;
  intervalMinutes: BellIntervalMinutes;
  soundEnabled: boolean;
  volume: number; // 0..1
}

export const DEFAULT_MINDFULNESS_BELL_SETTINGS: MindfulnessBellSettings = {
  version: 1,
  enabled: false,
  intervalMinutes: 10,
  soundEnabled: true,
  volume: 0.6,
};
