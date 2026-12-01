import React, { useState } from 'react';
import { Check, Feather } from 'lucide-react';
import {
  addJournalEntry,
  JOURNAL_EMOTION_OPTIONS,
  type JournalEmotionId,
  type JournalEmotionTone,
} from '../../services/storage/mindfulnessJournalStorage.ts';
import { JournalLinksEditor, useJournalLinkDraft } from './JournalLinksEditor.tsx';

interface PostSessionJournalPromptProps {
  exerciseId?: string;
  exerciseTitle: string;
  durationLabel?: string;
  onSaved?: () => void;
}

function getChipToneClasses(tone: JournalEmotionTone, selected: boolean): string {
  if (!selected) {
    return 'border-hairline bg-surface text-ink-soft hover:border-sage/40 hover:text-ink';
  }
  if (tone === 'positive') {
    return 'border-[#2F6E49]/45 bg-[#E6F0EA] text-[#2F6E49] dark:border-[#8CC6A3]/45 dark:bg-[#2F6E49]/25 dark:text-[#8CC6A3]';
  }
  if (tone === 'challenging') {
    return 'border-[#C85A3F]/45 bg-[#F8E7E2] text-[#C85A3F] dark:border-[#F0947B]/45 dark:bg-[#C85A3F]/25 dark:text-[#F0947B]';
  }
  return 'border-ink/35 bg-mist/60 text-ink';
}

export const PostSessionJournalPrompt: React.FC<PostSessionJournalPromptProps> = ({
  exerciseId,
  exerciseTitle,
  durationLabel,
  onSaved,
}) => {
  const [selectedEmotion, setSelectedEmotion] = useState<JournalEmotionId | null>(null);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const linkDraft = useJournalLinkDraft();

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedEmotion) return;

    const resolvedLinks = linkDraft.resolveForSave();
    if (resolvedLinks === null) return;

    addJournalEntry({
      emotionId: selectedEmotion,
      note,
      links: resolvedLinks,
      exerciseId,
      exerciseTitle,
      durationLabel,
    });

    setSaved(true);
    setNote('');
    linkDraft.reset();
    onSaved?.();
  };

  const handleResetForAnother = () => {
    setSaved(false);
    setSelectedEmotion(null);
    setNote('');
    linkDraft.reset();
  };

  if (saved) {
    return (
      <div
        role="status"
        className="mx-auto max-w-lg rounded-2xl border border-sage/30 bg-mist/45 px-5 py-4 text-left"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Check
              className="mt-0.5 h-4 w-4 shrink-0 text-sage-deep"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-medium text-ink">
                Đã ghi nhẹ vào Nhật ký chánh niệm
              </p>
              <p className="mt-0.5 text-xs text-ink-soft">
                Bạn có thể xem lại bất cứ lúc nào ngay tại trang Thực tập.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetForAnother}
            className="shrink-0 text-xs font-medium text-sage-deep underline-offset-4 hover:underline"
          >
            Ghi thêm
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="mx-auto max-w-lg rounded-2xl border border-hairline bg-paper/70 p-4 text-left sm:p-5"
    >
      <div className="flex items-center gap-2">
        <Feather className="h-4 w-4 shrink-0 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
        <p className="text-sm font-medium text-ink">
          Ghi nhanh cảm xúc sau phiên
        </p>
      </div>
      <p className="mt-1 text-xs text-ink-soft">
        Không bắt buộc · chỉ lưu riêng tư trên thiết bị của bạn.
      </p>

      <div
        role="radiogroup"
        aria-label="Chọn cảm xúc sau phiên thực tập"
        className="mt-3 flex flex-wrap gap-1.5"
      >
        {JOURNAL_EMOTION_OPTIONS.map((option) => {
          const isSelected = selectedEmotion === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setSelectedEmotion(option.id)}
              className={`min-h-[36px] cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${getChipToneClasses(
                option.tone,
                isSelected
              )}`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {selectedEmotion && (
        <div className="mt-3 space-y-2.5">
          <textarea
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Một dòng ngắn về điều bạn cảm nhận lúc này (tùy chọn)..."
            className="w-full resize-none rounded-xl border border-hairline bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-sage focus:outline-none"
          />
          <JournalLinksEditor draft={linkDraft} compact />
          <div className="flex items-center justify-end">
            <button type="submit" className="zen-btn-primary min-h-[38px] px-4 py-1.5 text-xs">
              Lưu vào nhật ký
            </button>
          </div>
        </div>
      )}
    </form>
  );
};
