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

let lastSnipSoundMs = 0;
let snipNoiseBuffer: AudioBuffer | null = null;

function getSnipNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  if (snipNoiseBuffer && snipNoiseBuffer.sampleRate === ctx.sampleRate) {
    return snipNoiseBuffer;
  }
  try {
    const length = Math.floor(ctx.sampleRate * 0.085);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const env = Math.sin((i / length) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    snipNoiseBuffer = buf;
    return buf;
  } catch {
    return null;
  }
}

/** Soft, calming ASMR-style garden shear snip sound (strictly rate-limited & mute-aware) */
export function playGardenSnip(intensity = 1): void {
  if (loadNarrationSettings().muted) return;
  const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (nowPerf - lastSnipSoundMs < 95) return;
  lastSnipSoundMs = nowPerf;

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
    return;
  }
  if (ctx.state !== 'running') return;

  try {
    const now = ctx.currentTime;
    const clampedIntensity = Math.max(0.45, Math.min(1.15, intensity));
    const noiseBuf = getSnipNoiseBuffer(ctx);
    if (noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400 + Math.random() * 900, now);
      filter.frequency.exponentialRampToValueAtTime(4200, now + 0.055);
      filter.Q.value = 1.6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.036 * clampedIntensity, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.072);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.08);
    }

    // Subtle crisp steel blade kiss overtone
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1680 + Math.random() * 260, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.04);

    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.linearRampToValueAtTime(0.011 * clampedIntensity, now + 0.004);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.048);
  } catch {
    // Ignore Web Audio failures gracefully
  }
}

export async function playGardenChime(
  kind: 'water' | 'bloom' | 'dissolve' | 'sow' | 'clean'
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
      : kind === 'clean'
        ? [392.0, 493.88, 587.33, 783.99] // G4 B4 D5 G5 — airy refreshed meadow
        : kind === 'water'
          ? [440, 587.33] // A4 D5 gentle drop
          : kind === 'dissolve'
            ? [392.0, 523.25, 659.25] // G4 C5 E5 airy
            : [349.23, 440]; // F4 A4 soft sow

  notes.forEach((freq, idx) => {
    try {
      const startAt = now + idx * 0.085;
      const decay = kind === 'dissolve' || kind === 'clean' ? 1.85 : 1.15;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(kind === 'clean' ? 0.038 : 0.045, startAt + 0.04);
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
