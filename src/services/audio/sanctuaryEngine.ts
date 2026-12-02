import type { SanctuaryTrackConfig } from '../../types/index.ts';
import { resolveAssetSrc } from '../../utils/standaloneAssets.ts';
import { RAIN_LAYERS } from './rainLayers.ts';
import {
  computeOrganicFoleyParams,
  getTeaPresetVolumes,
  TEA_FOLEY_ACTIONS,
  TEA_ROOM_LAYERS,
  type TeaFoleyId,
  type TeaLayerId,
  type TeaStatePresetId,
} from './teaRoomPresets.ts';

export type TrackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface TrackRuntimeState {
  status: TrackStatus;
  volume: number;
  errorMessage?: string;
}

interface LoopChannel {
  id: string;
  src: string;
  volume: number;
  status: TrackStatus;
  errorMessage?: string;
  buffer: AudioBuffer | null;
  sourceNode: AudioBufferSourceNode | null;
  gainNode: GainNode | null;
  mediaElement: HTMLMediaElement | null;
}

const FADE_DURATION_SEC = 0.9;
const VIDEO_PATH_PATTERN = /\.(mp4|m4v|webm|mov|ogv)(\?|#|$)/i;

function isExternalUrl(src: string): boolean {
  return /^https?:\/\//i.test(src.trim());
}

function isVideoSource(src: string): boolean {
  return VIDEO_PATH_PATTERN.test(src.trim());
}

export class SanctuaryAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channels = new Map<string, LoopChannel>();
  private decodedCache = new Map<string, AudioBuffer>();
  private foleyBuffers = new Map<string, AudioBuffer>();
  private foleySrcs = new Map<string, string>();
  private masterVolume = 0.75;
  private muted = false;
  private onStateChange: (() => void) | null = null;
  private disposed = false;

  constructor(configs: SanctuaryTrackConfig[], initialMasterVolume = 0.75) {
    this.masterVolume = initialMasterVolume;

    for (const cfg of configs) {
      if (cfg.mediaKind === 'youtube') continue;
      this.channels.set(cfg.id, {
        id: cfg.id,
        src: cfg.audioSrc,
        volume: 0.7,
        status: 'idle',
        buffer: null,
        sourceNode: null,
        gainNode: null,
        mediaElement: null,
      });
    }

    for (const layer of TEA_ROOM_LAYERS) {
      this.channels.set(layer.id, {
        id: layer.id,
        src: layer.audioSrc,
        volume: layer.defaultVolume,
        status: 'idle',
        buffer: null,
        sourceNode: null,
        gainNode: null,
        mediaElement: null,
      });
    }

    for (const rainLayer of RAIN_LAYERS) {
      this.channels.set(rainLayer.id, {
        id: rainLayer.id,
        src: rainLayer.audioSrc,
        volume: rainLayer.defaultVolume,
        status: 'idle',
        buffer: null,
        sourceNode: null,
        gainNode: null,
        mediaElement: null,
      });
    }

    for (const foley of TEA_FOLEY_ACTIONS) {
      this.foleySrcs.set(foley.id, foley.audioSrc);
    }
  }

  public setListener(listener: () => void): void {
    this.onStateChange = listener;
  }

  private emit(): void {
    if (!this.disposed) {
      this.onStateChange?.();
    }
  }

  private getEffectiveMasterVolume(): number {
    return this.muted ? 0 : this.masterVolume;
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
      this.masterGain.gain.value = this.getEffectiveMasterVolume();
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private async fetchAndDecode(src: string, ctx: AudioContext): Promise<AudioBuffer> {
    const resolvedSrc = resolveAssetSrc(src);
    const cached = this.decodedCache.get(src);
    if (cached) return cached;
    const response = await fetch(resolvedSrc);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const arrayBuf = await response.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf);
    this.decodedCache.set(src, decoded);
    return decoded;
  }

  private stopWebAudioNodes(channel: LoopChannel): void {
    if (channel.sourceNode) {
      try {
        channel.sourceNode.stop();
      } catch {
        // Ignore if already stopped
      }
      channel.sourceNode.disconnect();
      channel.sourceNode = null;
    }
    if (channel.gainNode) {
      channel.gainNode.disconnect();
      channel.gainNode = null;
    }
  }

  private disposeMediaElement(channel: LoopChannel): void {
    if (!channel.mediaElement) return;
    try {
      channel.mediaElement.pause();
      channel.mediaElement.removeAttribute('src');
      channel.mediaElement.load();
    } catch {
      // Ignore cleanup error
    }
    channel.mediaElement = null;
  }

  private stopChannelNodes(channel: LoopChannel, resetTime = false): void {
    this.stopWebAudioNodes(channel);
    if (channel.mediaElement) {
      channel.mediaElement.pause();
      if (resetTime) {
        try {
          channel.mediaElement.currentTime = 0;
        } catch {
          // Ignore seek error
        }
      }
    }
  }

  private createMediaElementForChannel(src: string): HTMLMediaElement {
    const resolved = isExternalUrl(src) ? src : resolveAssetSrc(src);
    const el: HTMLMediaElement =
      typeof document !== 'undefined' && isVideoSource(src)
        ? document.createElement('video')
        : new Audio();

    el.src = resolved;
    el.loop = true;
    el.preload = 'auto';
    if ('playsInline' in el) {
      (el as HTMLVideoElement).playsInline = true;
    }
    return el;
  }

  private async playViaMediaElement(channel: LoopChannel): Promise<void> {
    if (!channel.mediaElement) {
      channel.mediaElement = this.createMediaElementForChannel(channel.src);
    }
    const el = channel.mediaElement;
    el.volume = Math.max(0, Math.min(1, channel.volume * this.getEffectiveMasterVolume()));
    await el.play();
    if (this.disposed) {
      el.pause();
      return;
    }
    channel.status = 'playing';
    channel.errorMessage = undefined;
    this.emit();
  }

  public upsertChannel(id: string, src: string, initialVolume = 0.7): void {
    if (this.disposed) return;
    const existing = this.channels.get(id);
    if (existing) {
      if (existing.src !== src) {
        void this.setChannelSource(id, src);
      }
      return;
    }
    this.channels.set(id, {
      id,
      src,
      volume: Math.max(0, Math.min(1, initialVolume)),
      status: 'idle',
      buffer: null,
      sourceNode: null,
      gainNode: null,
      mediaElement: null,
    });
    this.emit();
  }

  public removeChannel(id: string): void {
    const channel = this.channels.get(id);
    if (!channel) return;
    this.stopWebAudioNodes(channel);
    this.disposeMediaElement(channel);
    this.channels.delete(id);
    this.emit();
  }

  public async playTrack(id: string, fadeMs?: number): Promise<void> {
    const channel = this.channels.get(id);
    if (!channel || this.disposed) return;

    channel.status = 'loading';
    channel.errorMessage = undefined;
    this.emit();

    // External http(s) URLs (mp3, mp4, online streams) play directly via HTMLMediaElement
    // to avoid CORS fetch restrictions and support MP4/streaming cleanly.
    if (isExternalUrl(channel.src)) {
      this.stopWebAudioNodes(channel);
      try {
        await this.playViaMediaElement(channel);
      } catch {
        channel.status = 'error';
        channel.errorMessage =
          'Không thể phát nguồn âm thanh online này. Hãy kiểm tra lại đường dẫn link trực tiếp (MP3, MP4) hoặc kết nối mạng.';
        this.emit();
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      try {
        await this.playViaMediaElement(channel);
      } catch {
        channel.status = 'error';
        channel.errorMessage =
          'Không thể phát tệp âm thanh này. Vui lòng kiểm tra kết nối hoặc bộ nhớ ngoại tuyến.';
        this.emit();
      }
      return;
    }

    try {
      if (!channel.buffer) {
        channel.buffer = await this.fetchAndDecode(channel.src, ctx);
      }
      if (this.disposed) return;

      this.stopChannelNodes(channel);

      const source = ctx.createBufferSource();
      source.buffer = channel.buffer;
      source.loop = true;

      const gainNode = ctx.createGain();
      const now = ctx.currentTime;
      const fadeSeconds = typeof fadeMs === 'number' && fadeMs >= 0 ? fadeMs / 1000 : FADE_DURATION_SEC;
      gainNode.gain.setValueAtTime(0, now);
      gainNode.gain.linearRampToValueAtTime(channel.volume, now + fadeSeconds);

      source.connect(gainNode);
      gainNode.connect(this.masterGain);
      source.start(0);

      channel.sourceNode = source;
      channel.gainNode = gainNode;
      channel.status = 'playing';
      this.emit();
    } catch {
      try {
        await this.playViaMediaElement(channel);
      } catch {
        channel.status = 'error';
        channel.errorMessage =
          'Không thể tải hoặc giải mã tệp âm thanh này. Hãy kiểm tra tệp âm thanh hoặc bộ nhớ ngoại tuyến.';
        this.emit();
      }
    }
  }

  public pauseTrack(id: string, fadeMs?: number): void {
    const channel = this.channels.get(id);
    if (!channel) return;

    const fadeDurationMs = typeof fadeMs === 'number' && fadeMs >= 0 ? fadeMs : 350;
    const fadeSeconds = fadeDurationMs / 1000;

    if (this.ctx && channel.gainNode && channel.status === 'playing') {
      const now = this.ctx.currentTime;
      channel.gainNode.gain.cancelScheduledValues(now);
      channel.gainNode.gain.setValueAtTime(channel.gainNode.gain.value, now);
      channel.gainNode.gain.linearRampToValueAtTime(0, now + fadeSeconds);
      const sourceRef = channel.sourceNode;
      setTimeout(() => {
        if (channel.status === 'paused' && channel.sourceNode === sourceRef) {
          this.stopChannelNodes(channel, false);
        }
      }, fadeDurationMs + 20);
    } else {
      this.stopChannelNodes(channel, false);
    }

    channel.status = 'paused';
    this.emit();
  }

  public stopTrack(id: string): void {
    const channel = this.channels.get(id);
    if (!channel) return;
    this.stopChannelNodes(channel, true);
    channel.status = 'idle';
    channel.errorMessage = undefined;
    this.emit();
  }

  public async toggleTrack(id: string): Promise<void> {
    const channel = this.channels.get(id);
    if (!channel) return;
    if (channel.status === 'playing' || channel.status === 'loading') {
      this.pauseTrack(id);
    } else {
      await this.playTrack(id);
    }
  }

  public async setChannelSource(id: string, nextSrc: string): Promise<void> {
    let channel = this.channels.get(id);
    if (this.disposed) return;
    if (!channel) {
      this.upsertChannel(id, nextSrc);
      channel = this.channels.get(id);
      if (!channel) return;
    }
    if (channel.src === nextSrc) return;

    const wasPlaying = channel.status === 'playing' || channel.status === 'loading';
    this.stopWebAudioNodes(channel);
    this.disposeMediaElement(channel);
    channel.src = nextSrc;
    channel.buffer = this.decodedCache.get(nextSrc) ?? null;

    if (wasPlaying) {
      await this.playTrack(id);
    } else {
      channel.status = 'idle';
      channel.errorMessage = undefined;
      this.emit();
    }
  }

  public setTrackVolume(id: string, volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    const channel = this.channels.get(id);
    if (!channel) return;
    channel.volume = clamped;
    if (this.ctx && channel.gainNode) {
      channel.gainNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.08);
    }
    if (channel.mediaElement) {
      channel.mediaElement.volume = Math.max(0, Math.min(1, clamped * this.getEffectiveMasterVolume()));
    }
    this.emit();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
  }

  public setMasterVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.masterVolume = clamped;
    this.syncMasterGain();
    this.emit();
  }

  private syncMasterGain(): void {
    const effective = this.getEffectiveMasterVolume();
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.08);
    }
    for (const ch of this.channels.values()) {
      if (ch.mediaElement) {
        ch.mediaElement.volume = Math.max(0, Math.min(1, ch.volume * effective));
      }
    }
  }

  public async applyTeaStatePreset(
    presetId: Exclude<TeaStatePresetId, 'custom'>
  ): Promise<void> {
    const volumes = getTeaPresetVolumes(presetId);
    const layerIds = Object.keys(volumes) as TeaLayerId[];

    await Promise.all(
      layerIds.map(async (layerId) => {
        const ch = this.channels.get(layerId);
        if (!ch) return;
        ch.volume = volumes[layerId];
        if (ch.status !== 'playing') {
          await this.playTrack(layerId);
        } else if (this.ctx && ch.gainNode) {
          const now = this.ctx.currentTime;
          ch.gainNode.gain.cancelScheduledValues(now);
          ch.gainNode.gain.setValueAtTime(ch.gainNode.gain.value, now);
          ch.gainNode.gain.linearRampToValueAtTime(volumes[layerId], now + 1.1);
        }
      })
    );
    this.emit();
  }

  public async playFoley(id: TeaFoleyId): Promise<{ ok: boolean; error?: string }> {
    const src = this.foleySrcs.get(id);
    if (!src || this.disposed) {
      return { ok: false, error: 'Không tìm thấy hiệu ứng âm thanh.' };
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      try {
        const audio = new Audio(resolveAssetSrc(src));
        audio.volume = this.getEffectiveMasterVolume();
        await audio.play();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Không thể phát hiệu ứng âm thanh này.' };
      }
    }

    try {
      let buffer = this.foleyBuffers.get(id);
      if (!buffer) {
        buffer = await this.fetchAndDecode(src, ctx);
        this.foleyBuffers.set(id, buffer);
      }
      if (this.disposed) return { ok: false };

      const { playbackRate, gain } = computeOrganicFoleyParams(Math.random(), Math.random());
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = playbackRate;

      const gainNode = ctx.createGain();
      gainNode.gain.value = gain;

      source.connect(gainNode);
      gainNode.connect(this.masterGain);
      source.onended = () => {
        source.disconnect();
        gainNode.disconnect();
      };
      source.start(0);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Không thể tải hoặc phát hiệu ứng pha trà này.',
      };
    }
  }

  public stopAllWithFade(): void {
    for (const [id, ch] of this.channels.entries()) {
      if (ch.status === 'playing' || ch.status === 'loading') {
        this.pauseTrack(id);
      }
    }
  }

  public stopAllImmediate(): void {
    for (const [id, ch] of this.channels.entries()) {
      if (ch.status !== 'idle') {
        this.stopTrack(id);
      }
    }
  }

  public pauseAllActive(): string[] {
    const activeIds: string[] = [];
    for (const [id, ch] of this.channels.entries()) {
      if (ch.status === 'playing' || ch.status === 'loading') {
        activeIds.push(id);
        this.pauseTrack(id, 150);
      }
    }
    return activeIds;
  }

  public async resumeTracks(ids: readonly string[]): Promise<void> {
    await Promise.all(ids.map((id) => this.playTrack(id, 250)));
  }

  public getTrackStates(): Record<string, TrackRuntimeState> {
    const out: Record<string, TrackRuntimeState> = {};
    for (const [id, ch] of this.channels.entries()) {
      out[id] = {
        status: ch.status,
        volume: ch.volume,
        errorMessage: ch.errorMessage,
      };
    }
    return out;
  }

  public dispose(): void {
    this.disposed = true;
    for (const ch of this.channels.values()) {
      this.stopWebAudioNodes(ch);
      this.disposeMediaElement(ch);
    }
    this.channels.clear();
    this.decodedCache.clear();
    this.foleyBuffers.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
