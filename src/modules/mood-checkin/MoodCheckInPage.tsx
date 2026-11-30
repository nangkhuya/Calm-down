import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Edit3, Layers, Moon, Sun, Trash2, Wind } from 'lucide-react';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import {
  deleteMoodEntry,
  listMoodEntries,
  saveMoodEntry,
  updateMoodEntry,
} from '../../services/storage/db.ts';
import type { MoodEntry, MoodShade, MoodState } from '../../types/index.ts';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useWelcome } from '../../hooks/useWelcome.tsx';
import { IntensityGauge } from './IntensityGauge.tsx';
import {
  clampIntensity,
  getDefaultIntensityForMood,
  getIntensityMeta,
} from './moodGauge.ts';

export const MoodCheckInPage: React.FC = () => {
  const { preferences, updatePreferences } = usePreferences();
  const { openWelcome } = useWelcome();
  const isDarkTheme = preferences.theme === 'dark';

  const [multiShadeMode, setMultiShadeMode] = useState(false);
  const [selectedShades, setSelectedShades] = useState<MoodShade[]>([]);
  const [activeShadeMood, setActiveShadeMood] = useState<MoodState | null>(null);
  const [note, setNote] = useState('');

  const [entries, setEntries] = useState<MoodEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editingEntry, setEditingEntry] = useState<MoodEntry | null>(null);
  const [editMood, setEditMood] = useState<MoodState>('binh_an');
  const [editIntensity, setEditIntensity] = useState<number>(3);
  const [editNote, setEditNote] = useState('');
  const [entryToDelete, setEntryToDelete] = useState<MoodEntry | null>(null);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listMoodEntries();
      setEntries(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const activeShade = useMemo(() => {
    if (selectedShades.length === 0) return null;
    if (activeShadeMood) {
      const found = selectedShades.find((s) => s.mood === activeShadeMood);
      if (found) return found;
    }
    return selectedShades[0];
  }, [activeShadeMood, selectedShades]);

  const getMoodMeta = (id: MoodState) =>
    VI_COPY.moods.find((m) => m.id === id) || { id, label: id, description: '' };

  const handleToggleMood = (moodId: MoodState) => {
    setFeedback(null);
    if (!multiShadeMode) {
      const already = selectedShades.length === 1 && selectedShades[0].mood === moodId;
      if (already) {
        setSelectedShades([]);
        setActiveShadeMood(null);
      } else {
        setSelectedShades([{ mood: moodId, intensity: getDefaultIntensityForMood(moodId) }]);
        setActiveShadeMood(moodId);
      }
      return;
    }

    const exists = selectedShades.some((s) => s.mood === moodId);
    if (exists) {
      const next = selectedShades.filter((s) => s.mood !== moodId);
      setSelectedShades(next);
      if (activeShadeMood === moodId) {
        setActiveShadeMood(next[0]?.mood ?? null);
      }
    } else {
      const added: MoodShade = {
        mood: moodId,
        intensity: getDefaultIntensityForMood(moodId),
      };
      setSelectedShades((prev) => [...prev, added]);
      setActiveShadeMood(moodId);
    }
  };

  const handleToggleMultiMode = () => {
    setMultiShadeMode((prev) => {
      const next = !prev;
      if (!next && selectedShades.length > 1) {
        const keep = activeShade ?? selectedShades[0];
        setSelectedShades(keep ? [keep] : []);
        setActiveShadeMood(keep ? keep.mood : null);
      }
      return next;
    });
  };

  const handleIntensityChange = (nextVal: number) => {
    if (!activeShade) return;
    const clamped = clampIntensity(nextVal);
    setSelectedShades((prev) =>
      prev.map((item) =>
        item.mood === activeShade.mood ? { ...item, intensity: clamped } : item
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedShades.length === 0) return;

    const primary = selectedShades[0];
    setSaving(true);
    setFeedback(null);
    try {
      const created = await saveMoodEntry(
        primary.mood,
        note,
        primary.intensity,
        selectedShades.length > 1 ? selectedShades : undefined
      );
      setEntries((prev) => [created, ...prev]);
      setSelectedShades([]);
      setActiveShadeMood(null);
      setNote('');
      const meta = getMoodMeta(primary.mood);
      setFeedback(
        `Đã lưu "${meta.label}" (${primary.intensity}/5) vào bộ nhớ cục bộ trên thiết bị.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const updated = await updateMoodEntry(
      editingEntry.id,
      editMood,
      editNote,
      editIntensity
    );
    if (updated) {
      setEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    }
    setEditingEntry(null);
  };

  const handleConfirmDelete = async () => {
    if (!entryToDelete) return;
    await deleteMoodEntry(entryToDelete.id);
    setEntries((prev) => prev.filter((item) => item.id !== entryToDelete.id));
    setEntryToDelete(null);
  };

  const formatDate = (ts: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));

  return (
    <div className="animate-view-enter space-y-10">
      {/* Header + Subtle Return to Welcome + Theme Switcher (Nền trầm ấm vs Nền giấy ấm #FDFBF7) */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <div className="mb-2">
            <button
              type="button"
              onClick={openWelcome}
              aria-label="Quay lại màn hình chào mở đầu"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/45 hover:text-[var(--text-primary)]"
            >
              <Wind className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Màn hình chào</span>
            </button>
          </div>
          <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
            Nhịp cảm xúc
          </h1>
          <p className="mt-2 text-base text-[var(--text-secondary)]">
            Lắng lại một nhịp để gọi tên cảm xúc và mức độ hiện diện bên trong bạn lúc này.
          </p>
        </div>

        <div
          role="group"
          aria-label="Chọn nền giao diện"
          className="inline-flex w-fit shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            onClick={() => void updatePreferences({ theme: 'light' })}
            aria-pressed={!isDarkTheme}
            className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              !isDarkTheme
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Giấy gió sáng</span>
          </button>
          <button
            type="button"
            onClick={() => void updatePreferences({ theme: 'dark' })}
            aria-pressed={isDarkTheme}
            className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              isDarkTheme
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nền trầm ấm</span>
          </button>
        </div>
      </header>

      {/* Check-in Card */}
      <section
        style={!isDarkTheme ? { boxShadow: '0 8px 24px rgba(34, 29, 24, 0.05)' } : undefined}
        className="rounded-3xl border border-[#DED6C6] bg-[#FBF9F4] p-6 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)] sm:p-8"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
              Hôm nay bên trong bạn đang thế nào?
            </h2>

            <button
              type="button"
              onClick={handleToggleMultiMode}
              aria-pressed={multiShadeMode}
              className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                multiShadeMode
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{multiShadeMode ? 'Đang bật đa sắc thái' : 'Ghi nhận đa sắc thái'}</span>
            </button>
          </div>

          {/* 2-Column Emotion Grid (responsive 1 column on narrow mobile) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {VI_COPY.moods.map((mood) => {
              const selectedItem = selectedShades.find((s) => s.mood === mood.id);
              const isSelected = Boolean(selectedItem);
              const isFocusedGauge = activeShade?.mood === mood.id;

              return (
                <button
                  key={mood.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleToggleMood(mood.id)}
                  style={{
                    transition:
                      'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), background-color 200ms ease, border-color 200ms ease, box-shadow 220ms ease',
                    backgroundColor:
                      !isDarkTheme && isSelected ? '#FDFBF7' : undefined,
                    backgroundImage:
                      !isDarkTheme && isSelected
                        ? 'linear-gradient(135deg, rgba(220, 231, 239, 0.42) 0%, rgba(253, 251, 247, 0.92) 70%)'
                        : undefined,
                  }}
                  className={`group relative flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border p-4 text-left active:scale-[0.99] ${
                    isSelected
                      ? isDarkTheme
                        ? 'border-[var(--accent-primary)] bg-[var(--bg-surface-elevated)] shadow-[0_0_0_1px_rgba(156,128,96,0.35),0_10px_24px_-12px_rgba(156,128,96,0.45)]'
                        : 'border-[#4E6352] shadow-[0_0_0_1px_rgba(78,99,82,0.22),0_8px_24px_rgba(34,29,24,0.06)]'
                      : isDarkTheme
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 text-[var(--text-primary)] hover:border-[var(--accent-primary)]/45 hover:bg-[var(--bg-surface-elevated)]'
                        : 'border-[#E2DACB] bg-[#F7F3EA] text-[#1F1D1A] hover:border-[#4E6352]/45 hover:bg-[#FBF9F4]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {mood.label}
                      </span>
                      {isFocusedGauge && multiShadeMode && selectedShades.length > 1 && (
                        <span className="text-[11px] text-[var(--accent-primary)]">
                          · đang chỉnh kim đo
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {mood.description}
                    </div>
                  </div>

                  {isSelected && selectedItem && (
                    <div className="flex shrink-0 items-center gap-2 text-[var(--accent-primary)]">
                      <span className="font-mono-tabular text-sm font-semibold">
                        {selectedItem.intensity}/5
                      </span>
                      <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Semicircular Intensity Gauge Section */}
          {activeShade ? (
            <div className="space-y-3 transition-opacity duration-200">
              {multiShadeMode && selectedShades.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[var(--text-muted)]">
                    Chọn sắc thái để điều chỉnh kim đo:
                  </span>
                  {selectedShades.map((shade) => {
                    const meta = getMoodMeta(shade.mood);
                    const isFocused = activeShade.mood === shade.mood;
                    return (
                      <button
                        key={shade.mood}
                        type="button"
                        onClick={() => setActiveShadeMood(shade.mood)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-medium transition-colors ${
                          isFocused
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span>{meta.label}</span>
                        <span className="font-mono-tabular opacity-85">{shade.intensity}/5</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <IntensityGauge
                value={activeShade.intensity}
                onChange={handleIntensityChange}
                moodLabel={getMoodMeta(activeShade.mood).label}
                isDarkTheme={isDarkTheme}
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)]/45 px-5 py-4 text-center text-xs text-[var(--text-muted)]">
              Chọn một trạng thái phía trên để mở kim đo cường độ từ 0 (Min) đến 5 (Max).
            </div>
          )}

          {/* Optional Note */}
          <div>
            <label htmlFor="mood-note-input" className="block text-sm text-[var(--text-secondary)]">
              Ghi chú ngắn (tùy chọn)
            </label>
            <textarea
              id="mood-note-input"
              rows={2}
              maxLength={400}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Điều gì đang diễn ra xung quanh bạn lúc này..."
              className="mt-2 w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--text-muted)]">
              Chỉ lưu cục bộ trên thiết bị · Không gửi tới AI
            </span>
            <button
              type="submit"
              disabled={selectedShades.length === 0 || saving}
              className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-all duration-150 hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-45"
            >
              {saving ? 'Đang ghi nhận...' : 'Lưu ghi nhận'}
            </button>
          </div>

          {feedback && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/10 px-4 py-2.5 text-sm text-[var(--text-primary)]"
            >
              <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}
        </form>
      </section>

      {/* Local Recent Check-ins */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
            Ghi nhận gần đây (chỉ trên máy này)
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {entries.length} ghi nhận
          </span>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
            Đang đọc ghi nhận từ thiết bị...
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
            Chưa có ghi nhận nào. Bạn có thể ghi lại bất cứ khi nào muốn, không cần theo lịch mỗi ngày.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] rounded-2xl border border-[#DED6C6] bg-[#FBF9F4] shadow-[0_8px_24px_rgba(34,29,24,0.05)] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)] dark:shadow-none">
            {entries.map((entry) => {
              const meta = getMoodMeta(entry.mood);
              const isEditing = editingEntry?.id === entry.id;
              const entryIntensity =
                typeof entry.intensity === 'number' ? clampIntensity(entry.intensity) : undefined;
              const intensityInfo =
                entryIntensity !== undefined ? getIntensityMeta(entryIntensity) : undefined;

              return (
                <article key={entry.id} className="p-5 sm:p-6">
                  {isEditing ? (
                    <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
                      <div className="flex flex-wrap gap-2">
                        {VI_COPY.moods.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setEditMood(m.id)}
                            className={`min-h-[38px] rounded-xl border px-3 py-1 text-xs transition-colors ${
                              editMood === m.id
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <IntensityGauge
                        value={editIntensity}
                        onChange={setEditIntensity}
                        moodLabel={getMoodMeta(editMood).label}
                        isDarkTheme={isDarkTheme}
                        compact
                      />

                      <label htmlFor={`edit-mood-${entry.id}`} className="sr-only">
                        Sửa ghi chú cảm xúc
                      </label>
                      <input
                        id={`edit-mood-${entry.id}`}
                        type="text"
                        maxLength={400}
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Ghi chú ngắn..."
                        className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingEntry(null)}
                          className="min-h-[40px] rounded-xl px-4 py-1.5 text-xs text-[var(--text-secondary)]"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          className="min-h-[40px] rounded-xl bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-medium text-[var(--accent-text)]"
                        >
                          Lưu
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium text-[var(--text-primary)]">
                            {meta.label}
                          </span>
                          {entryIntensity !== undefined && intensityInfo && (
                            <>
                              <span className="text-[var(--text-muted)]" aria-hidden="true">
                                ·
                              </span>
                              <span
                                className="font-mono-tabular text-xs font-semibold"
                                style={{
                                  color: isDarkTheme
                                    ? intensityInfo.darkAccent
                                    : intensityInfo.lightAccent,
                                }}
                              >
                                {entryIntensity}/5
                              </span>
                              <span className="text-xs text-[var(--text-secondary)]">
                                {intensityInfo.shortLabel}
                              </span>
                            </>
                          )}
                          <span className="text-[var(--text-muted)]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                            {formatDate(entry.createdAt)}
                          </span>
                        </div>

                        {entry.shades && entry.shades.length > 1 && (
                          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                            Sắc thái đi kèm:{' '}
                            {entry.shades
                              .slice(1)
                              .map((s) => `${getMoodMeta(s.mood).label} (${s.intensity}/5)`)
                              .join(' · ')}
                          </p>
                        )}

                        {entry.note && (
                          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                            {entry.note}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEntry(entry);
                            setEditMood(entry.mood);
                            setEditIntensity(
                              typeof entry.intensity === 'number'
                                ? entry.intensity
                                : getDefaultIntensityForMood(entry.mood)
                            );
                            setEditNote(entry.note || '');
                          }}
                          aria-label={`Sửa ghi nhận ${meta.label} lúc ${formatDate(entry.createdAt)}`}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEntryToDelete(entry)}
                          aria-label={`Xóa ghi nhận ${meta.label} lúc ${formatDate(entry.createdAt)}`}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-[#B85454] hover:bg-[#B85454]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        title="Xóa ghi nhận cảm xúc này?"
        description="Ghi nhận sẽ được xóa khỏi lịch sử trên thiết bị của bạn."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setEntryToDelete(null)}
      />
    </div>
  );
};
