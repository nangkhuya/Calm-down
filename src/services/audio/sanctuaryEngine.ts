import type { SanctuaryTrackConfig } from '../../types/index.ts';

export type TrackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface TrackRuntimeState {
  status: TrackStatus;
  volume: number;
  errorMessage?: string;
}

interface InternalTrackNode {
  audio: HTMLAudioElement;
  gainNode: GainNode | null;
  sourceNode: MediaElementAudioSourceNode | null;
  volume: number;
  status: TrackStatus;
  errorMessage?: string;
}

const FADE_DURATION_SEC = 0.8;

export class SanctuaryAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private tracks = new Map<string, InternalTrackNode>();
  private masterVolume = 0.75;
  private onStateChange: (() => void) | null = null;

  constructor(configs: SanctuaryTrackConfig[], initialMasterVolume = 0.75) {
    this.masterVolume = initialMasterVolume;
    for (const cfg of configs) {
      const audio = new Audio();
      audio.src = cfg.audioSrc;
      audio.loop = true;
      audio.preload = 'none';
      audio.crossOrigin = 'anonymous';
      this.tracks.set(cfg.id, {
        audio,
        gainNode: null,
        sourceNode: null,
        volume: 0.7,
        status: 'idle',
      });
    }
  }

  public setListener(listener: () => void): void {
    this.onStateChange = listener;
  }

  private emit(): void {
    this.onStateChange?.();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private connectTrackGraph(id: string, node: InternalTrackNode): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      node.audio.volume = Math.max(0, Math.min(1, node.volume * this.masterVolume));
      return;
    }
    if (!node.sourceNode) {
      try {
        node.sourceNode = ctx.createMediaElementSource(node.audio);
        node.gainNode = ctx.createGain();
        node.gainNode.gain.setValueAtTime(0, ctx.currentTime);
        node.sourceNode.connect(node.gainNode);
        node.gainNode.connect(this.masterGain);
      } catch {
        // Fallback if MediaElementAudioSourceNode cannot attach
        node.audio.volume = Math.max(0, Math.min(1, node.volume * this.masterVolume));
      }
    }
  }

  public async playTrack(id: string): Promise<void> {
    const node = this.tracks.get(id);
    if (!node) return;

    node.status = 'loading';
    node.errorMessage = undefined;
    this.emit();

    this.connectTrackGraph(id, node);

    try {
      await node.audio.play();
      node.status = 'playing';
      if (this.ctx && node.gainNode) {
        const now = this.ctx.currentTime;
        node.gainNode.gain.cancelScheduledValues(now);
        node.gainNode.gain.setValueAtTime(0, now);
        node.gainNode.gain.linearRampToValueAtTime(node.volume, now + FADE_DURATION_SEC);
      } else {
        node.audio.volume = Math.max(0, Math.min(1, node.volume * this.masterVolume));
      }
      this.emit();
    } catch {
      node.status = 'error';
      node.errorMessage =
        'Không thể tải hoặc phát tệp âm thanh này. Hãy kiểm tra tệp âm thanh hoặc bộ nhớ ngoại tuyến.';
      this.emit();
    }
  }

  public pauseTrack(id: string): void {
    const node = this.tracks.get(id);
    if (!node) return;

    if (this.ctx && node.gainNode && node.status === 'playing') {
      const now = this.ctx.currentTime;
      node.gainNode.gain.cancelScheduledValues(now);
      node.gainNode.gain.setValueAtTime(node.gainNode.gain.value, now);
      node.gainNode.gain.linearRampToValueAtTime(0, now + 0.35);
      setTimeout(() => {
        if (node.status === 'paused') {
          node.audio.pause();
        }
      }, 360);
    } else {
      node.audio.pause();
    }

    node.status = 'paused';
    this.emit();
  }

  public async toggleTrack(id: string): Promise<void> {
    const node = this.tracks.get(id);
    if (!node) return;
    if (node.status === 'playing' || node.status === 'loading') {
      this.pauseTrack(id);
    } else {
      await this.playTrack(id);
    }
  }

  public setTrackVolume(id: string, volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    const node = this.tracks.get(id);
    if (!node) return;
    node.volume = clamped;
    if (this.ctx && node.gainNode) {
      node.gainNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.08);
    } else {
      node.audio.volume = clamped * this.masterVolume;
    }
    this.emit();
  }

  public setMasterVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.masterVolume = clamped;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.08);
    } else {
      for (const node of this.tracks.values()) {
        node.audio.volume = node.volume * clamped;
      }
    }
    this.emit();
  }

  public stopAllWithFade(): void {
    for (const [id, node] of this.tracks.entries()) {
      if (node.status === 'playing' || node.status === 'loading') {
        this.pauseTrack(id);
      }
    }
  }

  public getTrackStates(): Record<string, TrackRuntimeState> {
    const out: Record<string, TrackRuntimeState> = {};
    for (const [id, node] of this.tracks.entries()) {
      out[id] = {
        status: node.status,
        volume: node.volume,
        errorMessage: node.errorMessage,
      };
    }
    return out;
  }

  public getActiveCount(): number {
    let count = 0;
    for (const node of this.tracks.values()) {
      if (node.status === 'playing') count++;
    }
    return count;
  }

  public dispose(): void {
    for (const node of this.tracks.values()) {
      node.audio.pause();
      node.audio.src = '';
      node.sourceNode?.disconnect();
      node.gainNode?.disconnect();
    }
    this.tracks.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
