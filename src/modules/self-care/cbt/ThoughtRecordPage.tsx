import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Flame,
  History,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { SafetyNotice, TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import {
  createTherapyId,
  listThoughtRecords,
  saveThoughtRecord,
} from '../../../services/storage/therapyStorage.ts';
import type { AutomaticThoughtItem, ThoughtRecordEntry } from '../../../types/selfCare.ts';
import { CHECKIN_EMOTIONS, getIntensityDescription } from '../careToolsData.ts';
import { EmotionIcon } from '../EmotionIcon.tsx';
import { getEmotionLabel } from '../trendsUtils.ts';
import { CognitiveTrapSelector } from './CognitiveTrapSelector.tsx';
import { COUNTER_EVIDENCE_PROMPTS, THOUGHT_RECORD_STEPS } from './thoughtRecordData.ts';
import { ThoughtRecordHistoryView } from './ThoughtRecordHistoryView.tsx';

type ActiveTab = 'wizard' | 'history';
const TOTAL_STEPS = 7;

interface ThoughtRecordFormState {
  id?: string;
  timestamp?: number;
  step: number;
  situation: string;
  emotions: string[];
  emotionIntensityBefore: number;
  automaticThoughts: AutomaticThoughtItem[];
  beliefBefore: number;
  evidenceFor: string;
  evidenceAgainst: string;
  cognitiveTrapIds: string[];
  balancedThought: string;
  emotionIntensityAfter: number;
  beliefAfter: number;
}

function createEmptyFormState(): ThoughtRecordFormState {
  return {
    step: 1,
    situation: '',
    emotions: [],
    emotionIntensityBefore: 6,
    automaticThoughts: [{ id: createTherapyId(), text: '', isHot: true }],
    beliefBefore: 70,
    evidenceFor: '',
    evidenceAgainst: '',
    cognitiveTrapIds: [],
    balancedThought: '',
    emotionIntensityAfter: 4,
    beliefAfter: 40,
  };
}

function formStateFromRecord(rec: ThoughtRecordEntry): ThoughtRecordFormState {
  return {
    id: rec.id,
    timestamp: rec.timestamp,
    step: rec.currentStep || 1,
    situation: rec.situation,
    emotions: rec.emotions,
    emotionIntensityBefore: rec.emotionIntensityBefore,
    automaticThoughts:
      rec.automaticThoughts.length > 0
        ? rec.automaticThoughts
        : [{ id: createTherapyId(), text: '', isHot: true }],
    beliefBefore: rec.beliefBefore,
    evidenceFor: rec.evidenceFor,
    evidenceAgainst: rec.evidenceAgainst,
    cognitiveTrapIds: rec.cognitiveTrapIds,
    balancedThought: rec.balancedThought,
    emotionIntensityAfter: rec.emotionIntensityAfter,
    beliefAfter: rec.beliefAfter,
  };
}

export const ThoughtRecordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: ActiveTab = searchParams.get('tab') === 'history' ? 'history' : 'wizard';

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [form, setForm] = useState<ThoughtRecordFormState>(createEmptyFormState);
  const [promptIndex, setPromptIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [completedRecord, setCompletedRecord] = useState<ThoughtRecordEntry | null>(null);

  const [records, setRecords] = useState<ThoughtRecordEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listThoughtRecords();
      setRecords(rows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    const param = searchParams.get('tab');
    if (param === 'history') {
      setActiveTab('history');
    }
  }, [searchParams]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'history' ? { tab: 'history' } : {});
  };

  const combinedFreeText = useMemo(
    () =>
      [
        form.situation,
        ...form.automaticThoughts.map((t) => t.text),
        form.evidenceFor,
        form.evidenceAgainst,
        form.balancedThought,
      ].join('\n'),
    [form]
  );

  const hotThought = useMemo(
    () => form.automaticThoughts.find((t) => t.isHot) ?? form.automaticThoughts[0],
    [form.automaticThoughts]
  );

  const currentStepMeta = THOUGHT_RECORD_STEPS[form.step - 1];
  const progressPercent = Math.round((form.step / TOTAL_STEPS) * 100);

  const handleToggleEmotion = (id: string) => {
    setForm((prev) => {
      if (prev.emotions.includes(id)) {
        return { ...prev, emotions: prev.emotions.filter((e) => e !== id) };
      }
      if (prev.emotions.length >= 3) return prev;
      return { ...prev, emotions: [...prev.emotions, id] };
    });
  };

  const handleThoughtTextChange = (id: string, text: string) => {
    setForm((prev) => ({
      ...prev,
      automaticThoughts: prev.automaticThoughts.map((t) =>
        t.id === id ? { ...t, text } : t
      ),
    }));
  };

  const handleMarkHotThought = (id: string) => {
    setForm((prev) => ({
      ...prev,
      automaticThoughts: prev.automaticThoughts.map((t) => ({
        ...t,
        isHot: t.id === id,
      })),
    }));
  };

  const handleAddThoughtField = () => {
    setForm((prev) => ({
      ...prev,
      automaticThoughts: [
        ...prev.automaticThoughts,
        { id: createTherapyId(), text: '', isHot: false },
      ],
    }));
  };

  const handleRemoveThoughtField = (id: string) => {
    setForm((prev) => {
      if (prev.automaticThoughts.length <= 1) return prev;
      const filtered = prev.automaticThoughts.filter((t) => t.id !== id);
      if (!filtered.some((t) => t.isHot)) {
        filtered[0] = { ...filtered[0], isHot: true };
      }
      return { ...prev, automaticThoughts: filtered };
    });
  };

  const handleToggleTrap = (trapId: string) => {
    setForm((prev) => ({
      ...prev,
      cognitiveTrapIds: prev.cognitiveTrapIds.includes(trapId)
        ? prev.cognitiveTrapIds.filter((id) => id !== trapId)
        : [...prev.cognitiveTrapIds, trapId],
    }));
  };

  const persistRecord = async (status: 'draft' | 'completed'): Promise<ThoughtRecordEntry> => {
    const saved = await saveThoughtRecord({
      id: form.id,
      timestamp: form.timestamp,
      status,
      currentStep: form.step,
      situation: form.situation,
      emotions: form.emotions,
      emotionIntensityBefore: form.emotionIntensityBefore,
      automaticThoughts: form.automaticThoughts,
      beliefBefore: form.beliefBefore,
      evidenceFor: form.evidenceFor,
      evidenceAgainst: form.evidenceAgainst,
      cognitiveTrapIds: form.cognitiveTrapIds,
      balancedThought: form.balancedThought,
      emotionIntensityAfter: form.emotionIntensityAfter,
      beliefAfter: form.beliefAfter,
    });

    setRecords((prev) => {
      const others = prev.filter((r) => r.id !== saved.id);
      return [saved, ...others].sort((a, b) => b.updatedAt - a.updatedAt);
    });

    return saved;
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    setDraftNotice(null);
    try {
      const saved = await persistRecord('draft');
      setForm((prev) => ({ ...prev, id: saved.id, timestamp: saved.timestamp }));
      setDraftNotice('Đã lưu bản nháp trên thiết bị. Bạn có thể quay lại viết tiếp bất cứ lúc nào.');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async () => {
    if (saving) return;
    setSaving(true);
    setDraftNotice(null);
    try {
      const saved = await persistRecord('completed');
      setCompletedRecord(saved);
    } finally {
      setSaving(false);
    }
  };

  const handleEditOrResume = (rec: ThoughtRecordEntry) => {
    setCompletedRecord(null);
    setDraftNotice(null);
    setForm(formStateFromRecord(rec));
    switchTab('wizard');
  };

  const handleResetNew = () => {
    setCompletedRecord(null);
    setDraftNotice(null);
    setForm(createEmptyFormState());
    switchTab('wizard');
  };

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/care"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Vườn Tâm</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/care/cognitive-traps"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Tra cứu bẫy tư duy</span>
          </Link>

          <div
            role="tablist"
            aria-label="Chế độ Ghi chép suy nghĩ hoặc Lịch sử"
            className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'wizard'}
              onClick={() => switchTab('wizard')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
                activeTab === 'wizard'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Gỡ rối suy nghĩ</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => switchTab('history')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
                activeTab === 'history'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lịch sử ({records.length})</span>
            </button>
          </div>
        </div>
      </div>

      <header>
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          {activeTab === 'wizard' ? 'Gỡ rối suy nghĩ (CBT)' : 'Lịch sử & Bản nháp CBT'}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          {activeTab === 'wizard'
            ? 'Từng bước quan sát tình huống, suy nghĩ tự động và tìm một góc nhìn công bằng hơn với chính mình.'
            : 'Xem lại các ghi chép đã hoàn tất, tiếp tục bản nháp hoặc chỉnh sửa bất kỳ lúc nào.'}
        </p>
      </header>

      {activeTab === 'wizard' ? (
        completedRecord ? (
          <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <Check className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
                Đã lưu ghi chép vào thiết bị
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Cảm ơn bạn đã kiên nhẫn đi hết 7 bước để lắng nghe và nhìn lại suy nghĩ của mình.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Cường độ cảm xúc</div>
                <div className="mt-1 font-mono-tabular text-xl font-semibold text-[var(--accent-primary)]">
                  {completedRecord.emotionIntensityBefore}/10 → {completedRecord.emotionIntensityAfter}/10
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Mức tin vào suy nghĩ cũ</div>
                <div className="mt-1 font-mono-tabular text-xl font-semibold text-[var(--accent-primary)]">
                  {completedRecord.beliefBefore}% → {completedRecord.beliefAfter}%
                </div>
              </div>
            </div>

            {completedRecord.balancedThought && (
              <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] p-4">
                <div className="text-xs font-medium text-[var(--accent-primary)]">
                  Góc nhìn cân bằng bạn vừa viết
                </div>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-primary)]">
                  {completedRecord.balancedThought}
                </p>
              </div>
            )}

            <SafetyNotice text={combinedFreeText} />

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => switchTab('history')}
                className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Xem lịch sử & thay đổi
              </button>
              <button
                type="button"
                onClick={handleResetNew}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)]"
              >
                Viết bản ghi mới
              </button>
            </div>
          </section>
        ) : (
          <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            {/* Top Progress + Save Draft + Stop */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
                  Bước {form.step} / {TOTAL_STEPS} · {currentStepMeta.shortTitle}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveDraft()}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>{saving ? 'Đang lưu...' : 'Lưu nháp'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/care')}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dừng</span>
                  </button>
                </div>
              </div>

              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]"
                role="progressbar"
                aria-valuenow={form.step}
                aria-valuemin={1}
                aria-valuemax={TOTAL_STEPS}
              >
                <div
                  className="h-full bg-[var(--accent-primary)] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* Quick step jump pills */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {THOUGHT_RECORD_STEPS.map((s) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, step: s.step }))}
                    className={`min-h-[44px] rounded-xl border px-3 py-1 text-xs transition-colors ${
                      s.step === form.step
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {s.step}. {s.shortTitle}
                  </button>
                ))}
              </div>
            </div>

            {draftNotice && (
              <p
                role="status"
                className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] px-4 py-2.5 text-xs text-[var(--accent-primary)]"
              >
                {draftNotice}
              </p>
            )}

            {/* Step Title + Prompt */}
            <div className="space-y-1.5">
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
                {currentStepMeta.prompt}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {currentStepMeta.helper}
              </p>
            </div>

            {/* Step 1: Situation */}
            {form.step === 1 && (
              <div className="space-y-3">
                <label htmlFor="cbt-situation" className="sr-only">
                  Tình huống đã xảy ra
                </label>
                <textarea
                  id="cbt-situation"
                  rows={4}
                  maxLength={1000}
                  value={form.situation}
                  onChange={(e) => setForm((prev) => ({ ...prev, situation: e.target.value }))}
                  placeholder="Ví dụ: Sáng nay lúc 9 giờ, mình nhận được email góp ý về bản báo cáo tuần..."
                  className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            )}

            {/* Step 2: Emotions + Intensity Before */}
            {form.step === 2 && (
              <div className="space-y-5">
                <div>
                  <div className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
                    Chọn tối đa 3 cảm xúc ({form.emotions.length}/3)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {CHECKIN_EMOTIONS.map((item) => {
                      const active = form.emotions.includes(item.id);
                      const disabled = !active && form.emotions.length >= 3;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          disabled={disabled}
                          onClick={() => handleToggleEmotion(item.id)}
                          className={`flex min-h-[48px] items-center gap-2 rounded-2xl border px-3.5 py-2 text-left text-sm transition-colors ${
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                          }`}
                        >
                          <EmotionIcon name={item.iconName} className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    Cường độ cảm xúc (trước khi gỡ rối)
                  </div>
                  <div className="mt-1 font-mono-tabular text-4xl font-semibold text-[var(--accent-primary)]">
                    {form.emotionIntensityBefore} / 10
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {getIntensityDescription(form.emotionIntensityBefore)}
                  </p>
                  <input
                    type="range"
                    aria-label="Cường độ cảm xúc trước khi gỡ rối"
                    min={0}
                    max={10}
                    step={1}
                    value={form.emotionIntensityBefore}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        emotionIntensityBefore: Number(e.target.value),
                      }))
                    }
                    className="mt-4 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Automatic Thoughts + Hot Thought + Belief (0-100%) + Self-tag traps */}
            {form.step === 3 && (
              <div className="space-y-5">
                <div className="space-y-3">
                  {form.automaticThoughts.map((item, idx) => (
                    <div
                      key={item.id}
                      className={`space-y-2.5 rounded-2xl border p-4 ${
                        item.isHot
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                          Suy nghĩ #{idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-pressed={item.isHot}
                            onClick={() => handleMarkHotThought(item.id)}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                              item.isHot
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{item.isHot ? 'Suy nghĩ nóng nhất' : 'Đánh dấu nóng nhất'}</span>
                          </button>

                          {form.automaticThoughts.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Xóa suy nghĩ #${idx + 1}`}
                              onClick={() => handleRemoveThoughtField(item.id)}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-seal-text hover:bg-[var(--seal-tint)]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        maxLength={500}
                        aria-label={`Suy nghĩ tự động ${idx + 1}`}
                        value={item.text}
                        onChange={(e) => handleThoughtTextChange(item.id, e.target.value)}
                        placeholder="Ví dụ: Chắc sếp thấy mình làm việc tệ lắm..."
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddThoughtField}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <Plus className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Thêm suy nghĩ khác</span>
                  </button>
                </div>

                {/* Belief 0 - 100% */}
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    Mức tin vào suy nghĩ nóng nhất lúc đó (0–100%)
                  </div>
                  <div className="mt-1 font-mono-tabular text-4xl font-semibold text-[var(--accent-primary)]">
                    {form.beliefBefore}%
                  </div>
                  <input
                    type="range"
                    aria-label="Mức tin vào suy nghĩ ban đầu"
                    min={0}
                    max={100}
                    step={5}
                    value={form.beliefBefore}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, beliefBefore: Number(e.target.value) }))
                    }
                    className="mt-4 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                  />
                </div>

                <CognitiveTrapSelector
                  selectedIds={form.cognitiveTrapIds}
                  onToggle={handleToggleTrap}
                />
              </div>
            )}

            {/* Step 4: Evidence For */}
            {form.step === 4 && (
              <div className="space-y-4">
                {hotThought?.text.trim() && (
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
                    <span className="text-[var(--text-muted)]">Suy nghĩ đang xem xét: </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      “{hotThought.text}”
                    </span>
                  </div>
                )}
                <label htmlFor="cbt-evidence-for" className="sr-only">
                  Bằng chứng ủng hộ suy nghĩ
                </label>
                <textarea
                  id="cbt-evidence-for"
                  rows={5}
                  maxLength={1200}
                  value={form.evidenceFor}
                  onChange={(e) => setForm((prev) => ({ ...prev, evidenceFor: e.target.value }))}
                  placeholder="Những dữ kiện thực tế nào khiến suy nghĩ đó nghe có vẻ đúng lúc ấy?"
                  className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            )}

            {/* Step 5: Evidence Against + Rotating Prompts + Self-tag Traps */}
            {form.step === 5 && (
              <div className="space-y-5">
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--accent-primary)]">
                      Câu hỏi gợi ý ({promptIndex + 1}/{COUNTER_EVIDENCE_PROMPTS.length})
                    </div>
                    <p className="font-serif-zen text-lg font-medium text-[var(--text-primary)]">
                      {COUNTER_EVIDENCE_PROMPTS[promptIndex]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPromptIndex((idx) => (idx + 1) % COUNTER_EVIDENCE_PROMPTS.length)
                    }
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Đổi câu hỏi gợi ý</span>
                  </button>
                </div>

                <label htmlFor="cbt-evidence-against" className="sr-only">
                  Bằng chứng phản bác suy nghĩ
                </label>
                <textarea
                  id="cbt-evidence-against"
                  rows={5}
                  maxLength={1200}
                  value={form.evidenceAgainst}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, evidenceAgainst: e.target.value }))
                  }
                  placeholder="Viết những bằng chứng trái ngược, điểm sáng bị bỏ sót, hoặc câu trả lời cho câu hỏi gợi ý trên..."
                  className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />

                <CognitiveTrapSelector
                  selectedIds={form.cognitiveTrapIds}
                  onToggle={handleToggleTrap}
                  heading='Nhìn lại ở bước này, bạn thấy "có thể" có bẫy tư duy nào góp mặt không?'
                />
              </div>
            )}

            {/* Step 6: Balanced Thought */}
            {form.step === 6 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                    <div className="font-medium text-[var(--text-muted)]">Ủng hộ suy nghĩ cũ</div>
                    <p className="mt-1 whitespace-pre-wrap text-[var(--text-secondary)]">
                      {form.evidenceFor || '(Chưa ghi)'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                    <div className="font-medium text-[var(--text-muted)]">Góc nhìn rộng hơn / Phản bác</div>
                    <p className="mt-1 whitespace-pre-wrap text-[var(--text-secondary)]">
                      {form.evidenceAgainst || '(Chưa ghi)'}
                    </p>
                  </div>
                </div>

                <label htmlFor="cbt-balanced-thought" className="sr-only">
                  Suy nghĩ cân bằng hơn
                </label>
                <textarea
                  id="cbt-balanced-thought"
                  rows={4}
                  maxLength={1000}
                  value={form.balancedThought}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, balancedThought: e.target.value }))
                  }
                  placeholder="Ví dụ: Có một phần mình cần chỉnh sửa lại cho tốt hơn, nhưng điều đó không có nghĩa là toàn bộ công việc của mình đều tệ..."
                  className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            )}

            {/* Step 7: Re-evaluate Emotion Intensity & Belief */}
            {form.step === 7 && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    Cường độ cảm xúc SAU khi gỡ rối
                    {form.emotions.length > 0
                      ? ` (${form.emotions.map(getEmotionLabel).join(', ')})`
                      : ''}
                  </div>
                  <div className="mt-1 font-mono-tabular text-4xl font-semibold text-[var(--accent-primary)]">
                    {form.emotionIntensityAfter} / 10
                  </div>
                  <p className="mt-1 font-mono-tabular text-xs text-[var(--text-muted)]">
                    Ban đầu: {form.emotionIntensityBefore}/10
                  </p>
                  <input
                    type="range"
                    aria-label="Cường độ cảm xúc sau khi gỡ rối"
                    min={0}
                    max={10}
                    step={1}
                    value={form.emotionIntensityAfter}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        emotionIntensityAfter: Number(e.target.value),
                      }))
                    }
                    className="mt-4 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                  />
                </div>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    Mức tin vào suy nghĩ ban đầu SAU khi xem xét lại (0–100%)
                  </div>
                  <div className="mt-1 font-mono-tabular text-4xl font-semibold text-[var(--accent-primary)]">
                    {form.beliefAfter}%
                  </div>
                  <p className="mt-1 font-mono-tabular text-xs text-[var(--text-muted)]">
                    Ban đầu: {form.beliefBefore}%
                  </p>
                  <input
                    type="range"
                    aria-label="Mức tin vào suy nghĩ ban đầu sau khi xem xét"
                    min={0}
                    max={100}
                    step={5}
                    value={form.beliefAfter}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, beliefAfter: Number(e.target.value) }))
                    }
                    className="mt-4 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                  />
                </div>
              </div>
            )}

            {/* Gentle non-blocking keyword safety check on all free text */}
            <SafetyNotice text={combinedFreeText} />

            {/* Wizard Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-5">
              <div className="flex items-center gap-2">
                {form.step > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, step: Math.max(1, prev.step - 1) }))
                    }
                    className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    Quay lại
                  </button>
                )}
                {form.step < TOTAL_STEPS && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, step: Math.min(TOTAL_STEPS, prev.step + 1) }))
                    }
                    className="min-h-[44px] rounded-xl px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Bỏ qua bước này
                  </button>
                )}
              </div>

              {form.step < TOTAL_STEPS ? (
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, step: Math.min(TOTAL_STEPS, prev.step + 1) }))
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleComplete()}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? 'Đang lưu...' : 'Hoàn tất & Lưu'}</span>
                </button>
              )}
            </div>
          </section>
        )
      ) : loading ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
          Đang đọc dữ liệu từ thiết bị...
        </div>
      ) : (
        <ThoughtRecordHistoryView
          records={records}
          onRecordsChange={setRecords}
          onEditOrResume={handleEditOrResume}
          onStartNew={handleResetNew}
        />
      )}

      <TherapyDisclaimer />
    </div>
  );
};
