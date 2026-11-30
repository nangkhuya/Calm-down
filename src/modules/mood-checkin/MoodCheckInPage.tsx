import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import {
  deleteMoodEntry,
  listMoodEntries,
  saveMoodEntry,
  updateMoodEntry,
} from '../../services/storage/db.ts';
import type { MoodEntry, MoodState } from '../../types/index.ts';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';

export const MoodCheckInPage: React.FC = () => {
  const [selectedMood, setSelectedMood] = useState<MoodState | null>(null);
  const [note, setNote] = useState('');
  const [entries, setEntries] = useState<MoodEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editingEntry, setEditingEntry] = useState<MoodEntry | null>(null);
  const [editMood, setEditMood] = useState<MoodState>('binh_an');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMood) return;
    setSaving(true);
    setFeedback(null);
    try {
      const created = await saveMoodEntry(selectedMood, note);
      setEntries((prev) => [created, ...prev]);
      setSelectedMood(null);
      setNote('');
      setFeedback('Đã lưu ghi nhận cảm xúc trên thiết bị.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const updated = await updateMoodEntry(editingEntry.id, editMood, editNote);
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

  const getMoodMeta = (id: MoodState) =>
    VI_COPY.moods.find((m) => m.id === id) || { id, label: id, description: '' };

  const formatDate = (ts: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));

  return (
    <div className="space-y-10">
      <header className="max-w-2xl">
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          Nhịp cảm xúc
        </h1>
        <p className="mt-2 text-base text-[var(--text-secondary)]">
          Ghi nhận nhẹ nhàng trạng thái hiện tại mà không chấm điểm, không phân tích hay so sánh.
        </p>
      </header>

      {/* Check-in Form */}
      <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
            Hôm nay bên trong bạn đang thế nào?
          </h2>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {VI_COPY.moods.map((mood) => {
              const active = selectedMood === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedMood(active ? null : mood.id);
                    setFeedback(null);
                  }}
                  className={`min-h-[56px] rounded-2xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  <div className="text-sm font-medium">{mood.label}</div>
                  <div
                    className={`mt-0.5 text-xs ${
                      active ? 'opacity-85' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {mood.description}
                  </div>
                </button>
              );
            })}
          </div>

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
              disabled={!selectedMood || saving}
              className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
            >
              {saving ? 'Đang ghi nhận...' : 'Lưu ghi nhận'}
            </button>
          </div>

          {feedback && (
            <p role="status" className="text-sm text-[var(--accent-primary)]">
              {feedback}
            </p>
          )}
        </form>
      </section>

      {/* Chronological History */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
            Dòng thời gian cảm xúc
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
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
          <div className="divide-y divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {entries.map((entry) => {
              const meta = getMoodMeta(entry.mood);
              const isEditing = editingEntry?.id === entry.id;

              return (
                <article key={entry.id} className="p-5 sm:p-6">
                  {isEditing ? (
                    <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {VI_COPY.moods.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setEditMood(m.id)}
                            className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs transition-colors ${
                              editMood === m.id
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)] font-medium'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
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
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium text-[var(--text-primary)]">
                            {meta.label}
                          </span>
                          <span className="text-[var(--text-muted)]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                            {formatDate(entry.createdAt)}
                          </span>
                        </div>
                        {entry.note && (
                          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                            {entry.note}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEntry(entry);
                            setEditMood(entry.mood);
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
