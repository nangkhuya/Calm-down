import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  Check,
  Clock,
  Pause,
  Play,
  Plus,
  Sparkles,
  Square,
  Timer,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog.tsx';
import { SafetyNotice, TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import { useMindfulnessBellDeferral } from '../../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../../hooks/usePreferences.tsx';
import {
  deleteBehavioralTask,
  listBehavioralTasks,
  saveBehavioralTask,
  updateBehavioralTask,
} from '../../../services/storage/therapyStorage.ts';
import type {
  BehavioralTaskEntry,
  BehavioralTaskSuggestion,
  DayOfWeekKey,
  TimeSlotKey,
} from '../../../types/selfCare.ts';
import { computeMoodBoostInsights, countCompletedThisWeek } from './baUtils.ts';
import {
  DAYS_OF_WEEK,
  getTodayDayOfWeekKey,
  SMALL_ACTIVITY_SUGGESTIONS,
  TIME_SLOTS,
} from './behavioralActivationData.ts';

type ActiveTab = 'weekly' | 'insights';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const BehavioralActivationPage: React.FC = () => {
  const { preferences } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: ActiveTab = searchParams.get('tab') === 'insights' ? 'insights' : 'weekly';

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [tasks, setTasks] = useState<BehavioralTaskEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedDay, setSelectedDay] = useState<DayOfWeekKey | 'all'>(() =>
    getTodayDayOfWeekKey()
  );

  // Add form state
  const [title, setTitle] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeekKey>(() => getTodayDayOfWeekKey());
  const [timeSlot, setTimeSlot] = useState<TimeSlotKey>('afternoon');
  const [durationMinutes, setDurationMinutes] = useState<number>(10);
  const [justFiveMinutesMode, setJustFiveMinutesMode] = useState(true);
  const [predictedEnjoyment, setPredictedEnjoyment] = useState(5);
  const [predictedMastery, setPredictedMastery] = useState(5);
  const [saving, setSaving] = useState(false);

  // "Chỉ cần bắt đầu 5 phút" active timer
  const [fiveMinTask, setFiveMinTask] = useState<BehavioralTaskEntry | null>(null);
  const [fiveMinLeft, setFiveMinLeft] = useState(300);
  const [fiveMinRunning, setFiveMinRunning] = useState(false);
  const fiveMinRef = useRef(300);

  useMindfulnessBellDeferral('ba-five-min', Boolean(fiveMinTask));

  // Rating actual enjoyment/mastery modal/card
  const [ratingTask, setRatingTask] = useState<BehavioralTaskEntry | null>(null);
  const [actualEnjoyment, setActualEnjoyment] = useState(6);
  const [actualMastery, setActualMastery] = useState(6);

  const [taskToDelete, setTaskToDelete] = useState<BehavioralTaskEntry | null>(null);

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listBehavioralTasks();
      setTasks(rows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (searchParams.get('tab') === 'insights') {
      setActiveTab('insights');
    }
  }, [searchParams]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'insights' ? { tab: 'insights' } : {});
  };

  useEffect(() => {
    if (!fiveMinTask || !fiveMinRunning) return;
    const timer = window.setInterval(() => {
      const next = fiveMinRef.current - 1;
      fiveMinRef.current = Math.max(0, next);
      setFiveMinLeft(fiveMinRef.current);
      if (next <= 0) {
        window.clearInterval(timer);
        setFiveMinRunning(false);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [fiveMinTask, fiveMinRunning]);

  const completedThisWeek = useMemo(() => countCompletedThisWeek(tasks), [tasks]);
  const moodBoostInsights = useMemo(() => computeMoodBoostInsights(tasks), [tasks]);

  const visibleTasks = useMemo(() => {
    const slotOrder: Record<TimeSlotKey, number> = {
      morning: 1,
      noon: 2,
      afternoon: 3,
      evening: 4,
    };
    const dayOrder: Record<DayOfWeekKey, number> = {
      mon: 1,
      tue: 2,
      wed: 3,
      thu: 4,
      fri: 5,
      sat: 6,
      sun: 7,
    };
    const filtered =
      selectedDay === 'all' ? tasks : tasks.filter((t) => t.dayOfWeek === selectedDay);
    return [...filtered].sort((a, b) => {
      if (a.dayOfWeek !== b.dayOfWeek) return dayOrder[a.dayOfWeek] - dayOrder[b.dayOfWeek];
      return slotOrder[a.timeSlot] - slotOrder[b.timeSlot];
    });
  }, [tasks, selectedDay]);

  const handlePickSuggestion = (sug: BehavioralTaskSuggestion) => {
    setTitle(sug.title);
    setDurationMinutes(sug.durationMinutes);
    setTimeSlot(sug.recommendedSlot);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean || saving) return;
    setSaving(true);
    try {
      const saved = await saveBehavioralTask({
        title: clean,
        dayOfWeek,
        timeSlot,
        durationMinutes,
        justFiveMinutesMode,
        predictedEnjoyment,
        predictedMastery,
      });
      setTasks((prev) => [saved, ...prev]);
      setTitle('');
      if (selectedDay !== 'all') setSelectedDay(dayOfWeek);
    } finally {
      setSaving(false);
    }
  };

  const handleStartFiveMinutes = (task: BehavioralTaskEntry) => {
    fiveMinRef.current = 300;
    setFiveMinLeft(300);
    setFiveMinTask(task);
    setFiveMinRunning(true);
  };

  const handleOpenRating = (task: BehavioralTaskEntry) => {
    setFiveMinTask(null);
    setFiveMinRunning(false);
    setRatingTask(task);
    setActualEnjoyment(task.actualEnjoyment ?? task.predictedEnjoyment);
    setActualMastery(task.actualMastery ?? task.predictedMastery);
  };

  const handleSaveRating = async () => {
    if (!ratingTask) return;
    const updated = await updateBehavioralTask(ratingTask.id, {
      status: 'completed',
      actualEnjoyment,
      actualMastery,
      completedAt: Date.now(),
    });
    if (updated) {
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
    setRatingTask(null);
  };

  const handleGentleSkip = async (task: BehavioralTaskEntry) => {
    const updated = await updateBehavioralTask(task.id, { status: 'skipped' });
    if (updated) {
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
  };

  const handleMoveToNextDay = async (task: BehavioralTaskEntry) => {
    const idx = DAYS_OF_WEEK.findIndex((d) => d.key === task.dayOfWeek);
    const nextDay = DAYS_OF_WEEK[(idx + 1) % DAYS_OF_WEEK.length].key;
    const updated = await updateBehavioralTask(task.id, {
      dayOfWeek: nextDay,
      status: 'planned',
    });
    if (updated) {
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;
    await deleteBehavioralTask(taskToDelete.id);
    setTasks((prev) => prev.filter((t) => t.id !== taskToDelete.id));
    setTaskToDelete(null);
  };

  const getDayLabel = (key: DayOfWeekKey) =>
    DAYS_OF_WEEK.find((d) => d.key === key)?.label ?? key;
  const getSlotLabel = (key: TimeSlotKey) =>
    TIME_SLOTS.find((s) => s.key === key)?.label ?? key;

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/care"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Vườn Tâm</span>
        </Link>

        <div
          role="tablist"
          aria-label="Chế độ Kích hoạt hành vi"
          className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'weekly'}
            onClick={() => switchTab('weekly')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'weekly'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lịch tuần & Việc nhỏ</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'insights'}
            onClick={() => switchTab('insights')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'insights'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nâng tâm trạng</span>
          </button>
        </div>
      </div>

      {/* Gentle Weekly Count (NO streak pressure) */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
            Kích hoạt hành vi
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            Khi mệt mỏi, bắt đầu từ một việc thật nhỏ 5–15 phút. Nếu chưa làm được cũng hoàn toàn bình thường — không có áp lực chuỗi ngày.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface)] px-4 py-3 text-right">
          <div className="text-[11px] text-[var(--text-muted)]">Ghi nhận dịu dàng</div>
          <div className="font-serif-zen text-lg font-medium text-[var(--accent-primary)]">
            Tuần này mình đã làm được {completedThisWeek} việc
          </div>
        </div>
      </header>

      {/* Active 5-Minute Starter Timer */}
      {fiveMinTask && (
        <section className="space-y-4 rounded-3xl border border-[var(--accent-primary)]/45 bg-[var(--bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                Chỉ cần bắt đầu 5 phút — sau đó dừng hay làm tiếp đều do bạn chọn
              </div>
              <h2 className="mt-1 font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                {fiveMinTask.title}
              </h2>
            </div>

            <div className="font-mono-tabular text-3xl font-semibold text-[var(--accent-primary)]">
              {formatClock(fiveMinLeft)}
            </div>
          </div>

          {!prefersReduced && fiveMinRunning && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
              <div
                className="h-full bg-[var(--accent-primary)] transition-all duration-1000"
                style={{ width: `${Math.round(((300 - fiveMinLeft) / 300) * 100)}%` }}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFiveMinRunning((r) => !r)}
                disabled={fiveMinLeft === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
              >
                {fiveMinRunning ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tạm dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tiếp tục</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFiveMinRunning(false);
                  setFiveMinTask(null);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)]"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dừng nghỉ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleOpenRating(fiveMinTask)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-medium text-[var(--accent-text)]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Đã thử xong · Chấm lại mức vui</span>
            </button>
          </div>
        </section>
      )}

      {/* Post-completion Actual Enjoyment & Mastery Rating */}
      {ratingTask && (
        <section className="space-y-5 rounded-3xl border border-[var(--accent-primary)]/45 bg-[var(--bg-surface)] p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                Chấm lại thực tế sau khi làm
              </div>
              <h2 className="mt-1 font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                {ratingTask.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setRatingTask(null)}
              className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs text-[var(--text-secondary)]"
            >
              Đóng
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-primary)]">Mức "Vui" thực tế</span>
                <span className="font-mono-tabular text-lg font-semibold text-[var(--accent-primary)]">
                  {actualEnjoyment}/10
                </span>
              </div>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                Trước khi làm dự đoán: {ratingTask.predictedEnjoyment}/10
              </p>
              <input
                type="range"
                aria-label="Mức vui thực tế"
                min={0}
                max={10}
                step={1}
                value={actualEnjoyment}
                onChange={(e) => setActualEnjoyment(Number(e.target.value))}
                className="mt-3 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
              />
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-primary)]">Mức "Thành tựu" thực tế</span>
                <span className="font-mono-tabular text-lg font-semibold text-[var(--accent-primary)]">
                  {actualMastery}/10
                </span>
              </div>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                Trước khi làm dự đoán: {ratingTask.predictedMastery}/10
              </p>
              <input
                type="range"
                aria-label="Mức thành tựu thực tế"
                min={0}
                max={10}
                step={1}
                value={actualMastery}
                onChange={(e) => setActualMastery(Number(e.target.value))}
                className="mt-3 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleSaveRating()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-6 py-2 text-xs font-medium text-[var(--accent-text)]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Lưu ghi nhận</span>
            </button>
          </div>
        </section>
      )}

      {loading ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
          Đang đọc dữ liệu từ thiết bị...
        </div>
      ) : activeTab === 'weekly' ? (
        <div className="space-y-6">
          {/* Quick Suggestion Pool + Custom Activity Form */}
          <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
            <div>
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Thêm một việc nhỏ (5–15 phút)
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Chọn nhanh từ kho gợi ý hoặc tự viết việc vừa sức, kèm mức dự đoán trước khi làm.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                Kho gợi ý nhẹ nhàng (chạm để điền nhanh)
              </div>
              <div className="flex flex-wrap gap-2">
                {SMALL_ACTIVITY_SUGGESTIONS.map((sug) => (
                  <button
                    key={sug.id}
                    type="button"
                    onClick={() => handlePickSuggestion(sug)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    {sug.title} ({sug.durationMinutes}p)
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={(e) => void handleAddTask(e)} className="space-y-4 border-t border-[var(--border-hairline)] pt-4">
              <div>
                <label htmlFor="ba-title-input" className="block text-xs font-medium text-[var(--text-secondary)]">
                  Tên việc nhỏ
                </label>
                <input
                  id="ba-title-input"
                  type="text"
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Đi bộ quanh sân 10 phút, pha trà ấm, gọi mẹ..."
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="ba-day-select" className="block text-xs font-medium text-[var(--text-secondary)]">
                    Ngày trong tuần
                  </label>
                  <select
                    id="ba-day-select"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value as DayOfWeekKey)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ba-slot-select" className="block text-xs font-medium text-[var(--text-secondary)]">
                    Khung giờ
                  </label>
                  <select
                    id="ba-slot-select"
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value as TimeSlotKey)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    {TIME_SLOTS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ba-duration-select" className="block text-xs font-medium text-[var(--text-secondary)]">
                    Thời lượng dự kiến
                  </label>
                  <select
                    id="ba-duration-select"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value={5}>5 phút</option>
                    <option value={10}>10 phút</option>
                    <option value={15}>15 phút</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Dự đoán mức "Vui" (0–10)</span>
                    <span className="font-mono-tabular font-semibold text-[var(--accent-primary)]">
                      {predictedEnjoyment}/10
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Dự đoán mức vui"
                    min={0}
                    max={10}
                    step={1}
                    value={predictedEnjoyment}
                    onChange={(e) => setPredictedEnjoyment(Number(e.target.value))}
                    className="mt-2 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                  />
                </div>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Dự đoán mức "Thành tựu" (0–10)</span>
                    <span className="font-mono-tabular font-semibold text-[var(--accent-primary)]">
                      {predictedMastery}/10
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Dự đoán mức thành tựu"
                    min={0}
                    max={10}
                    step={1}
                    value={predictedMastery}
                    onChange={(e) => setPredictedMastery(Number(e.target.value))}
                    className="mt-2 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={justFiveMinutesMode}
                    onChange={(e) => setJustFiveMinutesMode(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                  <span>Bật tùy chọn "Chỉ cần bắt đầu 5 phút"</span>
                </label>

                <button
                  type="submit"
                  disabled={!title.trim() || saving}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Thêm vào lịch tuần</span>
                </button>
              </div>

              <SafetyNotice text={title} />
            </form>
          </section>

          {/* Weekly Filter & Tasks List */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Lịch tuần của bạn
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedDay('all')}
                  className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                    selectedDay === 'all'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  Cả tuần
                </button>
                {DAYS_OF_WEEK.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setSelectedDay(d.key)}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                      selectedDay === d.key
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {d.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {visibleTasks.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
                Ngày này chưa có việc nhỏ nào. Bạn có thể nghỉ ngơi hoặc chọn 1 gợi ý 5 phút ở trên nếu thấy phù hợp.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleTasks.map((task) => {
                  const isCompleted = task.status === 'completed';
                  const isSkipped = task.status === 'skipped';

                  return (
                    <article
                      key={task.id}
                      className={`rounded-3xl border p-5 transition-colors ${
                        isCompleted
                          ? 'border-[var(--accent-primary)]/45 bg-[var(--bg-surface)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                            <span className="rounded-lg bg-[var(--bg-canvas)] px-2 py-0.5 font-medium text-[var(--text-secondary)]">
                              {getDayLabel(task.dayOfWeek)} · {getSlotLabel(task.timeSlot)}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono-tabular">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {task.durationMinutes} phút
                            </span>
                            {isCompleted && (
                              <span className="rounded-lg bg-[var(--accent-primary)]/15 px-2 py-0.5 font-medium text-[var(--accent-primary)]">
                                Đã làm
                              </span>
                            )}
                            {isSkipped && (
                              <span className="rounded-lg bg-[var(--bg-canvas)] px-2 py-0.5 text-[var(--text-muted)]">
                                Tạm để sau
                              </span>
                            )}
                          </div>

                          <h3 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                            {task.title}
                          </h3>

                          <div className="flex flex-wrap gap-3 font-mono-tabular text-xs text-[var(--text-secondary)]">
                            <span>
                              Dự đoán: Vui {task.predictedEnjoyment}/10 · Thành tựu {task.predictedMastery}/10
                            </span>
                            {isCompleted && typeof task.actualEnjoyment === 'number' && (
                              <span className="text-[var(--accent-primary)]">
                                Thực tế: Vui {task.actualEnjoyment}/10 · Thành tựu {task.actualMastery}/10
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!isCompleted && (
                            <>
                              {task.justFiveMinutesMode && (
                                <button
                                  type="button"
                                  onClick={() => handleStartFiveMinutes(task)}
                                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                                >
                                  <Timer className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                                  <span>Bắt đầu 5 phút</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleOpenRating(task)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Đã làm xong</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleMoveToNextDay(task)}
                                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              >
                                Dời sang hôm sau
                              </button>
                              {!isSkipped && (
                                <button
                                  type="button"
                                  onClick={() => void handleGentleSkip(task)}
                                  className="min-h-[44px] rounded-xl px-3 py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                >
                                  Bỏ qua nhẹ
                                </button>
                              )}
                            </>
                          )}
                          <button
                            type="button"
                            aria-label={`Xóa việc ${task.title}`}
                            onClick={() => setTaskToDelete(task)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* DESCRIPTIVE INSIGHTS: WHICH ACTIVITIES LIFT MOOD */
        <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
          <div className="flex items-center gap-2 text-[var(--accent-primary)]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Những việc thường mang lại cảm giác dễ chịu hơn cho bạn
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Tổng hợp mô tả dựa trên mức "Vui" và "Thành tựu" thực tế bạn tự chấm sau khi làm, không đánh giá đúng sai.
          </p>

          {moodBoostInsights.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-secondary)]">
              Chưa có việc nào được chấm điểm thực tế. Khi bạn làm xong một việc nhỏ và chấm lại mức Vui / Thành tựu, bảng tổng hợp sẽ hiện tại đây.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {moodBoostInsights.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium text-[var(--text-primary)]">{item.title}</h3>
                    <span className="font-mono-tabular shrink-0 text-xs text-[var(--text-muted)]">
                      {item.count} lần
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-3 font-mono-tabular text-xs">
                    <span className="text-[var(--accent-primary)]">
                      Vui thực tế: {item.avgActualEnjoyment}/10
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      Thành tựu: {item.avgActualMastery}/10
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                    {item.enjoymentLift > 0
                      ? `Vui thực tế cao hơn dự đoán ban đầu +${item.enjoymentLift} điểm.`
                      : item.enjoymentLift === 0
                        ? 'Khớp với mức dự đoán ban đầu của bạn.'
                        : 'Cảm nhận thực tế thấp hơn dự đoán một chút — vẫn rất giá trị để hiểu nhịp của mình.'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Xóa việc này khỏi lịch?"
        description="Bản ghi sẽ được xóa khỏi thiết bị của bạn."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setTaskToDelete(null)}
      />

      <TherapyDisclaimer />
    </div>
  );
};
