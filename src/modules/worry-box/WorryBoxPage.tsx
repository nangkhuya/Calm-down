import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Download, Edit3, Search, Trash2 } from 'lucide-react';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import {
  deleteWorryNote,
  listWorryNotes,
  saveWorryNote,
  updateWorryNote,
} from '../../services/storage/db.ts';
import {
  filterWorryNotes,
  shouldPersistWorryMode,
  validateWorryInput,
} from '../../services/storage/worryLogic.ts';
import { triggerJsonDownload } from '../../services/privacy/exportService.ts';
import type { WorryNote, WorryStorageMode } from '../../types/index.ts';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { SafetyNotice } from '../../components/safety/SafetyNotice.tsx';
import { PaperFoldAnimation } from './PaperFoldAnimation.tsx';

type ViewPhase = 'writing' | 'folding' | 'completed';

interface WorryBoxWorkspaceProps {
  embedded?: boolean;
  onSavedToWorryTime?: (trimmedContent: string) => Promise<void> | void;
}

export const WorryBoxWorkspace: React.FC<WorryBoxWorkspaceProps> = ({
  embedded = false,
  onSavedToWorryTime,
}) => {
  const [phase, setPhase] = useState<ViewPhase>('writing');
  const [content, setContent] = useState('');
  const [storageMode, setStorageMode] = useState<WorryStorageMode>('saved');
  const [queueForWorryTime, setQueueForWorryTime] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [foldingSnippet, setFoldingSnippet] = useState('');
  const [pendingMode, setPendingMode] = useState<WorryStorageMode>('saved');
  const [queuedNotice, setQueuedNotice] = useState(false);

  // Archived saved notes from IndexedDB
  const [notes, setNotes] = useState<WorryNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Reopen / edit state
  const [editingNote, setEditingNote] = useState<WorryNote | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Delete confirmation
  const [noteToDelete, setNoteToDelete] = useState<WorryNote | null>(null);

  const loadNotes = useCallback(async () => {
    setLoadingNotes(true);
    try {
      const items = await listWorryNotes();
      setNotes(items);
    } finally {
      setLoadingNotes(false);
    }
  }, []);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const filteredNotes = useMemo(
    () => filterWorryNotes(notes, searchQuery),
    [notes, searchQuery]
  );

  const handleSubmitWorry = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateWorryInput(content);
    if (!check.valid) {
      setFormError(check.error || 'Vui lòng nhập nội dung.');
      return;
    }

    setFormError(null);
    setPendingMode(storageMode);
    setFoldingSnippet(check.trimmedContent);

    let didQueue = false;
    if (shouldPersistWorryMode(storageMode)) {
      const saved = await saveWorryNote(check.trimmedContent);
      setNotes((prev) => [saved, ...prev]);
      if (embedded && queueForWorryTime && onSavedToWorryTime) {
        await onSavedToWorryTime(check.trimmedContent);
        didQueue = true;
      }
    }
    setQueuedNotice(didQueue);
    // For 'ephemeral' and 'delete_after_fold', content is NEVER written to IndexedDB.
    // Clear input immediately on transition.
    setContent('');
    setPhase('folding');
  };

  const handleAnimationComplete = useCallback(() => {
    // Ensure transient folding snippet is cleared (especially for 'delete_after_fold' and 'ephemeral')
    setFoldingSnippet('');
    setPhase('completed');
  }, []);

  const handleResetToWrite = () => {
    setContent('');
    setFormError(null);
    setQueuedNotice(false);
    setPhase('writing');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNote) return;
    const check = validateWorryInput(editDraft);
    if (!check.valid) {
      setEditError(check.error || 'Nội dung không hợp lệ.');
      return;
    }
    const updated = await updateWorryNote(editingNote.id, check.trimmedContent);
    if (updated) {
      setNotes((prev) =>
        prev.map((n) => (n.id === updated.id ? updated : n)).sort((a, b) => b.updatedAt - a.updatedAt)
      );
    }
    setEditingNote(null);
    setEditDraft('');
    setEditError(null);
  };

  const handleConfirmDelete = async () => {
    if (!noteToDelete) return;
    await deleteWorryNote(noteToDelete.id);
    setNotes((prev) => prev.filter((n) => n.id !== noteToDelete.id));
    if (editingNote?.id === noteToDelete.id) {
      setEditingNote(null);
    }
    setNoteToDelete(null);
  };

  const formatDateTime = (ts: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));

  return (
    <div className={embedded ? 'space-y-6' : 'space-y-10'}>
      {!embedded && (
        <header className="max-w-2xl">
          <h1 className="font-serif-zen text-4xl font-medium text-ink">
            {VI_COPY.worryBox.title}
          </h1>
          <p className="mt-2 text-base text-ink-soft">
            {VI_COPY.worryBox.subtitle}
          </p>
        </header>
      )}

      {/* Main Worry Box Workspace */}
      <section className="zen-card p-6 sm:p-8">
        {phase === 'writing' && (
          <form onSubmit={(e) => void handleSubmitWorry(e)} className="space-y-6">
            <div>
              {embedded && (
                <p className="zen-label mb-1 text-sage-deep">
                  {VI_COPY.worryBox.title}
                </p>
              )}
              <label
                htmlFor="worry-input"
                className="block font-serif-zen text-2xl font-medium text-ink"
              >
                {VI_COPY.worryBox.invitation}
              </label>
              <textarea
                id="worry-input"
                rows={embedded ? 4 : 5}
                maxLength={5000}
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder={VI_COPY.worryBox.placeholder}
                className="zen-textarea mt-4 w-full resize-y bg-paper text-base leading-relaxed"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-ink-faint">
                <span>Không phân tích tự động · Không gửi tới AI</span>
                <span className="font-mono-tabular">{content.length} / 5000</span>
              </div>
              {formError && (
                <p role="alert" className="mt-2 text-sm text-seal-text">
                  {formError}
                </p>
              )}
            </div>

            <SafetyNotice text={content} />

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-ink">
                {VI_COPY.worryBox.storageHeading}
              </legend>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {VI_COPY.worryBox.storageOptions.map((option) => {
                  const selected = storageMode === option.id;
                  return (
                    <label
                      key={option.id}
                      className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition-colors ${
                        selected
                          ? 'border-sage/50 bg-mist'
                          : 'border-hairline bg-paper hover:bg-mist/60'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="storageMode"
                          value={option.id}
                          checked={selected}
                          onChange={() => setStorageMode(option.id)}
                          className="mt-1 accent-[var(--btn-primary-bg)]"
                        />
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                          <span>{option.label}</span>
                          {selected && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-leaf"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                      </div>
                      <p className="mt-2 pl-6 text-xs leading-relaxed text-ink-soft">
                        {option.hint}
                      </p>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {embedded && storageMode === 'saved' && onSavedToWorryTime && (
              <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-hairline bg-paper px-4 py-3 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={queueForWorryTime}
                  onChange={(e) => setQueueForWorryTime(e.target.checked)}
                  className="h-4 w-4 accent-[var(--btn-primary-bg)]"
                />
                <span>
                  Đồng thời đưa vào danh sách chờ duyệt trong phiên Giờ lo âu bên dưới
                </span>
              </label>
            )}

            <div className="flex justify-end">
              <button type="submit" className="zen-btn-primary text-sm">
                {VI_COPY.worryBox.foldButton}
              </button>
            </div>
          </form>
        )}

        {phase === 'folding' && (
          <PaperFoldAnimation
            snippet={foldingSnippet}
            onComplete={handleAnimationComplete}
          />
        )}

        {phase === 'completed' && (
          <div className="mx-auto max-w-xl py-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mist text-sage-deep">
              <Archive className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-serif-zen text-3xl font-medium text-ink">
              Đã đặt gọn vào hộp
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-soft">
              {VI_COPY.worryBox.completionMessage}
            </p>
            <p className="mt-3 text-xs text-ink-faint">
              {pendingMode === 'saved'
                ? queuedNotice
                  ? 'Tờ giấy đã được cất vào hộp cá nhân và hẹn xem lại trong Giờ lo âu nhé.'
                  : 'Tờ giấy đã được lưu an toàn trong hộp cá nhân ngay trên thiết bị của bạn.'
                : pendingMode === 'delete_after_fold'
                  ? 'Nội dung đã được xóa hoàn toàn sau khi gấp xong.'
                  : 'Nội dung không hề được lưu lại ở bất kỳ đâu.'}
            </p>
            <div className="mt-7">
              <button
                type="button"
                onClick={handleResetToWrite}
                className="zen-btn-primary text-sm"
              >
                {VI_COPY.worryBox.writeAnother}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Archived Personal Notes */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif-zen text-2xl font-medium text-ink">
              {VI_COPY.worryBox.savedHeading}
            </h2>
            <p className="text-xs text-ink-faint">
              {notes.length} tờ giấy đang được giữ riêng trên thiết bị
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notes.length > 0 && (
              <>
                <div className="relative flex-1 sm:w-60 sm:flex-initial">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <label htmlFor="worry-search" className="sr-only">
                    Tìm trong hộp cá nhân
                  </label>
                  <input
                    id="worry-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm ghi chú..."
                    className="zen-input w-full pl-10 pr-4 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => triggerJsonDownload('antam-hop-lo-lang.json', notes)}
                  className="zen-btn-secondary px-4 py-2 text-xs"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Xuất JSON</span>
                </button>
              </>
            )}
          </div>
        </div>

        {loadingNotes ? (
          <div className="zen-card p-6 text-sm text-ink-soft">
            Đang mở hộp cá nhân...
          </div>
        ) : filteredNotes.length === 0 ? (
          <EmptyState
            message={
              notes.length === 0
                ? VI_COPY.worryBox.emptySaved
                : 'Không tìm thấy ghi chú nào khớp với từ khóa tìm kiếm.'
            }
          />
        ) : (
          <div className="zen-card divide-y divide-hairline">
            {filteredNotes.map((note) => {
              const isEditing = editingNote?.id === note.id;
              return (
                <article key={note.id} className="p-5 sm:p-6">
                  {isEditing ? (
                    <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-3">
                      <label htmlFor={`edit-note-${note.id}`} className="sr-only">
                        Chỉnh sửa ghi chú
                      </label>
                      <textarea
                        id={`edit-note-${note.id}`}
                        rows={4}
                        maxLength={5000}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="zen-textarea w-full bg-paper p-3 text-sm leading-relaxed"
                      />
                      {editError && (
                        <p role="alert" className="text-xs text-seal-text">
                          {editError}
                        </p>
                      )}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNote(null);
                            setEditError(null);
                          }}
                          className="zen-btn-secondary px-4 py-1.5 text-xs"
                        >
                          Hủy
                        </button>
                        <button type="submit" className="zen-btn-primary px-4 py-1.5 text-xs">
                          Lưu thay đổi
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                        {note.content}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono-tabular text-xs text-ink-faint">
                          {formatDateTime(note.updatedAt)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNote(note);
                              setEditDraft(note.content);
                              setEditError(null);
                            }}
                            aria-label={`Mở lại và sửa ghi chú ngày ${formatDateTime(note.createdAt)}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs text-ink-soft transition-colors hover:bg-mist hover:text-ink"
                          >
                            <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            <span>Mở / Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setNoteToDelete(note)}
                            aria-label={`Xóa ghi chú ngày ${formatDateTime(note.createdAt)}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs text-seal-text transition-colors hover:bg-[var(--seal-tint)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            <span>Xóa</span>
                          </button>
                        </div>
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
        open={Boolean(noteToDelete)}
        title="Xóa tờ giấy này khỏi hộp?"
        description="Nội dung này sẽ bị xóa vĩnh viễn khỏi thiết bị của bạn và không thể khôi phục."
        confirmLabel="Xóa vĩnh viễn"
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setNoteToDelete(null)}
      />
    </div>
  );
};

export const WorryBoxPage: React.FC = () => <WorryBoxWorkspace />;
