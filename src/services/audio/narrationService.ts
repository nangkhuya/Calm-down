import { resolveAssetSrc } from '../../utils/standaloneAssets.ts';

export const NARRATION_SETTINGS_STORAGE_KEY = 'an_tam_narration_settings_v1';
export const NARRATION_SETTINGS_EVENT = 'antam:narration-settings-changed';

export const SPEECH_RATE_MIN = 0.7;
export const SPEECH_RATE_MAX = 1.15;

export const SPEECH_RATE_PRESETS = [
  { id: 'slow', label: 'Chậm', value: 0.75 },
  { id: 'gentle', label: 'Dịu nhẹ', value: 0.85 },
  { id: 'normal', label: 'Vừa', value: 1.0 },
] as const;

export type NarrationProviderMode = 'auto' | 'browser_tts' | 'audio_file' | 'external_tts';

export interface NarrationSettings {
  version: 1;
  voiceURI: string | null;
  rate: number;
  muted: boolean;
  preferredProvider: NarrationProviderMode;
}

export const DEFAULT_NARRATION_SETTINGS: NarrationSettings = {
  version: 1,
  voiceURI: null,
  rate: 0.85,
  muted: false,
  preferredProvider: 'auto',
};

export interface VoiceLike {
  voiceURI: string;
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ExternalTtsSynthesizeOptions {
  rate: number;
  lang: string;
  voiceURI: string | null;
}

export interface ExternalTtsResult {
  audioUrl?: string;
  audioBlob?: Blob;
  revokeAfterPlay?: boolean;
}

/**
 * Giao diện mở rộng để cắm thêm API TTS bên ngoài (ví dụ: Gemini TTS, ElevenLabs, proxy /api/tts)
 * mà không cần sửa code giao diện.
 */
export interface ExternalTtsAdapter {
  id: string;
  label: string;
  synthesize(text: string, options: ExternalTtsSynthesizeOptions): Promise<ExternalTtsResult>;
}

export interface NarrationPlaybackOptions {
  audioClipSrc?: string;
  rate?: number;
  voiceURI?: string | null;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface SequencePlaybackOptions {
  audioClipSrcs?: Array<string | undefined>;
  rate?: number;
  voiceURI?: string | null;
  onLineChange?: (index: number) => void;
  onComplete?: () => void;
  onError?: (message: string) => void;
}

export function clampSpeechRate(rate: number): number {
  if (!Number.isFinite(rate)) return DEFAULT_NARRATION_SETTINGS.rate;
  const clamped = Math.max(SPEECH_RATE_MIN, Math.min(SPEECH_RATE_MAX, rate));
  return Math.round(clamped * 100) / 100;
}

export function describeSpeechRate(rate: number): 'Chậm' | 'Dịu nhẹ' | 'Vừa' {
  if (rate <= 0.8) return 'Chậm';
  if (rate <= 0.92) return 'Dịu nhẹ';
  return 'Vừa';
}

export function isVietnameseLang(lang: string | undefined): boolean {
  if (!lang) return false;
  const normalized = lang.trim().toLowerCase().replace('_', '-');
  return normalized === 'vi' || normalized.startsWith('vi-');
}

function getVoicePriorityScore(voice: VoiceLike): number {
  const lang = (voice.lang || '').trim().toLowerCase().replace('_', '-');
  let score = 0;
  if (lang === 'vi-vn') score += 100;
  else if (isVietnameseLang(lang)) score += 80;
  if (voice.localService) score += 10;
  if (voice.default) score += 2;
  return score;
}

export function sortVoicesVietnameseFirst<T extends VoiceLike>(voices: readonly T[]): T[] {
  return [...voices].sort((a, b) => {
    const diff = getVoicePriorityScore(b) - getVoicePriorityScore(a);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name, 'vi');
  });
}

export function hasVietnameseVoiceAvailable(voices: readonly VoiceLike[]): boolean {
  return voices.some((v) => isVietnameseLang(v.lang));
}

export function pickPreferredVoice<T extends VoiceLike>(
  voices: readonly T[],
  savedVoiceURI: string | null
): T | null {
  if (voices.length === 0) return null;
  if (savedVoiceURI) {
    const exact = voices.find((v) => v.voiceURI === savedVoiceURI);
    if (exact) return exact;
  }
  const sorted = sortVoicesVietnameseFirst(voices);
  return sorted[0] ?? null;
}

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function loadNarrationSettings(storage?: StorageLike): NarrationSettings {
  const store = getSafeStorage(storage);
  if (!store) return { ...DEFAULT_NARRATION_SETTINGS };
  try {
    const raw = store.getItem(NARRATION_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NARRATION_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<NarrationSettings>;
    return {
      version: 1,
      voiceURI: typeof parsed.voiceURI === 'string' && parsed.voiceURI.length > 0 ? parsed.voiceURI : null,
      rate: clampSpeechRate(
        typeof parsed.rate === 'number' ? parsed.rate : DEFAULT_NARRATION_SETTINGS.rate
      ),
      muted: Boolean(parsed.muted),
      preferredProvider:
        parsed.preferredProvider === 'browser_tts' ||
        parsed.preferredProvider === 'audio_file' ||
        parsed.preferredProvider === 'external_tts'
          ? parsed.preferredProvider
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_NARRATION_SETTINGS };
  }
}

export function saveNarrationSettings(
  patch: Partial<NarrationSettings>,
  storage?: StorageLike
): NarrationSettings {
  const current = loadNarrationSettings(storage);
  const next: NarrationSettings = {
    version: 1,
    voiceURI: patch.voiceURI !== undefined ? patch.voiceURI : current.voiceURI,
    rate: patch.rate !== undefined ? clampSpeechRate(patch.rate) : current.rate,
    muted: patch.muted !== undefined ? Boolean(patch.muted) : current.muted,
    preferredProvider:
      patch.preferredProvider !== undefined ? patch.preferredProvider : current.preferredProvider,
  };
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.setItem(NARRATION_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors cleanly
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NARRATION_SETTINGS_EVENT, { detail: next }));
  }
  return next;
}

