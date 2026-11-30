import { resolveAssetSrc } from '../../../utils/standaloneAssets.ts';
import { CONFIG } from './koiConfig.ts';

const KOI_POND_AMBIENT_SRC = '/audio/koi-pond.mp3';

/**
 * Audio engine for Hồ Koi:
 * - Real koi pond ambience loop from Freesound (Bee09 #326630 · CC BY-NC 3.0)
 * - Soft water droplet "plop" on pellet drop
 * - Gentle nibble/peck bubble
 * - Warm additive-partial bell chime on quiet timer completion
 *
 * Defaults to OFF, honors global mute state, creates AudioContext only after explicit user gesture,
 * and smoothly closes AudioContext on dispose().
 */
export class KoiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientBuffer: AudioBuffer | null = null;
  private ambientLoadPromise: Promise<AudioBuffer | null> | null = null;
  private fallbackAmbientAudio: HTMLAudioElement | null = null;
  private enabled = false;
  private globalMuted = false;
  private disposed = false;

  public isEnabled(): boolean {
    return this.enabled && !this.globalMuted;
  }

  public setGlobalMuted(muted: boolean): void {
    this.globalMuted = muted;
    this.syncAmbientGain();
  }

  public async setEnabled(nextEnabled: boolean): Promise<void> {
    if (this.disposed) return;
    this.enabled = nextEnabled;
    if (nextEnabled) {
      await this.ensureContextReady();
      if (this.disposed) return;
      if (this.ctx && this.masterGain) {
        await this.ensureAmbientWaterBed();
      } else {
        await this.ensureFallbackAmbientAudio();
      }
    }
    this.syncAmbientGain();
  }

  private async ensureContextReady(): Promise<void> {
    if (typeof window === 'undefined' || this.disposed) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0;
      this.ambientGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Browser autoplay guard if not inside gesture
      }
    }
  }

  private async loadAmbientBuffer(): Promise<AudioBuffer | null> {
    if (this.ambientBuffer) return this.ambientBuffer;
    if (this.ambientLoadPromise) return this.ambientLoadPromise;

    const ctx = this.ctx;
    if (!ctx) return null;

    this.ambientLoadPromise = (async () => {
      try {
        const response = await fetch(resolveAssetSrc(KOI_POND_AMBIENT_SRC));
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const arrayBuf = await response.arrayBuffer();
        if (this.disposed || !this.ctx) return null;
        const decoded = await this.ctx.decodeAudioData(arrayBuf);
        if (this.disposed) return null;
        this.ambientBuffer = decoded;
        return decoded;
      } catch {
        this.ambientLoadPromise = null;
        return null;
      }
    })();

    return this.ambientLoadPromise;
  }

  private async ensureAmbientWaterBed(): Promise<void> {
    if (this.disposed || !this.ctx || !this.ambientGain) return;
    if (this.ambientSource) return;

    const buffer = await this.loadAmbientBuffer();
    if (this.disposed || !this.ctx || !this.ambientGain) return;

    if (!buffer) {
      await this.ensureFallbackAmbientAudio();
      return;
    }

    if (this.ambientSource) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(this.ambientGain);
    source.start(0);
    this.ambientSource = source;
  }

  private async ensureFallbackAmbientAudio(): Promise<void> {
    if (typeof window === 'undefined' || this.disposed) return;
    if (!this.fallbackAmbientAudio) {
      const audio = new Audio(resolveAssetSrc(KOI_POND_AMBIENT_SRC));
      audio.loop = true;
      audio.volume = 0;
      this.fallbackAmbientAudio = audio;
    }
    if (this.isEnabled()) {
      this.fallbackAmbientAudio.volume = CONFIG.audio.ambientWaterGain;
      try {
        await this.fallbackAmbientAudio.play();
      } catch {
        // Ignore browser autoplay rejection
      }
    }
  }

  private syncAmbientGain(): void {
    const active = this.isEnabled();
    const target = active ? CONFIG.audio.ambientWaterGain : 0;

    if (this.ctx && this.ambientGain) {
      const now = this.ctx.currentTime;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(target, now, 0.32);
    }

    if (this.fallbackAmbientAudio) {
      if (active) {
        this.fallbackAmbientAudio.volume = target;
        void this.fallbackAmbientAudio.play().catch(() => {});
      } else {
        this.fallbackAmbientAudio.pause();
      }
    }
  }

  public playPelletPlop(): void {
    if (!this.isEnabled() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.11);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(CONFIG.audio.plopGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playPeckSound(): void {
    if (!this.isEnabled() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(390, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.08);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(CONFIG.audio.peckGain, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public async playCompletionBell(): Promise<void> {
    if (this.globalMuted || this.disposed) return;
    if (!this.enabled) return;
    await this.ensureContextReady();
    if (this.disposed || !this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const partials: Array<{ freq: number; amp: number; decay: number }> = [
      { freq: 432, amp: 1.0, decay: 4.2 },
      { freq: 864, amp: 0.36, decay: 2.8 },
      { freq: 1296, amp: 0.14, decay: 2.0 },
      { freq: 1732, amp: 0.07, decay: 1.4 },
    ];

    partials.forEach(({ freq, amp, decay }) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(CONFIG.audio.bellGain * amp, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    });
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.ambientSource?.stop();
    } catch {
      // Ignore already stopped
    }
    try {
      this.ambientSource?.disconnect();
    } catch {
      // Ignore already disconnected
    }
    try {
      this.ambientGain?.disconnect();
    } catch {
      // Ignore already disconnected
    }
    try {
      this.masterGain?.disconnect();
    } catch {
      // Ignore already disconnected
    }
    if (this.fallbackAmbientAudio) {
      this.fallbackAmbientAudio.pause();
      this.fallbackAmbientAudio.src = '';
      this.fallbackAmbientAudio = null;
    }
    this.ambientSource = null;
    this.ambientBuffer = null;
    this.ambientLoadPromise = null;
    this.ambientGain = null;
    this.masterGain = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
