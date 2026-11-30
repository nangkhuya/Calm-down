import React from 'react';
import { Bell, Volume2 } from 'lucide-react';
import { BELL_INTERVAL_OPTIONS } from '../../config/mindfulnessBellConfig.ts';
import { useMindfulnessBell } from '../../hooks/useMindfulnessBell.tsx';
import { formatBellTimeHHMM } from '../../services/bell/mindfulnessBellScheduler.ts';

export const MindfulnessBellCard: React.FC = () => {
  const {
    settings,
    nextBellAt,
    setEnabled,
    setIntervalMinutes,
    setSoundEnabled,
    setVolume,
    triggerTestBell,
  } = useMindfulnessBell();

  const volumePercent = Math.round(settings.volume * 100);

  return (
    <section
      aria-labelledby="mindfulness-bell-heading"
      className="zen-card space-y-6 p-6 sm:p-8"
    >
      {/* Header + Master On/Off Switch */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sage-deep">
            <Bell className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            <h2
              id="mindfulness-bell-heading"
              className="font-serif-zen text-2xl font-medium text-ink"
            >
              Chuông chánh niệm
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-soft">
            Thỉnh thoảng vang lên một tiếng chuông nhẹ cùng lời nhắc thở vào, thở ra.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-ink-soft">
            {settings.enabled ? 'Đang bật' : 'Đang tắt'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            aria-label="Bật hoặc tắt Chuông chánh niệm"
            onClick={() => setEnabled(!settings.enabled)}
            className="zen-switch"
          >
            <span className="zen-switch-thumb" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interval Selection: 10, 15, 30, 60 minutes */}
      <div className="space-y-2.5 border-b border-hairline pb-5">
        <div className="text-sm font-medium text-ink">Chu kỳ nhắc</div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {BELL_INTERVAL_OPTIONS.map((minutes) => {
            const active = settings.intervalMinutes === minutes;
            return (
              <button
                key={minutes}
                type="button"
                aria-pressed={active}
                onClick={() => setIntervalMinutes(minutes)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-sage/50 bg-mist text-ink'
                    : 'border-hairline bg-paper text-ink-soft hover:border-sage/35 hover:text-ink'
                }`}
              >
                {active && <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />}
                <span>{minutes} phút</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sound Switch + Volume Slider */}
      <div className="space-y-4 border-b border-hairline pb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-ink">Phát tiếng chuông</div>
            <div className="text-xs text-ink-soft">
              Âm lượng và công tắc riêng cho chuông chánh niệm, không ảnh hưởng âm thanh khác.
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            aria-label="Phát tiếng chuông"
            onClick={() => setSoundEnabled(!settings.soundEnabled)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
              settings.soundEnabled
                ? 'border-sage/50 bg-mist text-ink'
                : 'border-hairline bg-paper text-ink-soft hover:text-ink'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
            <span>{settings.soundEnabled ? 'Bật tiếng' : 'Im lặng'}</span>
          </button>
        </div>

        <div className="rounded-2xl border border-hairline bg-paper p-3.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="mindfulness-bell-volume" className="text-ink-soft">
              Âm lượng chuông
            </label>
            <span className="font-mono-tabular font-medium text-ink">{volumePercent}%</span>
          </div>
          <input
            id="mindfulness-bell-volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            disabled={!settings.soundEnabled}
            value={settings.volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="zen-slider mt-2 h-9 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          />
        </div>
      </div>

      {/* Test Button + Next Bell Timestamp + Gentle Note */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          {settings.enabled && nextBellAt !== null && (
            <p className="font-mono-tabular text-xs font-medium text-sage-deep">
              Lần kế tiếp: {formatBellTimeHHMM(nextBellAt)}
            </p>
          )}
          <p className="text-xs text-ink-faint">Chuông chỉ vang khi ứng dụng đang mở.</p>
        </div>

        <button
          type="button"
          onClick={() => void triggerTestBell()}
          className="zen-btn-secondary px-4 py-2 text-xs"
        >
          <Bell className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
          <span>Thử chuông</span>
        </button>
      </div>
    </section>
  );
};
