import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  Eye,
  HeartHandshake,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import { HOTLINES, SAFETY_NOTICE_COPY } from '../../../config/safetyConfig.ts';
import { useMindfulnessBellDeferral } from '../../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../../hooks/usePreferences.tsx';
import {
  getSafetyPlan,
  hasSafetyPlanReminderBeenShown,
  isSafetyPlanNonEmpty,
  listStabilizeSessions,
  markSafetyPlanReminderShown,
  saveStabilizeSession,
} from '../../../services/storage/therapyStorage.ts';
import type {
  StabilizeExerciseMeta,
  StabilizeSessionEntry,
} from '../../../types/selfCare.ts';
import {
  getSuggestedExercises,
  STABILIZE_EXERCISES,
} from './stabilizeData.ts';
import { StabilizeExerciseRunner } from './StabilizeExercises.tsx';
import { StabilizeEfficacyView } from './StabilizeEfficacyView.tsx';

type ActiveTab = 'exercises' | 'efficacy';
type RunnerStage = 'list' | 'before_rating' | 'running' | 'after_rating' | 'saved';

export const StabilizeNowPage: React.FC = () => {
  useMindfulnessBellDeferral('stabilize-now', true);
  const { preferences } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: ActiveTab = searchParams.get('tab') === 'efficacy' ? 'efficacy' : 'exercises';

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [minimalText, setMinimalText] = useState(false);
  const [distressNow, setDistressNow] = useState<number>(6);
  const [chimeEnabled, setChimeEnabled] = useState(false);
  const [vibrateEnabled, setVibrateEnabled] = useState(false);

  // Exercise runner state
  const [stage, setStage] = useState<RunnerStage>('list');
  const [activeExercise, setActiveExercise] = useState<StabilizeExerciseMeta | null>(null);
  const [beforeScore, setBeforeScore] = useState<number>(6);
  const [afterScore, setAfterScore] = useState<number>(4);
  const [elapsedDuration, setElapsedDuration] = useState<number>(0);
  const [savingSession, setSavingSession] = useState(false);

  // Stored sessions & once-only safety plan gentle reminder
  const [sessions, setSessions] = useState<StabilizeSessionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSafetyPlanGentleReminder, setShowSafetyPlanGentleReminder] = useState(false);

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, safetyPlan] = await Promise.all([listStabilizeSessions(), getSafetyPlan()]);
      setSessions(rows);
      if (!isSafetyPlanNonEmpty(safetyPlan) && !hasSafetyPlanReminderBeenShown()) {
        setShowSafetyPlanGentleReminder(true);
        markSafetyPlanReminderShown();
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    const param = searchParams.get('tab');
    if (param === 'efficacy') {
      setActiveTab('efficacy');
    }
    const exerciseParam = searchParams.get('exercise');
    if (exerciseParam) {
      const matched = STABILIZE_EXERCISES.find((ex) => ex.id === exerciseParam);
      if (matched) {
        setActiveExercise(matched);
        setStage('before_rating');
      }
    }
  }, [searchParams]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'efficacy' ? { tab: 'efficacy' } : {});
  };

  const suggestedIds = useMemo(() => getSuggestedExercises(distressNow), [distressNow]);
  const suggestedExercises = useMemo(
    () =>
      suggestedIds
        .map((id) => STABILIZE_EXERCISES.find((ex) => ex.id === id))
        .filter((ex): ex is StabilizeExerciseMeta => Boolean(ex)),
    [suggestedIds]
  );

  const handleSelectExercise = (ex: StabilizeExerciseMeta) => {
    setActiveExercise(ex);
    setBeforeScore(distressNow);
    setAfterScore(Math.max(0, distressNow - 1));
    setStage('before_rating');
  };

  const handleStartExercise = () => {
    setStage('running');
  };

  const handleStopToList = () => {
    setStage('list');
    setActiveExercise(null);
  };

  const handleExerciseComplete = (durationSeconds: number) => {
    setElapsedDuration(durationSeconds);
    setStage('after_rating');
  };

  const handleSaveResult = async () => {
    if (!activeExercise || savingSession) return;
    setSavingSession(true);
    try {
      const saved = await saveStabilizeSession({
        exerciseId: activeExercise.id,
        exerciseTitle: activeExercise.title,
        durationSeconds: elapsedDuration,
        distressBefore: beforeScore,
        distressAfter: afterScore,
      });
      setSessions((prev) => [saved, ...prev]);
      setDistressNow(afterScore);
      setStage('saved');
    } finally {
      setSavingSession(false);
    }
  };

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      {/* Top Bar: Breadcrumb + Minimal-Text Toggle + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/companion"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Đồng hành</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/care/safety-plan"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Hộp đồ cứu hộ</span>
          </Link>

          <button
            type="button"
            aria-pressed={minimalText}
            onClick={() => setMinimalText((m) => !m)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              minimalText
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{minimalText ? 'Ít chữ: Đang bật' : 'Chế độ ít chữ'}</span>
          </button>

          <div
            role="tablist"
            aria-label="Chọn Ổn định ngay hoặc Hiệu quả"
            className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'exercises'}
              onClick={() => switchTab('exercises')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
                activeTab === 'exercises'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ổn định ngay</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'efficacy'}
              onClick={() => switchTab('efficacy')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
                activeTab === 'efficacy'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hiệu quả</span>
            </button>
          </div>
        </div>
      </div>

      <header>
        <h1
          className={`font-serif-zen font-medium text-[var(--text-primary)] ${
            minimalText ? 'text-4xl sm:text-5xl' : 'text-4xl'
          }`}
        >
          {activeTab === 'exercises' ? 'Ổn định ngay' : 'Hiệu quả bài tập'}
        </h1>
        <p
          className={`mt-1.5 text-[var(--text-secondary)] ${
            minimalText ? 'text-lg' : 'text-sm'
          }`}
        >
          {activeTab === 'exercises'
            ? minimalText
              ? 'Thở chậm một chút. Bạn đang ở đây, lúc này.'
              : 'Những bài tập ngắn giúp cơ thể và tâm trí lắng dịu từng bước một. Luôn có thể dừng hoặc bỏ qua bất kỳ lúc nào.'
            : 'Quan sát xem bài tập nào thường giúp bạn dịu lại hơn qua các lần tự thực hành.'}
        </p>
      </header>

      {showSafetyPlanGentleReminder && !minimalText && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          <span>
            Gợi ý nhẹ (chỉ hiện một lần): Khi có lúc bình tĩnh hơn, bạn có thể soạn sẵn{' '}
            <strong className="text-[var(--text-primary)]">Hộp đồ cứu hộ cá nhân</strong> để mở nhanh lúc cần.
          </span>
          <div className="flex items-center gap-2">
            <Link
              to="/care/safety-plan"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] px-3 py-1.5 font-medium text-[var(--accent-primary)]"
            >
              Xem hộp cứu hộ
            </Link>
            <button
              type="button"
              onClick={() => setShowSafetyPlanGentleReminder(false)}
              className="inline-flex min-h-[40px] items-center rounded-xl px-2.5 py-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Ẩn
            </button>
          </div>
        </div>
      )}

      {activeTab === 'exercises' ? (
        stage === 'list' ? (
          <div className="space-y-8">
            {/* Quick 0-10 Distress Check + 2-3 Suggested Exercises */}
            <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="stabilize-distress-slider"
                  className={`font-serif-zen font-medium text-[var(--text-primary)] ${
                    minimalText ? 'text-2xl sm:text-3xl' : 'text-2xl'
                  }`}
                >
                  {minimalText ? 'Mức khó chịu lúc này?' : 'Mức khó chịu hiện tại của bạn khoảng bao nhiêu?'}
                </label>
                <span className="font-mono-tabular text-3xl font-semibold text-[var(--accent-primary)]">
                  {distressNow}/10
                </span>
              </div>

              <input
                id="stabilize-distress-slider"
                type="range"
                min={0}
                max={10}
                step={1}
                value={distressNow}
                onChange={(e) => setDistressNow(Number(e.target.value))}
                className="h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
              />
              <div className="flex justify-between font-mono-tabular text-xs text-[var(--text-muted)]">
                <span>0 · Êm dịu</span>
                <span>5 · Khó chịu vừa</span>
                <span>10 · Rất quá tải</span>
              </div>

              <div className="border-t border-[var(--border-hairline)] pt-5">
                <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--accent-primary)]">
                  Gợi ý phù hợp lúc này (2–3 bài)
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {suggestedExercises.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleSelectExercise(ex)}
                      className="flex min-h-[88px] flex-col justify-between rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] p-4 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
                    >
                      <div>
                        <div className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                          {minimalText ? ex.shortTitle : ex.title}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {ex.shortDescription}
                        </p>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)]">
                        <span>Bắt đầu ({ex.durationHint})</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Full 5 Exercises Grid */}
            <section className="space-y-4">
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Tất cả 5 bài tập ổn định
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {STABILIZE_EXERCISES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => handleSelectExercise(ex)}
                    className="flex min-h-[120px] flex-col justify-between rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="rounded-lg bg-[var(--accent-primary)]/12 px-2.5 py-1 font-medium text-[var(--accent-primary)]">
                          {ex.approach}
                        </span>
                        <span className="font-mono-tabular text-[var(--text-muted)]">
                          {ex.durationHint}
                        </span>
                      </div>
                      <h3 className="mt-3 font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                        {minimalText ? ex.shortTitle : ex.title}
                      </h3>
                      <p
                        className={`mt-1.5 leading-relaxed text-[var(--text-secondary)] ${
                          minimalText ? 'text-base' : 'text-sm'
                        }`}
                      >
                        {minimalText ? ex.shortDescription : ex.description}
                      </p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)]">
                      <span>Mở bài tập</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : stage === 'before_rating' && activeExercise ? (
          <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-xs text-[var(--accent-primary)]">
                Bước chuẩn bị · Trước khi tập
              </span>
              <button
                type="button"
                onClick={handleStopToList}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Dừng
              </button>
            </div>

            <div>
              <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
                {minimalText ? activeExercise.shortTitle : activeExercise.title}
              </h2>
              <p className={`mt-2 text-[var(--text-secondary)] ${minimalText ? 'text-lg' : 'text-sm'}`}>
                {minimalText
                  ? 'Mức khó chịu TRƯỚC khi tập (0–10):'
                  : 'Ghi nhanh mức khó chịu trước khi bắt đầu để bạn có thể so sánh nhẹ nhàng sau khi tập xong.'}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
              <div className="font-mono-tabular text-4xl font-semibold text-[var(--accent-primary)]">
                {beforeScore} / 10
              </div>
              <input
                type="range"
                aria-label="Mức khó chịu trước khi tập"
                min={0}
                max={10}
                step={1}
                value={beforeScore}
                onChange={(e) => setBeforeScore(Number(e.target.value))}
                className="mt-4 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleStartExercise}
                className="min-h-[44px] rounded-xl px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Bỏ qua đánh giá
              </button>
              <button
                type="button"
                onClick={handleStartExercise}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <span>Bắt đầu bài tập</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : stage === 'running' && activeExercise ? (
          <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <StabilizeExerciseRunner
              exerciseId={activeExercise.id}
              minimalText={minimalText}
              prefersReduced={prefersReduced}
              chimeEnabled={chimeEnabled}
              vibrateEnabled={vibrateEnabled}
              onToggleChime={() => setChimeEnabled((v) => !v)}
              onToggleVibrate={() => setVibrateEnabled((v) => !v)}
              onStop={handleStopToList}
              onComplete={handleExerciseComplete}
            />
          </section>
        ) : stage === 'after_rating' && activeExercise ? (
          <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-xs text-[var(--accent-primary)]">
                Sau khi tập · {activeExercise.shortTitle}
              </span>
              <button
                type="button"
                onClick={handleStopToList}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Dừng
              </button>
            </div>

            <div>
              <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
                {minimalText ? 'Mức khó chịu SAU khi tập?' : 'Lúc này mức khó chịu của bạn khoảng bao nhiêu?'}
              </h2>
              {!minimalText && (
                <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                  Không sao cả nếu mức độ chưa giảm ngay — mỗi lần dừng lại lắng nghe đều có ý nghĩa.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
              <div className="font-mono-tabular text-4xl font-semibold text-[var(--accent-primary)]">
                {afterScore} / 10
              </div>
              <input
                type="range"
                aria-label="Mức khó chịu sau khi tập"
                min={0}
                max={10}
                step={1}
                value={afterScore}
                onChange={(e) => setAfterScore(Number(e.target.value))}
                className="mt-4 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
              />
              <p className="mt-2 font-mono-tabular text-xs text-[var(--text-muted)]">
                Trước khi tập: {beforeScore}/10
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleStopToList}
                className="min-h-[44px] rounded-xl px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Bỏ qua không lưu
              </button>
              <button
                type="button"
                disabled={savingSession}
                onClick={() => void handleSaveResult()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{savingSession ? 'Đang lưu...' : 'Lưu vào thiết bị'}</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <Check className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
              Đã lưu buổi tập trên thiết bị
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {afterScore < beforeScore
                ? `Mức khó chịu đã ghi nhận thay đổi từ ${beforeScore}/10 xuống ${afterScore}/10. Hãy cho mình thêm vài nhịp nghỉ nhẹ nhàng nhé.`
                : `Bạn đã dành thời gian chăm sóc mình (${beforeScore}/10 → ${afterScore}/10). Nếu vẫn thấy nặng lòng, bạn có thể thử thêm một bài khác hoặc liên hệ người thân tin cậy.`}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setStage('list');
                  switchTab('efficacy');
                }}
                className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Xem trang Hiệu quả
              </button>
              <button
                type="button"
                onClick={handleStopToList}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)]"
              >
                Quay lại Ổn định ngay
              </button>
            </div>
          </section>
        )
      ) : loading ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
          Đang đọc dữ liệu từ thiết bị...
        </div>
      ) : (
        <StabilizeEfficacyView
          sessions={sessions}
          onSessionsChange={setSessions}
          onStartExercise={() => {
            setStage('list');
            switchTab('exercises');
          }}
        />
      )}

      {/* Always show HOTLINES at bottom of Stabilize Now */}
      <section
        aria-labelledby="stabilize-hotlines-heading"
        className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
      >
        <div className="flex items-center gap-2 text-[var(--accent-primary)]">
          <HeartHandshake className="h-5 w-5" aria-hidden="true" />
          <h2
            id="stabilize-hotlines-heading"
            className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]"
          >
            Khi bạn cần kết nối với một người thật
          </h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          Nếu các bài tự xoa dịu chưa đủ, xin hãy nhắn hoặc gọi cho một người thân tin cậy, chuyên gia hoặc các kênh hỗ trợ bên dưới.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {HOTLINES.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{item.name}</span>
              </div>
              <div className="mt-1 font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
                {item.phone}
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{item.description}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-[var(--text-muted)]">
          {SAFETY_NOTICE_COPY.unverifiedHint}
        </p>
      </section>

      <TherapyDisclaimer />
    </div>
  );
};
