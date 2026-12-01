import { loadNarrationSettings } from '../../../services/audio/narrationService.ts';

let gardenAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (gardenAudioCtx && gardenAudioCtx.state !== 'closed') {
    return gardenAudioCtx;
  }
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    gardenAudioCtx = new Ctor();
    return gardenAudioCtx;
  } catch {
    return null;
  }
}

export async function playGardenChime(
  kind: 'water' | 'bloom' | 'dissolve' | 'sow'
): Promise<void> {
  if (loadNarrationSettings().muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    return;
  }
  if (ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const notes =
    kind === 'bloom'
      ? [523.25, 659.25, 783.99] // C5 E5 G5
      : kind === 'water'
        ? [440, 587.33] // A4 D5 gentle drop
        : kind === 'dissolve'
          ? [392.0, 523.25, 659.25] // G4 C5 E5 airy
          : [349.23, 440]; // F4 A4 soft sow

  notes.forEach((freq, idx) => {
    try {
      const startAt = now + idx * 0.085;
      const decay = kind === 'dissolve' ? 1.8 : 1.15;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(0.045, startAt + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + decay);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + decay + 0.05);
    } catch {
      // Ignore Web Audio failures gracefully
    }
  });
}
