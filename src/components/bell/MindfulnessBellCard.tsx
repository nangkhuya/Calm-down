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
      className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8"
    >
      {/* Header + Master On/Off Switch */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--accent-primary)]">
            <Bell className="h-5 w-5" aria-hidden="true" />
            <h2
              id="mindfulness-bell-heading"
              className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]"
            >
              Chuông chánh niệm
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Thỉnh thoảng vang lên một tiếng chuông nhẹ cùng lời nhắc thở vào, thở ra.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-label="Bật hoặc tắt Chuông chánh niệm"
          onClick={() => setEnabled(!settings.enabled)}
          className={`inline-flex min-h-[44px] items-center gap-2.5 rounded-xl border px-4 py-2 text-xs font-medium transition-colors ${
            settings.enabled
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              settings.enabled ? 'bg-[var(--accent-text)]' : 'bg-[var(--text-muted)]'
            }`}
            aria-hidden="true"
          />
          <span>{settings.enabled ? 'Đang bật' : 'Đang tắt'}</span>
        </button>
      </div>

      {/* Interval Selection: 10, 15, 30, 60 minutes */}
      <div className="space-y-2.5 border-b border-[var(--border-hairline)] pb-5">
        <div className="text-sm font-medium text-[var(--text-primary)]">Chu kỳ nhắc</div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {BELL_INTERVAL_OPTIONS.map((minutes) => {
            const active = settings.intervalMinutes === minutes;
            return (
              <button
                key={minutes}
                type="button"
                aria-pressed={active}
                onClick={() => setIntervalMinutes(minutes)}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                }`}
              >
                {minutes} phút
              </button>
            );
          })}
        </div>
      </div>

      {/* Sound Switch + Volume Slider */}
      <div className="space-y-4 border-b border-[var(--border-hairline)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[var(--text-primary)]">
              Phát tiếng chuông
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Âm lượng và công tắc riêng cho chuông chánh niệm, không ảnh hưởng âm thanh khác.
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            aria-label="Phát tiếng chuông"
            onClick={() => setSoundEnabled(!settings.soundEnabled)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition-colors ${
              settings.soundEnabled
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{settings.soundEnabled ? 'Bật tiếng' : 'Im lặng'}</span>
          </button>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="mindfulness-bell-volume" className="text-[var(--text-secondary)]">
              Âm lượng chuông
            </label>
            <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
              {volumePercent}%
            </span>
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
            className="mt-2 h-9 w-full cursor-pointer accent-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-45"
          />
        </div>
      </div>

      {/* Test Button + Next Bell Timestamp + Gentle Note */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          {settings.enabled && nextBellAt !== null && (
            <p className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
              Lần kế tiếp: {formatBellTimeHHMM(nextBellAt)}
            </p>
          )}
          <p className="text-xs text-[var(--text-muted)]">
            Chuông chỉ vang khi ứng dụng đang mở.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void triggerTestBell()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
        >
          <Bell className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>Thử chuông</span>
        </button>
      </div>
    </section>
  );
};
