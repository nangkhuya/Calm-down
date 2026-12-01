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
  compact?: boolean;
  prefixControls?: React.ReactNode;
}

export const NarrationControls: React.FC<NarrationControlsProps> = ({
  hasAudioClip = false,
  onMuteActivated,
  className = '',
  compact = false,
  prefixControls,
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
  const btnSizeClass = compact
    ? 'min-h-[38px] px-3 py-1.5 text-xs font-medium'
    : 'min-h-[44px] px-4 py-2 text-xs font-medium';

  return (
    <div className={`${compact ? 'space-y-2.5' : 'space-y-3'} ${className}`}>
      <div className={`flex flex-wrap items-center ${compact ? 'gap-1.5 sm:gap-2' : 'gap-2'}`}>
        {prefixControls}
        <button
          type="button"
          onClick={handleToggleMute}
          aria-pressed={settings.muted}
          aria-label={
            settings.muted
              ? 'Đang tắt tiếng — bấm để bật tiếng'
              : 'Đang bật tiếng — bấm để tắt tiếng'
          }
          className={`${btnSizeClass} ${
            settings.muted
              ? 'zen-btn-glass text-ink-soft hover:text-ink'
              : 'zen-btn-glass-active'
          }`}
        >
          {settings.muted ? (
            <VolumeX className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>{settings.muted ? 'Đã tắt tiếng' : 'Bật tiếng'}</span>
        </button>

        {isSpeechSupported && (
          <button
            type="button"
            onClick={() => setPanelOpen((prev) => !prev)}
            aria-expanded={panelOpen}
            className={`${btnSizeClass} ${
              panelOpen ? 'zen-btn-glass-active' : 'zen-btn-glass'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>
              Giọng & Tốc độ ({rateDescriptor} · {settings.rate.toFixed(2)}x)
            </span>
          </button>
        )}
      </div>

      {panelOpen && isSpeechSupported && (
        <div className={`zen-card-sm bg-paper text-ink ${compact ? 'space-y-3 p-3.5' : 'space-y-4 p-4'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-soft">
            <span>Nguồn âm thanh: {activeProvider}</span>
            <span>Tùy chọn lưu tự động trên thiết bị</span>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="narration-voice-select" className="block text-xs font-medium text-ink">
              Chọn giọng đọc (ưu tiên tiếng Việt vi-VN)
            </label>
            <select
              id="narration-voice-select"
              value={settings.voiceURI ?? ''}
              onChange={(e) =>
                updateSettings({ voiceURI: e.target.value ? e.target.value : null })
              }
              className="zen-input w-full text-xs"
            >
              <option value="">Tự động (ưu tiên tiếng Việt vi-VN nếu có)</option>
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
              <p className="text-[11px] leading-relaxed text-ink-faint">
                {voices.length === 0
                  ? 'Trình duyệt hiện chưa cung cấp danh sách giọng đọc hệ thống.'
                  : 'Thiết bị chưa cài giọng vi-VN — bạn vẫn có thể chọn một giọng có sẵn ở trên hoặc tắt đọc giọng.'}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="narration-rate-range" className="font-medium text-ink">
                Tốc độ đọc chậm / vừa
              </label>
              <span className="font-mono-tabular text-xs font-medium text-sage-deep">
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
              className="zen-slider h-9 w-full cursor-pointer"
            />

            <div className="flex flex-wrap gap-2">
              {SPEECH_RATE_PRESETS.map((preset) => {
                const active = Math.abs(settings.rate - preset.value) < 0.03;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateSettings({ rate: preset.value })}
                    className={`min-h-[40px] flex-1 px-3 text-xs font-medium ${
                      active ? 'zen-btn-glass-active' : 'zen-btn-glass text-ink-soft hover:text-ink'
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
