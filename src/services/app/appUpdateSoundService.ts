import { resolveAssetSrc } from '../../utils/standaloneAssets.ts';

export const APP_UPDATE_MEOW_SOUND_SRC = '/assets/aistudio/meow_56156f06.wav';
export const DEFAULT_APP_UPDATE_SOUND_VOLUME = 0.75;
export const APP_UPDATE_SOUND_COOLDOWN_MS = 600;

export interface AppUpdateSoundOptions {
  muted?: boolean;
  volume?: number;
}

export interface ShouldPlayAppUpdateSoundParams extends AppUpdateSoundOptions {
  nowMs?: number;
  lastPlayedAtMs?: number;
  cooldownMs?: number;
}

export function clampAppUpdateSoundVolume(volume?: number): number {
  if (typeof volume !== 'number' || !Number.isFinite(volume)) {
    return DEFAULT_APP_UPDATE_SOUND_VOLUME;
  }
  return Math.max(0, Math.min(1, volume));
}

export function shouldPlayAppUpdateSound({
  muted = false,
  volume,
  nowMs = Date.now(),
  lastPlayedAtMs = 0,
  cooldownMs = APP_UPDATE_SOUND_COOLDOWN_MS,
}: ShouldPlayAppUpdateSoundParams): boolean {
  if (muted) return false;
  if (clampAppUpdateSoundVolume(volume) <= 0) return false;
  if (lastPlayedAtMs > 0 && nowMs - lastPlayedAtMs < cooldownMs) {
    return false;
  }
  return true;
}

class AppUpdateSoundEngine {
  private ctx: AudioContext | null = null;
  private decodedBuffer: AudioBuffer | null = null;
  private loadedSrc: string | null = null;
  private loadFailed = false;
  private preloadPromise: Promise<void> | null = null;
  private lastPlayedAtMs = 0;
  private activeListenerRefs = 0;
  private listenersAttached = false;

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

  private readonly handleUnlockGesture = () => {
    void this.unlockAndPreload().then((unlocked) => {
      if (unlocked && (this.decodedBuffer || this.loadFailed)) {
        this.detachUnlockListeners();
      }
    });
  };

  private detachUnlockListeners(): void {
    if (!this.listenersAttached || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.handleUnlockGesture, { capture: true });
    window.removeEventListener('keydown', this.handleUnlockGesture, { capture: true });
    this.listenersAttached = false;
  }

  public registerUnlockListeners(): () => void {
    if (typeof window === 'undefined') {
      return () => {};
    }

    this.activeListenerRefs += 1;
    if (!this.listenersAttached) {
      window.addEventListener('pointerdown', this.handleUnlockGesture, {
        capture: true,
        passive: true,
      });
      window.addEventListener('keydown', this.handleUnlockGesture, {
        capture: true,
        passive: true,
      });
      this.listenersAttached = true;
    }

    return () => {
      this.activeListenerRefs = Math.max(0, this.activeListenerRefs - 1);
      if (this.activeListenerRefs === 0) {
        this.detachUnlockListeners();
      }
    };
  }

  public async unlockAndPreload(): Promise<boolean> {
    const ctx = this.getAudioContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      // Autoplay policy may still keep context suspended if outside a user gesture
    }
    void this.preload();
    return ctx.state === 'running';
  }

  public async preload(): Promise<void> {
    const targetSrc = resolveAssetSrc(APP_UPDATE_MEOW_SOUND_SRC);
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
        this.loadFailed = true;
      } finally {
        this.preloadPromise = null;
      }
    })();

    return this.preloadPromise;
  }

  private playBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number): boolean {
    try {
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.02);

      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(now);
      return true;
    } catch {
      return false;
    }
  }

  private async playWithHtmlAudio(targetSrc: string, volume: number): Promise<boolean> {
    if (typeof Audio === 'undefined') return false;
    try {
      const audio = new Audio(targetSrc);
      audio.preload = 'auto';
      audio.volume = volume;
      await audio.play();
      return true;
    } catch {
      return false;
    }
  }

  public async playUpdateMeow(options: AppUpdateSoundOptions = {}): Promise<boolean> {
    const nowMs = Date.now();
    if (
      !shouldPlayAppUpdateSound({
        muted: options.muted,
        volume: options.volume,
        nowMs,
        lastPlayedAtMs: this.lastPlayedAtMs,
      })
    ) {
      return false;
    }

    this.lastPlayedAtMs = nowMs;

    const safeVolume = clampAppUpdateSoundVolume(options.volume);
    const targetSrc = resolveAssetSrc(APP_UPDATE_MEOW_SOUND_SRC);
    const ctx = this.getAudioContext();

    if (ctx) {
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // Ignore autoplay restriction errors
        }
      }

      if (ctx.state === 'running') {
        if (!this.decodedBuffer && !this.loadFailed) {
          await this.preload();
        }
        if (this.decodedBuffer && this.loadedSrc === targetSrc) {
          if (this.playBuffer(ctx, this.decodedBuffer, safeVolume)) {
            return true;
          }
        }
      }
    }

    return this.playWithHtmlAudio(targetSrc, safeVolume);
  }
}

export const appUpdateSoundEngine = new AppUpdateSoundEngine();

export function registerAppUpdateSoundUnlock(): () => void {
  return appUpdateSoundEngine.registerUnlockListeners();
}

export function playAppUpdateMeowSound(options?: AppUpdateSoundOptions): Promise<boolean> {
  return appUpdateSoundEngine.playUpdateMeow(options);
}
