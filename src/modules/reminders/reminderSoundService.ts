export type ReminderSoundId =
  | 'crystal-chime'
  | 'singing-bowl'
  | 'bamboo-drop'
  | 'soft-harp'
  | 'silent';

export interface ReminderSoundOption {
  id: ReminderSoundId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ReminderSoundPreference {
  enabled: boolean;
  soundId: ReminderSoundId;
}

export const REMINDER_SOUND_STORAGE_KEY = 'antam:reminder-sound:v1';
export const REMINDER_SOUND_EVENT = 'antam:reminder-sound-changed';

export const DEFAULT_REMINDER_SOUND_PREFERENCE: ReminderSoundPreference = {
  enabled: true,
  soundId: 'soft-harp',
};

export const REMINDER_SOUND_OPTIONS: ReminderSoundOption[] = [
  {
    id: 'crystal-chime',
    label: 'Chuông thanh nhẹ',
    shortLabel: 'Chuông thanh',
    description: '',
  },
  {
    id: 'singing-bowl',
    label: 'Chuông xoay tĩnh lặng',
    shortLabel: 'Chuông xoay',
    description: 'Âm ngân trầm ấm với độ vang lắng dịu tự nhiên',
  },
  {
    id: 'bamboo-drop',
    label: 'Giọt trúc êm',
    shortLabel: 'Giọt trúc',
    description: 'Tiếng chạm mộc mạc, nhẹ nhàng đưa tâm về hiện tại',
  },
  {
    id: 'soft-harp',
    label: 'Hòa âm dịu',
    shortLabel: 'Hòa âm dịu',
    description: 'Ba nốt hòa âm nhỏ nhẹ, mở ra khoảng dừng êm ái',
  },
  {
    id: 'silent',
    label: 'Im lặng',
    shortLabel: 'Im lặng',
    description: 'Chỉ hiện popup bên phải màn hình, không phát âm thanh',
  },
];

let sharedReminderAudioCtx: AudioContext | null = null;

function isValidSoundId(value: unknown): value is ReminderSoundId {
  return (
    value === 'crystal-chime' ||
    value === 'singing-bowl' ||
    value === 'bamboo-drop' ||
    value === 'soft-harp' ||
    value === 'silent'
  );
}

export function getReminderSoundOption(soundId: ReminderSoundId): ReminderSoundOption {
  return (
    REMINDER_SOUND_OPTIONS.find((item) => item.id === soundId) ??
    REMINDER_SOUND_OPTIONS.find((item) => item.id === DEFAULT_REMINDER_SOUND_PREFERENCE.soundId) ??
    REMINDER_SOUND_OPTIONS[0]
  );
}

export function loadReminderSoundPreference(): ReminderSoundPreference {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_REMINDER_SOUND_PREFERENCE };
  }
  try {
    const raw = window.localStorage.getItem(REMINDER_SOUND_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_REMINDER_SOUND_PREFERENCE };
    }
    const parsed = JSON.parse(raw) as Partial<ReminderSoundPreference>;
    const soundId = isValidSoundId(parsed.soundId)
      ? parsed.soundId
      : DEFAULT_REMINDER_SOUND_PREFERENCE.soundId;
    const enabled =
      typeof parsed.enabled === 'boolean'
        ? parsed.enabled
        : DEFAULT_REMINDER_SOUND_PREFERENCE.enabled;
    return { enabled, soundId };
  } catch {
    return { ...DEFAULT_REMINDER_SOUND_PREFERENCE };
  }
}

export function saveReminderSoundPreference(
  patch: Partial<ReminderSoundPreference>
): ReminderSoundPreference {
  const current = loadReminderSoundPreference();
  const next: ReminderSoundPreference = {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
    soundId: isValidSoundId(patch.soundId) ? patch.soundId : current.soundId,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.setItem(REMINDER_SOUND_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(REMINDER_SOUND_EVENT, { detail: next }));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  return next;
}

export function clearReminderSoundPreference(): ReminderSoundPreference {
  const next = { ...DEFAULT_REMINDER_SOUND_PREFERENCE };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem(REMINDER_SOUND_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent(REMINDER_SOUND_EVENT, { detail: next }));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

function getReminderAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedReminderAudioCtx || sharedReminderAudioCtx.state === 'closed') {
    sharedReminderAudioCtx = new Ctor();
  }
  if (sharedReminderAudioCtx.state === 'suspended') {
    void sharedReminderAudioCtx.resume().catch(() => {});
  }
  return sharedReminderAudioCtx;
}

