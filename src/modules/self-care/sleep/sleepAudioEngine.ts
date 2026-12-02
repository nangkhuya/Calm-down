export type SleepSoundType = 'brown' | 'pink' | 'rain';

/**
 * Bộ tạo âm nền hoàn toàn cục bộ bằng Web Audio API (không dùng file âm thanh ngoài).
 * Hỗ trợ Brown noise, Pink noise và tiếng mưa dịu, kèm hẹn giờ tự tắt dần (fade out).
 */
export class SleepAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private fadeTimerId: number | null = null;

  public start(soundType: SleepSoundType, volume = 0.25, fadeAfterMinutes?: number): void {
    this.stopImmediate();

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Trình duyệt không hỗ trợ Web Audio API.');
    }

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const bufferSeconds = 4;
    const bufferSize = ctx.sampleRate * bufferSeconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (soundType === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.8;
      }
    } else if (soundType === 'pink') {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    } else {
      // Procedural soft rain texture (filtered noise with gentle drop modulation)
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        const slowWave = 0.78 + 0.22 * Math.sin((i / ctx.sampleRate) * Math.PI * 0.5);
        lastOut = (lastOut + 0.08 * white) / 1.08;
        const droplet = Math.random() > 0.996 ? (Math.random() * 2 - 1) * 0.22 : 0;
        data[i] = (lastOut * 1.8 + droplet) * slowWave;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = soundType === 'brown' ? 380 : soundType === 'pink' ? 950 : 1400;

    const gain = ctx.createGain();
    const safeVolume = Math.max(0.02, Math.min(0.6, volume));
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(safeVolume, ctx.currentTime + 1.2);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.sourceNode = source;
    this.filterNode = filter;
    this.masterGain = gain;

    if (fadeAfterMinutes && fadeAfterMinutes > 0) {
      this.scheduleFadeOut(fadeAfterMinutes * 60);
    }
  }

  public setVolume(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const safeVolume = Math.max(0.02, Math.min(0.6, volume));
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(safeVolume, this.ctx.currentTime, 0.15);
  }

  public scheduleFadeOut(totalSeconds: number, onDone?: () => void): void {
    if (this.fadeTimerId !== null) {
      window.clearTimeout(this.fadeTimerId);
      this.fadeTimerId = null;
    }
    if (!this.ctx || !this.masterGain || totalSeconds <= 0) return;

    const fadeWindowSeconds = Math.min(20, Math.max(3, Math.round(totalSeconds * 0.2)));
    const fadeStartMs = Math.max(0, (totalSeconds - fadeWindowSeconds) * 1000);

    this.fadeTimerId = window.setTimeout(() => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + fadeWindowSeconds);

      this.fadeTimerId = window.setTimeout(() => {
        this.stopImmediate();
        onDone?.();
      }, fadeWindowSeconds * 1000 + 250);
    }, fadeStartMs);
  }

  public pause(): void {
    if (this.fadeTimerId !== null) {
      window.clearTimeout(this.fadeTimerId);
      this.fadeTimerId = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  public async resume(remainingSeconds?: number, onDone?: () => void): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    if (typeof remainingSeconds === 'number' && remainingSeconds > 0) {
      this.scheduleFadeOut(remainingSeconds, onDone);
    }
  }

  public stopImmediate(): void {
    if (this.fadeTimerId !== null) {
      window.clearTimeout(this.fadeTimerId);
      this.fadeTimerId = null;
    }
    try {
      this.sourceNode?.stop();
    } catch {
      // Ignore already stopped
    }
    this.sourceNode?.disconnect();
    this.filterNode?.disconnect();
    this.masterGain?.disconnect();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
    }
    this.sourceNode = null;
    this.filterNode = null;
    this.masterGain = null;
    this.ctx = null;
  }
}
