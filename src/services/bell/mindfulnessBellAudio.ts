import { BELL_SRC } from '../../config/mindfulnessBellConfig.ts';
import { resolveAssetSrc } from '../../utils/standaloneAssets.ts';

export interface PlayBellResult {
  played: boolean;
  audioLocked: boolean;
}

class MindfulnessBellAudioEngine {
  private ctx: AudioContext | null = null;
  private decodedBuffer: AudioBuffer | null = null;
  private loadedSrc: string | null = null;
  private loadFailed = false;
  private preloadPromise: Promise<void> | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx && this.ctx.state !== 'closed') {
      return this.ctx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this.ctx = new AudioCtx();
      return this.ctx;
    } catch {
      return null;
    }
  }

  public isUnlocked(): boolean {
    const ctx = this.getAudioContext();
    return Boolean(ctx && ctx.state === 'running');
  }

  /**
   * Call synchronously inside a user gesture (toggle ON, test button, or global pointerdown/keydown).
   */
  public async unlockAndPreload(): Promise<boolean> {
    const ctx = this.getAudioContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      // Autoplay policy may still keep context suspended if not in a user gesture
    }
    void this.preload();
    return ctx.state === 'running';
  }

  public async preload(): Promise<void> {
    const targetSrc = resolveAssetSrc(BELL_SRC);
    if (this.decodedBuffer && this.loadedSrc === targetSrc) return;
    if (this.loadFailed && this.loadedSrc === targetSrc) return;
    if (this.preloadPromise && this.loadedSrc === targetSrc) {
      return this.preloadPromise;
    }

    const ctx = this.getAudioContext();
    if (!ctx || typeof fetch !== 'function') {
      this.loadedSrc = targetSrc;
      this.loadFailed = true;
      return;
    }

    this.loadedSrc = targetSrc;
    this.loadFailed = false;

    this.preloadPromise = (async () => {
      try {
        const res = await fetch(targetSrc);
        if (!res.ok) {
          this.loadFailed = true;
          return;
        }
        const arrayBuf = await res.arrayBuffer();
        const audioBuf = await ctx.decodeAudioData(arrayBuf);
        this.decodedBuffer = audioBuf;
        this.loadFailed = false;
      } catch {
        // Fallback to synthesized Web Audio bell quietly without showing errors
        this.loadFailed = true;
      } finally {
        this.preloadPromise = null;
      }
    })();

    return this.preloadPromise;
  }

  public async playBell(volume: number, soundEnabled: boolean): Promise<PlayBellResult> {
    if (!soundEnabled || volume <= 0) {
      return { played: false, audioLocked: false };
    }

    const ctx = this.getAudioContext();
    if (!ctx) {
      return { played: false, audioLocked: false };
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Suspended by browser autoplay policy
      }
    }

    if (ctx.state !== 'running') {
      return { played: false, audioLocked: true };
    }

    const safeVolume = Math.max(0, Math.min(1, volume));
    const targetSrc = resolveAssetSrc(BELL_SRC);

    if (!this.decodedBuffer && !this.loadFailed) {
      await this.preload();
    }

    if (this.decodedBuffer && this.loadedSrc === targetSrc) {
      this.playBuffer(ctx, this.decodedBuffer, safeVolume);
      return { played: true, audioLocked: false };
    }

    this.playSynthesizedBell(ctx, safeVolume);
    return { played: true, audioLocked: false };
  }

  private playBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number): void {
    try {
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.3);

      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(now);
    } catch {
      this.playSynthesizedBell(ctx, volume);
    }
  }

  /**
   * Gentle singing-bowl / temple bell synthesis (harmonic sine partials fading over ~5s).
   */
  private playSynthesizedBell(ctx: AudioContext, volume: number): void {
    try {
      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(volume * 0.6, now + 0.3);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.0);
      masterGain.connect(ctx.destination);

      const partials: Array<{ freq: number; gain: number; decay: number }> = [
        { freq: 329.63, gain: 0.55, decay: 5.0 },
        { freq: 659.25, gain: 0.24, decay: 3.8 },
        { freq: 912.0, gain: 0.14, decay: 2.9 },
        { freq: 1345.0, gain: 0.08, decay: 2.1 },
      ];

      partials.forEach((partial) => {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(partial.freq, now);

        oscGain.gain.setValueAtTime(partial.gain, now);
        oscGain.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);

        osc.connect(oscGain);
        oscGain.connect(masterGain);

        osc.start(now);
        osc.stop(now + partial.decay + 0.05);
      });
    } catch {
      // Fail gracefully without exposing UI errors
    }
  }
}

export const mindfulnessBellAudio = new MindfulnessBellAudioEngine();