export function unlockReminderSoundAudio(): void {
  getReminderAudioContext();
}

function scheduleTone(
  ctx: AudioContext,
  options: {
    freq: number;
    startOffset: number;
    duration: number;
    peakGain: number;
    type?: OscillatorType;
    attack?: number;
  }
): void {
  const startTime = ctx.currentTime + options.startOffset;
  const attack = options.attack ?? 0.018;
  const endTime = startTime + options.duration;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(options.peakGain, startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(endTime + 0.02);
}

export function playReminderNotificationSound(
  preference: ReminderSoundPreference,
  options?: {
    globalMuted?: boolean;
    forcePlayEvenIfDisabled?: boolean;
    overrideSoundId?: ReminderSoundId;
    requireUserActivation?: boolean;
  }
): boolean {
  if (options?.globalMuted) return false;
  const soundId = options?.overrideSoundId ?? preference.soundId;
  if (!options?.forcePlayEvenIfDisabled && !preference.enabled) return false;
  if (soundId === 'silent') return false;

  if (
    options?.requireUserActivation &&
    !sharedReminderAudioCtx &&
    typeof navigator !== 'undefined' &&
    'userActivation' in navigator &&
    navigator.userActivation &&
    !navigator.userActivation.hasBeenActive
  ) {
    return false;
  }

  const ctx = getReminderAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    switch (soundId) {
      case 'crystal-chime': {
        // Gentle Apple-like two-note crystalline chime (G5 -> C6)
        scheduleTone(ctx, {
          freq: 783.99,
          startOffset: 0,
          duration: 0.55,
          peakGain: 0.075,
          type: 'sine',
          attack: 0.012,
        });
        scheduleTone(ctx, {
          freq: 1567.98,
          startOffset: 0,
          duration: 0.38,
          peakGain: 0.018,
          type: 'sine',
          attack: 0.012,
        });
        scheduleTone(ctx, {
          freq: 1046.5,
          startOffset: 0.14,
          duration: 0.85,
          peakGain: 0.085,
          type: 'sine',
          attack: 0.014,
        });
        scheduleTone(ctx, {
          freq: 2093.0,
          startOffset: 0.14,
          duration: 0.55,
          peakGain: 0.016,
          type: 'sine',
          attack: 0.014,
        });
        return true;
      }

      case 'singing-bowl': {
        // Warm Zen singing bowl overtones (D4 + harmonic partial)
        scheduleTone(ctx, {
          freq: 293.66,
          startOffset: 0,
          duration: 1.5,
          peakGain: 0.085,
          type: 'sine',
          attack: 0.04,
        });
        scheduleTone(ctx, {
          freq: 587.33,
          startOffset: 0,
          duration: 1.1,
          peakGain: 0.028,
          type: 'sine',
          attack: 0.04,
        });
        scheduleTone(ctx, {
          freq: 809.3,
          startOffset: 0.01,
          duration: 0.85,
          peakGain: 0.015,
          type: 'sine',
          attack: 0.03,
        });
        return true;
      }

      case 'bamboo-drop': {
        // Soft hollow bamboo water-drop taps (A4 -> D5)
        scheduleTone(ctx, {
          freq: 440,
          startOffset: 0,
          duration: 0.24,
          peakGain: 0.08,
          type: 'triangle',
          attack: 0.008,
        });
        scheduleTone(ctx, {
          freq: 587.33,
          startOffset: 0.11,
          duration: 0.36,
          peakGain: 0.085,
          type: 'sine',
          attack: 0.01,
        });
        return true;
      }

      case 'soft-harp': {
        // Delicate C-major pentatonic bloom (C5 -> E5 -> G5)
        scheduleTone(ctx, {
          freq: 523.25,
          startOffset: 0,
          duration: 0.6,
          peakGain: 0.06,
          type: 'sine',
          attack: 0.015,
        });
        scheduleTone(ctx, {
          freq: 659.25,
          startOffset: 0.11,
          duration: 0.65,
          peakGain: 0.065,
          type: 'sine',
          attack: 0.015,
        });
        scheduleTone(ctx, {
          freq: 783.99,
          startOffset: 0.22,
          duration: 0.9,
          peakGain: 0.072,
          type: 'sine',
          attack: 0.015,
        });
        return true;
      }

      default:
        return false;
    }
  } catch {
    return false;
  }
}
