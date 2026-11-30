import { CONFIG } from './koiConfig.ts';

/**
 * Pure procedural Web Audio synthesizer for Hồ Koi:
 * - Filtered pink-noise ambient water bed modulated by slow LFO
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
  private lfoOsc: OscillatorNode | null = null;
  private enabled = false;
  private globalMuted = false;

  public isEnabled(): boolean {
    return this.enabled && !this.globalMuted;
  }

  public setGlobalMuted(muted: boolean): void {
    this.globalMuted = muted;
    this.syncAmbientGain();
  }

  public async setEnabled(nextEnabled: boolean): Promise<void> {
    this.enabled = nextEnabled;
    if (nextEnabled) {
      await this.ensureContextReady();
    }
    this.syncAmbientGain();
  }

  private async ensureContextReady(): Promise<void> {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);
      this.setupAmbientWaterBed();
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Browser autoplay guard if not inside gesture
      }
    }
  }

  private setupAmbientWaterBed(): void {
    if (!this.ctx || !this.masterGain) return;

    // 4-second looping pink-noise buffer (Paul Kellet Voss-style approximation)
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const channel = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      channel[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 410;
    filter.Q.value = 0.7;

    // Gentle LFO breathing the filter cutoff slowly
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.12;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    source.start();
    lfo.start();

    this.ambientSource = source;
    this.lfoOsc = lfo;
    this.ambientGain = gain;
  }

  private syncAmbientGain(): void {
    if (!this.ctx || !this.ambientGain) return;
    const target = this.isEnabled() ? CONFIG.audio.ambientWaterGain : 0;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setTargetAtTime(target, now, 0.28);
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
    if (this.globalMuted) return;
    // Allow soft completion bell if user enabled audio OR even gently initialize if allowed
    if (!this.enabled) return;
    await this.ensureContextReady();
    if (!this.ctx || !this.masterGain) return;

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
    try {
      this.ambientSource?.stop();
    } catch {
      // Ignore already stopped
    }
    try {
      this.lfoOsc?.stop();
    } catch {
      // Ignore already stopped
    }
    this.ambientSource = null;
    this.lfoOsc = null;
    this.ambientGain = null;
    this.masterGain = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