export function resetNarrationSettings(storage?: StorageLike): NarrationSettings {
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.removeItem(NARRATION_SETTINGS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  const fresh = { ...DEFAULT_NARRATION_SETTINGS };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NARRATION_SETTINGS_EVENT, { detail: fresh }));
  }
  return fresh;
}

class AudioNarrationService {
  private externalAdapter: ExternalTtsAdapter | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private sequenceToken = 0;
  private speaking = false;

  public isSpeechSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if (!this.isSpeechSupported()) return [];
    try {
      return sortVoicesVietnameseFirst(window.speechSynthesis.getVoices());
    } catch {
      return [];
    }
  }

  public registerExternalAdapter(adapter: ExternalTtsAdapter): void {
    this.externalAdapter = adapter;
  }

  public clearExternalAdapter(): void {
    this.externalAdapter = null;
  }

  public getExternalAdapter(): ExternalTtsAdapter | null {
    return this.externalAdapter;
  }

  public getActiveProviderLabel(hasAudioClip = false): string {
    const settings = loadNarrationSettings();
    if (this.externalAdapter && (settings.preferredProvider === 'external_tts' || settings.preferredProvider === 'auto')) {
      return `Giọng AI (${this.externalAdapter.label})`;
    }
    if (hasAudioClip && (settings.preferredProvider === 'audio_file' || settings.preferredProvider === 'auto')) {
      return 'Tệp âm thanh (.mp3/.wav)';
    }
    if (this.isSpeechSupported()) {
      return 'Giọng đọc trình duyệt';
    }
    return 'Văn bản tĩnh';
  }

  public isSpeaking(): boolean {
    return this.speaking;
  }

  public stop(): void {
    this.sequenceToken += 1;
    this.speaking = false;

    if (this.isSpeechSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel errors
      }
    }

    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore pause errors
      }
      this.activeAudio = null;
    }

    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // Ignore
      }
      this.activeObjectUrl = null;
    }
  }

  public pauseActive(): boolean {
    if (this.activeAudio && !this.activeAudio.paused) {
      try {
        this.activeAudio.pause();
        return true;
      } catch {
        return false;
      }
    }
    if (this.isSpeechSupported()) {
      try {
        if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
          window.speechSynthesis.pause();
          return true;
        }
      } catch {
        // Ignore
      }
    }
    return false;
  }

  public async resumePaused(): Promise<boolean> {
    if (this.activeAudio && this.activeAudio.paused) {
      try {
        await this.activeAudio.play();
        return true;
      } catch {
        return false;
      }
    }
    if (this.isSpeechSupported()) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
          return true;
        }
      } catch {
        // Ignore
      }
    }
    return false;
  }

  public setActivePlaybackRate(rate: number): void {
    if (this.activeAudio) {
      this.activeAudio.playbackRate = clampSpeechRate(rate);
    }
  }

  public async playAudioClip(
    src: string,
    options: Omit<NarrationPlaybackOptions, 'audioClipSrc'> = {}
  ): Promise<boolean> {
    const settings = loadNarrationSettings();
    if (settings.muted) {
      this.stop();
      return false;
    }
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      options.onError?.('Trình duyệt không hỗ trợ phát tệp âm thanh.');
      return false;
    }

    const token = ++this.sequenceToken;
    if (this.isSpeechSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.cleanupAudioOnly();

    try {
      const audio = new Audio(resolveAssetSrc(src));
      audio.playbackRate = clampSpeechRate(options.rate ?? settings.rate);
      this.activeAudio = audio;
      this.speaking = true;

      audio.onended = () => {
        if (this.sequenceToken !== token) return;
        this.speaking = false;
        this.cleanupAudioOnly();
        options.onEnd?.();
      };
      audio.onerror = () => {
        if (this.sequenceToken !== token) return;
        this.speaking = false;
        this.cleanupAudioOnly();
        options.onError?.('Không thể phát tệp âm thanh đã chọn.');
      };

      options.onStart?.();
      await audio.play();
      return true;
    } catch {
      if (this.sequenceToken === token) {
        this.speaking = false;
        this.cleanupAudioOnly();
      }
      options.onError?.('Không thể phát tệp âm thanh từ thư mục audio.');
      return false;
    }
  }

  private cleanupAudioOnly(): void {
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
      } catch {
        // Ignore
      }
      this.activeAudio = null;
    }
    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // Ignore
      }
      this.activeObjectUrl = null;
    }
  }

  public async speak(text: string, options: NarrationPlaybackOptions = {}): Promise<boolean> {
    const settings = loadNarrationSettings();
    if (settings.muted) {
      this.stop();
      return false;
    }

    const cleanText = text.trim();
    const rate = clampSpeechRate(options.rate ?? settings.rate);
    const voiceURI = options.voiceURI !== undefined ? options.voiceURI : settings.voiceURI;

    // 1. Optional External AI TTS Adapter (if registered & allowed)
    if (
      this.externalAdapter &&
      (settings.preferredProvider === 'external_tts' || settings.preferredProvider === 'auto') &&
      cleanText.length > 0
    ) {
      const token = ++this.sequenceToken;
      this.cleanupAudioOnly();
      try {
        const res = await this.externalAdapter.synthesize(cleanText, {
          rate,
          lang: 'vi-VN',
          voiceURI,
        });
        if (this.sequenceToken !== token) return false;
        const url = res.audioBlob ? URL.createObjectURL(res.audioBlob) : res.audioUrl;
        if (url) {
          if (res.audioBlob || res.revokeAfterPlay) {
            this.activeObjectUrl = url;
          }
          return await this.playAudioClip(url, {
            rate,
            onStart: options.onStart,
            onEnd: options.onEnd,
            onError: options.onError,
          });
        }
      } catch {
        // Fall through to audio clip or browser TTS if external TTS fails
      }
    }

    // 2. Optional Pre-recorded .mp3 / .wav file in public/audio/
    if (
      options.audioClipSrc &&
      (settings.preferredProvider === 'audio_file' || settings.preferredProvider === 'auto')
    ) {
      const played = await this.playAudioClip(options.audioClipSrc, {
        rate,
        onStart: options.onStart,
        onEnd: options.onEnd,
        onError: options.onError,
      });
      if (played) return true;
    }

    // 3. Browser speechSynthesis (prioritizing vi-VN)
    if (!this.isSpeechSupported() || cleanText.length === 0) {
      options.onError?.('Trình duyệt hiện chưa hỗ trợ đọc giọng nói.');
      return false;
    }

    this.stop();
    const token = ++this.sequenceToken;
    const synth = window.speechSynthesis;
    const voices = this.getAvailableVoices();
    const chosenVoice = pickPreferredVoice(voices, voiceURI);

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = chosenVoice?.lang || 'vi-VN';
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }
    utterance.rate = rate;
    utterance.pitch = 0.96;

    utterance.onend = () => {
      if (this.sequenceToken !== token) return;
      this.speaking = false;
      options.onEnd?.();
    };
    utterance.onerror = () => {
      if (this.sequenceToken !== token) return;
      this.speaking = false;
      options.onError?.('Không thể đọc văn bản lúc này.');
    };

    this.speaking = true;
    options.onStart?.();
    synth.speak(utterance);
    return true;
  }

  public async speakSequence(
    lines: readonly string[],
    startIndex: number,
    options: SequencePlaybackOptions = {}
  ): Promise<boolean> {
    const settings = loadNarrationSettings();
    if (settings.muted) {
      this.stop();
      return false;
    }

    this.stop();
    const token = ++this.sequenceToken;

    const runIndex = async (idx: number): Promise<boolean> => {
      if (this.sequenceToken !== token) return false;
      if (idx >= lines.length) {
        this.speaking = false;
        options.onComplete?.();
        return true;
      }

      const currentSettings = loadNarrationSettings();
      if (currentSettings.muted) {
        this.stop();
        return false;
      }

      options.onLineChange?.(idx);
      const clipSrc = options.audioClipSrcs?.[idx];

      // Play audio clip or external TTS if applicable, else browser speechSynthesis
      if (clipSrc || this.externalAdapter) {
        return await this.speak(lines[idx], {
          audioClipSrc: clipSrc,
          rate: options.rate,
          voiceURI: options.voiceURI,
          onEnd: () => {
            if (this.sequenceToken === token) {
              void runIndex(idx + 1);
            }
          },
          onError: (msg) => {
            if (this.sequenceToken === token) {
              this.speaking = false;
              options.onError?.(msg);
            }
          },
        });
      }

      if (!this.isSpeechSupported()) {
        this.speaking = false;
        options.onError?.('Trình duyệt hiện chưa hỗ trợ đọc giọng nói.');
        return false;
      }

      const synth = window.speechSynthesis;
      const voices = this.getAvailableVoices();
      const chosenVoice = pickPreferredVoice(
        voices,
        options.voiceURI !== undefined ? options.voiceURI : currentSettings.voiceURI
      );
      const utterance = new SpeechSynthesisUtterance(lines[idx]);
      utterance.lang = chosenVoice?.lang || 'vi-VN';
      if (chosenVoice) utterance.voice = chosenVoice;
      utterance.rate = clampSpeechRate(options.rate ?? currentSettings.rate);
      utterance.pitch = 0.96;

      utterance.onend = () => {
        if (this.sequenceToken === token) {
          void runIndex(idx + 1);
        }
      };
      utterance.onerror = () => {
        if (this.sequenceToken === token) {
          this.speaking = false;
          options.onError?.('Không thể đọc văn bản lúc này.');
        }
      };

      this.speaking = true;
      synth.speak(utterance);
      return true;
    };

    return runIndex(Math.max(0, startIndex));
  }
}

export const narrationService = new AudioNarrationService();
