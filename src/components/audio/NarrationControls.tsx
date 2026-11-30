import React, { useState } from 'react';
import { SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import {
  describeSpeechRate,
  isVietnameseLang,
  narrationService,
  SPEECH_RATE_MAX,
  SPEECH_RATE_MIN,
  SPEECH_RATE_PRESETS,
} from '../../services/audio/narrationService.ts';
import { useNarrationSettings } from '../../hooks/useNarrationSettings.ts';

interface NarrationControlsProps {
  hasAudioClip?: boolean;
  onMuteActivated?: () => void;
  className?: string;
}

/**
 * Bộ điều khiển bật/tắt tiếng, chọn giọng đọc (ưu tiên vi-VN) và tốc độ đọc chậm/vừa,
 * thiết kế theo bảng màu giấy gió mực tàu (#FDFBF7, #1F1D1A, #4E6352) và hỗ trợ Dark Mode.
 */
export const NarrationControls: React.FC<NarrationControlsProps> = ({
  hasAudioClip = false,
  onMuteActivated,
  className = '',
}) => {
  const {
    settings,
    updateSettings,
    toggleMute,
    voices,
    hasVietnameseVoice,
    isSpeechSupported,
  } = useNarrationSettings();

  const [panelOpen, setPanelOpen] = useState(false);

  const handleToggleMute = () => {
    const next = toggleMute();
    if (next.muted) {
      onMuteActivated?.();
    }
  };

  const activeProvider = narrationService.getActiveProviderLabel(hasAudioClip);
  const rateDescriptor = describeSpeechRate(settings.rate);

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        {/* Compact Mute / Unmute button in giấy gió mực tàu style */}
        <button
          type="button"
          onClick={handleToggleMute}
          aria-pressed={settings.muted}
          aria-label={settings.muted ? 'Đang tắt tiếng — bấm để bật tiếng' : 'Đang bật tiếng — bấm để tắt tiếng'}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
            settings.muted
              ? 'border-[#DED6C6] bg-[#FDFBF7] text-[#5E584F] hover:text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-secondary)]'
              : 'border-[#4E6352]/40 bg-[#FDFBF7] text-[#1F1D1A] hover:border-[#4E6352] dark:border-[var(--accent-primary)]/40 dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]'
          }`}
        >
          {settings.muted ? (
            <VolumeX className="h-3.5 w-3.5 text-[#6C655B] dark:text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-[#4E6352] dark:text-[var(--accent-primary)]" aria-hidden="true" />
          )}
          <span>{settings.muted ? 'Đã tắt tiếng' : 'Bật tiếng'}</span>
        </button>

        {isSpeechSupported && (
          <button
            type="button"
            onClick={() => setPanelOpen((prev) => !prev)}
            aria-expanded={panelOpen}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              panelOpen
                ? 'border-[#4E6352] bg-[#4E6352] text-[#FDFBF7] dark:border-[var(--accent-primary)] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)]'
                : 'border-[#DED6C6] bg-[#FDFBF7] text-[#1F1D1A] hover:border-[#4E6352]/50 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Giọng & Tốc độ ({rateDescriptor} · {settings.rate.toFixed(2)}x)
            </span>
          </button>
        )}
      </div>

      {panelOpen && isSpeechSupported && (
        <div className="space-y-4 rounded-2xl border border-[#DED6C6] bg-[#FDFBF7] p-4 text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5E584F] dark:text-[var(--text-secondary)]">
            <span>Nguồn âm thanh: {activeProvider}</span>
            <span>Tùy chọn lưu tự động trên thiết bị</span>
          </div>

          {/* Voice Selector (vi-VN prioritized) */}
          <div className="space-y-1.5">
            <label
              htmlFor="narration-voice-select"
              className="block text-xs font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]"
            >
              Chọn giọng đọc (ưu tiên tiếng Việt vi-VN)
            </label>
            <select
              id="narration-voice-select"
              value={settings.voiceURI ?? ''}
              onChange={(e) =>
                updateSettings({ voiceURI: e.target.value ? e.target.value : null })
              }
              className="min-h-[44px] w-full rounded-xl border border-[#DED6C6] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[#1F1D1A] focus:border-[#4E6352] focus:outline-none dark:border-[var(--border-hairline)] dark:text-[var(--text-primary)]"
            >
              <option value="">
                Tự động (ưu tiên tiếng Việt vi-VN nếu có)
              </option>
              {voices.map((voice) => {
                const isVi = isVietnameseLang(voice.lang);
                return (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {isVi ? `[Tiếng Việt · ${voice.lang}] ` : `[${voice.lang}] `}
                    {voice.name}
                  </option>
                );
              })}
            </select>
            {!hasVietnameseVoice && (
              <p className="text-[11px] leading-relaxed text-[#6C655B] dark:text-[var(--text-muted)]">
                {voices.length === 0
                  ? 'Trình duyệt hiện chưa cung cấp danh sách giọng đọc hệ thống.'
                  : 'Thiết bị chưa cài giọng vi-VN — bạn vẫn có thể chọn một giọng có sẵn ở trên hoặc tắt đọc giọng.'}
              </p>
            )}
          </div>

          {/* Speech Rate Slider + Slow/Moderate Presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="narration-rate-range"
                className="font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]"
              >
                Tốc độ đọc chậm / vừa
              </label>
              <span className="font-mono-tabular text-xs font-medium text-[#4E6352] dark:text-[var(--accent-primary)]">
                {rateDescriptor} · {settings.rate.toFixed(2)}x
              </span>
            </div>

            <input
              id="narration-rate-range"
              type="range"
              min={SPEECH_RATE_MIN}
              max={SPEECH_RATE_MAX}
              step={0.05}
              value={settings.rate}
              onChange={(e) => updateSettings({ rate: Number(e.target.value) })}
              className="h-9 w-full cursor-pointer accent-[#4E6352] dark:accent-[var(--accent-primary)]"
            />

            <div className="flex flex-wrap gap-2">
              {SPEECH_RATE_PRESETS.map((preset) => {
                const active = Math.abs(settings.rate - preset.value) < 0.03;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updateSettings({ rate: preset.value })}
                    className={`min-h-[38px] flex-1 rounded-xl border px-3 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#4E6352] bg-[#4E6352] text-[#FDFBF7] dark:border-[var(--accent-primary)] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)]'
                        : 'border-[#DED6C6] bg-[var(--bg-surface)] text-[#1F1D1A] hover:border-[#4E6352]/50 dark:border-[var(--border-hairline)] dark:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label} ({preset.value}x)
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
