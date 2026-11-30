import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Feather,
  Plus,
  Sparkles,
  Trash2,
  Waves,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog.tsx';
import { SafetyNotice, TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import { usePreferences } from '../../../hooks/usePreferences.tsx';
import {
  deleteActDefusion,
  listActDefusions,
  listActValues,
  saveActDefusion,
  saveActValue,
  saveBehavioralTask,
} from '../../../services/storage/therapyStorage.ts';
import type {
  ActDefusionLog,
  ActValueEntry,
  DayOfWeekKey,
  TimeSlotKey,
} from '../../../types/selfCare.ts';
import {
  DAYS_OF_WEEK,
  getTodayDayOfWeekKey,
  TIME_SLOTS,
} from '../behavioral-activation/behavioralActivationData.ts';
import { ACT_VALUE_AREAS, DEFUSION_STORY_EXAMPLES } from './actData.ts';

type ActiveTab = 'values' | 'defusion';

export const ActPage: React.FC = () => {
  const { preferences } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: ActiveTab = searchParams.get('tab') === 'defusion' ? 'defusion' : 'values';

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [loading, setLoading] = useState(true);

  // Values state
  const [selectedAreaId, setSelectedAreaId] = useState<string>(ACT_VALUE_AREAS[0].id);
  const [savedValuesMap, setSavedValuesMap] = useState<Record<string, ActValueEntry>>({});
  const [importance, setImportance] = useState(8);
  const [livingBy, setLivingBy] = useState(5);
  const [intention, setIntention] = useState('');
  const [smallAction, setSmallAction] = useState(ACT_VALUE_AREAS[0].suggestedAction);
  const [targetDay, setTargetDay] = useState<DayOfWeekKey>(() => getTodayDayOfWeekKey());
  const [targetSlot, setTargetSlot] = useState<TimeSlotKey>('afternoon');
  const [valueNotice, setValueNotice] = useState<string | null>(null);

  // Defusion state
  const [thoughtInput, setThoughtInput] = useState('');
  const [defusionStep, setDefusionStep] = useState<1 | 2 | 3>(1);
  const [storyName, setStoryName] = useState('');
  const [streamStep, setStreamStep] = useState<1 | 2 | 3>(1);
  const [defusionLogs, setDefusionLogs] = useState<ActDefusionLog[]>([]);
  const [logToDelete, setLogToDelete] = useState<ActDefusionLog | null>(null);

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const loadActData = useCallback(async () => {
    setLoading(true);
    try {
      const [valRows, logs] = await Promise.all([listActValues(), listActDefusions()]);
      const map: Record<string, ActValueEntry> = {};
      for (const v of valRows) {
        map[v.id] = v;
      }
      setSavedValuesMap(map);
      setDefusionLogs(logs);

      const firstArea = ACT_VALUE_AREAS[0];
      const existing = map[firstArea.id];
      if (existing) {
        setImportance(existing.importance);
        setLivingBy(existing.livingBy);
        setIntention(existing.intention);
        setSmallAction(existing.suggestedSmallAction || firstArea.suggestedAction);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActData();
  }, [loadActData]);

  useEffect(() => {
    if (searchParams.get('tab') === 'defusion') {
      setActiveTab('defusion');
    }
  }, [searchParams]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'defusion' ? { tab: 'defusion' } : {});
  };

  const selectedArea = useMemo(
    () => ACT_VALUE_AREAS.find((a) => a.id === selectedAreaId) ?? ACT_VALUE_AREAS[0],
    [selectedAreaId]
  );

  const handleSelectArea = (areaId: string) => {
    setSelectedAreaId(areaId);
    setValueNotice(null);
    const area = ACT_VALUE_AREAS.find((a) => a.id === areaId) ?? ACT_VALUE_AREAS[0];
    const existing = savedValuesMap[areaId];
    if (existing) {
      setImportance(existing.importance);
      setLivingBy(existing.livingBy);
      setIntention(existing.intention);
      setSmallAction(existing.suggestedSmallAction || area.suggestedAction);
    } else {
      setImportance(8);
      setLivingBy(5);
      setIntention('');
      setSmallAction(area.suggestedAction);
    }
  };

  const handleSaveValue = async () => {
    const saved = await saveActValue({
      id: selectedArea.id,
      importance,
      livingBy,
      intention,
      suggestedSmallAction: smallAction,
    });
    setSavedValuesMap((prev) => ({ ...prev, [saved.id]: saved }));
    setValueNotice(`Đã lưu giá trị "${selectedArea.name}" trên thiết bị.`);
  };

  const handleAddActionToBA = async () => {
    const cleanAction = smallAction.trim() || selectedArea.suggestedAction;
    await saveActValue({
      id: selectedArea.id,
      importance,
      livingBy,
      intention,
      suggestedSmallAction: cleanAction,
    });
    await saveBehavioralTask({
      title: cleanAction,
      dayOfWeek: targetDay,
      timeSlot: targetSlot,
      durationMinutes: 10,
      justFiveMinutesMode: true,
      predictedEnjoyment: 5,
      predictedMastery: 6,
      linkedValueDomainId: selectedArea.id,
    });
    setValueNotice(
      `Đã thêm "${cleanAction}" thẳng vào lịch tuần Kích hoạt hành vi.`
    );
  };

  const handleSaveDefusionLog = async () => {
    const cleanThought = thoughtInput.trim();
    if (!cleanThought) return;
    const saved = await saveActDefusion({
      thought: cleanThought,
      storyName: storyName.trim() || cleanThought,
    });
    setDefusionLogs((prev) => [saved, ...prev]);
  };

  const handleConfirmDeleteLog = async () => {
    if (!logToDelete) return;
    await deleteActDefusion(logToDelete.id);
    setDefusionLogs((prev) => prev.filter((l) => l.id !== logToDelete.id));
    setLogToDelete(null);
  };

  const cleanThoughtText = thoughtInput.trim();

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/companion"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Đồng hành</span>
        </Link>

        <div
          role="tablist"
          aria-label="Chọn Giá trị sống hoặc Tách khỏi suy nghĩ"
          className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'values'}
            onClick={() => switchTab('values')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'values'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Giá trị sống</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'defusion'}
            onClick={() => switchTab('defusion')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'defusion'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Feather className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tách khỏi suy nghĩ</span>
          </button>
        </div>
      </div>

      <header className="max-w-2xl">
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          {activeTab === 'values' ? 'La bàn Giá trị sống (ACT)' : 'Tách khỏi suy nghĩ (ACT)'}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {activeTab === 'values'
            ? 'Chọn điều thật sự có ý nghĩa với bạn ở 8 lĩnh vực đời sống và gợi mở một bước nhỏ hướng về phía đó.'
            : 'Tạo một khoảng trống nhẹ nhàng để nhìn suy nghĩ như những con chữ hoặc chiếc lá trôi qua, thay vì bị cuốn vào bên trong.'}
        </p>
      </header>

      {loading ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
          Đang đọc dữ liệu từ thiết bị...
        </div>
      ) : activeTab === 'values' ? (
        <div className="space-y-6">
          {/* 8 Value Areas Selector */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {ACT_VALUE_AREAS.map((area) => {
              const active = area.id === selectedAreaId;
              const saved = savedValuesMap[area.id];
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => handleSelectArea(area.id)}
                  className={`flex min-h-[72px] flex-col justify-between rounded-2xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  <span className="text-xs font-medium">{area.name}</span>
                  <span
                    className={`font-mono-tabular text-[11px] ${
                      active ? 'opacity-90' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {saved
                      ? `Quan trọng ${saved.importance} · Sống ${saved.livingBy}`
                      : 'Chưa chấm'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Area Editor */}
          <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
            <div>
              <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
                {selectedArea.name}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {selectedArea.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    Mức quan trọng (0–10)
                  </span>
                  <span className="font-mono-tabular text-lg font-semibold text-[var(--accent-primary)]">
                    {importance}/10
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Mức quan trọng của lĩnh vực"
                  min={0}
                  max={10}
                  step={1}
                  value={importance}
                  onChange={(e) => setImportance(Number(e.target.value))}
                  className="mt-3 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                />
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    Mức mình đang sống theo (0–10)
                  </span>
                  <span className="font-mono-tabular text-lg font-semibold text-[var(--accent-primary)]">
                    {livingBy}/10
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Mức đang sống theo giá trị"
                  min={0}
                  max={10}
                  step={1}
                  value={livingBy}
                  onChange={(e) => setLivingBy(Number(e.target.value))}
                  className="mt-3 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="act-intention" className="block text-xs font-medium text-[var(--text-primary)]">
                Viết 1 câu điều mình muốn hướng tới
              </label>
              <input
                id="act-intention"
                type="text"
                maxLength={240}
                value={intention}
                onChange={(e) => setIntention(e.target.value)}
                placeholder={selectedArea.sampleIntention}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="space-y-3 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] p-4 sm:p-5">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                Gợi ý một hành động nhỏ có thể thêm thẳng vào Kích hoạt hành vi
              </div>
              <input
                type="text"
                maxLength={140}
                aria-label="Hành động nhỏ gắn với giá trị sống"
                value={smallAction}
                onChange={(e) => setSmallAction(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-sm text-[var(--text-primary)]"
              />

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Chọn ngày thêm vào Kích hoạt hành vi"
                  value={targetDay}
                  onChange={(e) => setTargetDay(e.target.value as DayOfWeekKey)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Chọn khung giờ thêm vào Kích hoạt hành vi"
                  value={targetSlot}
                  onChange={(e) => setTargetSlot(e.target.value as TimeSlotKey)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                >
                  {TIME_SLOTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleAddActionToBA()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thêm vào Kích hoạt hành vi</span>
                </button>
              </div>
            </div>

            <SafetyNotice text={`${intention}\n${smallAction}`} />

            {valueNotice && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] px-4 py-3 text-xs text-[var(--accent-primary)]"
              >
                <span>{valueNotice}</span>
                <Link
                  to="/care/behavioral-activation"
                  className="inline-flex items-center gap-1 font-medium underline"
                >
                  <span>Mở Lịch tuần</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleSaveValue()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
              >
                <Check className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Lưu lĩnh vực này</span>
              </button>
            </div>
          </section>
        </div>
      ) : (
        /* TAB 2: COGNITIVE DEFUSION */
        <div className="space-y-6">
          <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
            <div>
              <label
                htmlFor="act-thought-input"
                className="block font-serif-zen text-2xl font-medium text-[var(--text-primary)]"
              >
                Nhập một suy nghĩ đang làm bạn khó chịu
              </label>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Chỉ cần viết ngắn gọn câu đang lặp đi lặp lại trong đầu bạn.
              </p>
              <input
                id="act-thought-input"
                type="text"
                maxLength={240}
                value={thoughtInput}
                onChange={(e) => {
                  setThoughtInput(e.target.value);
                  setDefusionStep(1);
                }}
                placeholder="Ví dụ: Mình làm việc gì cũng chậm chạp và kém cỏi..."
                className="mt-3 min-h-[48px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <SafetyNotice text={thoughtInput} />

            {/* Step-by-step Defusion Framing */}
            {cleanThoughtText && (
              <div className="space-y-4 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono-tabular font-medium text-[var(--accent-primary)]">
                    Tạo khoảng cách · Bước {defusionStep} / 3
                  </span>
                  <div className="flex gap-1.5">
                    {[1, 2, 3].map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setDefusionStep(step as 1 | 2 | 3)}
                        className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium ${
                          defusionStep === step
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        Bước {step}
                      </button>
                    ))}
                  </div>
                </div>

                {defusionStep === 1 && (
                  <div className="space-y-3 py-2">
                    <p className="text-xs text-[var(--text-muted)]">
                      Đọc thầm câu sau để lùi lại một bước:
                    </p>
                    <p className="font-serif-zen text-2xl font-medium leading-relaxed text-[var(--text-primary)] sm:text-3xl">
                      “Mình đang có suy nghĩ rằng {cleanThoughtText}.”
                    </p>
                    <button
                      type="button"
                      onClick={() => setDefusionStep(2)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-medium text-[var(--accent-text)]"
                    >
                      <span>Sang bước 2</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {defusionStep === 2 && (
                  <div className="space-y-3 py-2">
                    <p className="text-xs text-[var(--text-muted)]">
                      Lùi thêm một bước nữa với tư cách người quan sát:
                    </p>
                    <p className="font-serif-zen text-2xl font-medium leading-relaxed text-[var(--text-primary)] sm:text-3xl">
                      “Mình nhận ra mình đang có suy nghĩ rằng {cleanThoughtText}.”
                    </p>
                    <button
                      type="button"
                      onClick={() => setDefusionStep(3)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-medium text-[var(--accent-text)]"
                    >
                      <span>Thực hành thả lá trôi & đặt tên</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {defusionStep === 3 && (
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    Bạn đã tạo được khoảng cách giữa “chính mình” và “một câu suy nghĩ đang ghé qua”. Hãy thử hai thực hành nhẹ bên dưới.
                  </p>
                )}
              </div>
            )}

            {/* Technique 1: Leaves on a Stream */}
            <div className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
              <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                <Waves className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                  Lá trôi trên suối
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Hình dung bạn đang ngồi bên bờ một dòng suối êm. Đặt nhẹ suy nghĩ lên một chiếc lá, không cần đẩy nhanh, cũng không cần giữ lại — chỉ nhìn chiếc lá trôi qua tầm mắt.
              </p>

              {prefersReduced ? (
                <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-center">
                  <div className="text-xs text-[var(--text-muted)]">
                    Chế độ giảm chuyển động đang bật — thực hành theo nhịp chữ:
                  </div>
                  <div className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                    {streamStep === 1 && `1. Đặt suy nghĩ lên lá: "${cleanThoughtText || 'một câu suy nghĩ lúc này'}"`}
                    {streamStep === 2 && '2. Chiếc lá đang trôi chậm dọc theo dòng nước mát...'}
                    {streamStep === 3 && '3. Chiếc lá khuất dần ở khúc quanh, bạn vẫn ngồi yên bình bên bờ suối.'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStreamStep((s) => (s === 3 ? 1 : ((s + 1) as 1 | 2 | 3)))}
                    className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
                  >
                    {streamStep === 3 ? 'Bắt đầu lại' : 'Nhịp tiếp theo'}
                  </button>
                </div>
              ) : (
                <div className="relative h-36 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                  {/* Calm stream lines */}
                  <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--accent-primary)]/20" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-[var(--accent-primary)]/15" />

                  <motion.div
                    key={cleanThoughtText || 'leaf-default'}
                    initial={{ x: '-20%', y: 12, opacity: 0.2 }}
                    animate={{ x: '115%', y: [12, 22, 10, 18], opacity: [0.2, 1, 1, 0.2] }}
                    transition={{
                      duration: 14,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                    className="inline-flex max-w-[260px] items-center gap-2 rounded-full border border-[var(--accent-primary)]/45 bg-[var(--bg-canvas)] px-4 py-2 text-xs text-[var(--text-primary)] shadow-sm"
                  >
                    <Feather className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span className="truncate">
                      {cleanThoughtText || 'Suy nghĩ thoáng qua...'}
                    </span>
                  </motion.div>
                </div>
              )}
            </div>

            {/* Technique 2: Naming the Story */}
            <div className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
              <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                  Đặt tên câu chuyện
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Tâm trí thường kể đi kể lại một vài “bộ phim” quen thuộc. Đặt cho nó một cái tên nhẹ nhàng giúp bạn mỉm cười nhận ra khi nó quay lại.
              </p>

              <div className="flex flex-wrap gap-2">
                {DEFUSION_STORY_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setStoryName(ex)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
                  >
                    {ex}
                  </button>
                ))}
              </div>

              <input
                type="text"
                maxLength={120}
                aria-label="Tên câu chuyện của tâm trí"
                value={storyName}
                onChange={(e) => setStoryName(e.target.value)}
                placeholder="Đặt tên ngắn cho câu chuyện này (ví dụ: Mình không đủ giỏi)"
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-sm text-[var(--text-primary)]"
              />

              {storyName.trim() && (
                <div className="rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] p-4 font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                  “À, câu chuyện ‘{storyName.trim()}’ lại xuất hiện.”
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!cleanThoughtText}
                  onClick={() => void handleSaveDefusionLog()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-medium text-[var(--accent-text)] disabled:opacity-45"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Lưu thực hành tách suy nghĩ</span>
                </button>
              </div>
            </div>
          </section>

          {defusionLogs.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Nhật ký tách khỏi suy nghĩ ({defusionLogs.length})
              </h2>
              <div className="divide-y divide-[var(--border-hairline)] rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                {defusionLogs.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="space-y-0.5 text-xs">
                      <div className="font-medium text-[var(--text-primary)]">
                        “À, câu chuyện ‘{log.storyName}’ lại xuất hiện.”
                      </div>
                      <div className="text-[var(--text-muted)]">Suy nghĩ gốc: {log.thought}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLogToDelete(log)}
                      aria-label="Xóa nhật ký tách suy nghĩ"
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 py-1.5 text-xs text-seal-text hover:bg-[var(--seal-tint)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xóa</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(logToDelete)}
        title="Xóa bản ghi này?"
        description="Bản ghi sẽ được xóa khỏi thiết bị."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDeleteLog()}
        onCancel={() => setLogToDelete(null)}
      />

      <TherapyDisclaimer />
    </div>
  );
};
