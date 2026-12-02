import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  Minus,
  Plus,
  Sparkles,
  Square,
} from 'lucide-react';
import { GardenIcon } from '../../components/artwork/index.ts';
import { SafetyNotice, TherapyDisclaimer } from '../../components/safety/SafetyNotice.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  consumeContinuitySection,
  useSaveContinuitySnapshot,
  writeContinuitySection,
} from '../../services/app/activityContinuityService.ts';
import {
  addCustomContextTag,
  listCustomContextTags,
  listEmotionCheckIns,
  saveEmotionCheckIn,
} from '../../services/storage/therapyStorage.ts';
import type {
  CheckInMode,
  EmotionCheckInEntry,
  VedanaId,
} from '../../types/selfCare.ts';
import {
  CHECKIN_WARM_ACKNOWLEDGMENTS,
  DEFAULT_CONTEXT_TAGS,
  getExistingToolSuggestions,
  getIntensityDescription,
  SLEEP_QUALITY_LABELS,
} from './careToolsData.ts';
import { CheckInTrendsView } from './CheckInTrendsView.tsx';
import { EmotionSelectorPanel } from './EmotionSelectorPanel.tsx';
import {
  formatEntryPrimarySummary,
  getBodySensationLabel,
  getEmotionLabel,
  getVedanaInfo,
  isPracticeStateId,
  loadCheckInMode,
  saveCheckInMode,
} from './emotionCatalog.ts';
import {
  buildLegacyArraysFromStep1,
  buildStep1ResultPayload,
  clearStep1Draft,
  createInitialStep1Draft,
  formatStep1ChipText,
  loadStep1Draft,
  saveStep1Draft,
  type Step1DraftState,
} from './step1DeckEngine.ts';

type ActiveTab = 'checkin' | 'trends';
const TOTAL_STEPS = 5;

interface QuickCheckInLocationState {
  prefillEmotions?: string[];
  prefillPracticeIds?: string[];
  prefillBodySensations?: string[];
  prefillVedana?: VedanaId;
  prefillUnderneathFamilyId?: string;
  prefillIntensity?: number;
  prefillNote?: string;
}

export const QuickCheckInPage: React.FC = () => {
  const { preferences } = usePreferences();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as QuickCheckInLocationState | null) ?? null;
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: ActiveTab = searchParams.get('tab') === 'trends' ? 'trends' : 'checkin';

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const restoredCheckInRef = useRef(consumeContinuitySection('checkIn'));
  const restoredCheckIn = restoredCheckInRef.current;

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    () => restoredCheckIn?.activeTab ?? initialTab
  );
  const [mode, setMode] = useState<CheckInMode>(() => loadCheckInMode());
  const hasPrefilledPrimary =
    (Array.isArray(locationState?.prefillEmotions) && locationState.prefillEmotions.length > 0) ||
    (Array.isArray(locationState?.prefillPracticeIds) && locationState.prefillPracticeIds.length > 0);
  const [step, setStep] = useState<number>(() =>
    typeof restoredCheckIn?.step === 'number'
      ? restoredCheckIn.step
      : hasPrefilledPrimary
        ? 3
        : 1
  );
  const [completedEntry, setCompletedEntry] = useState<EmotionCheckInEntry | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  // Step 1 draft state (persisted in sessionStorage across step/route changes)
  const [step1Draft, setStep1Draft] = useState<Step1DraftState>(() => {
    if (hasPrefilledPrimary) {
      const preEmotions = Array.isArray(locationState?.prefillEmotions)
        ? locationState.prefillEmotions.filter((id) => !isPracticeStateId(id)).slice(0, 3)
        : [];
      const prePractice = Array.isArray(locationState?.prefillPracticeIds)
        ? locationState.prefillPracticeIds.filter((id) => isPracticeStateId(id)).slice(0, 3)
        : [];
      const preBody = Array.isArray(locationState?.prefillBodySensations)
        ? locationState.prefillBodySensations.slice(0, 3)
        : [];
      return createInitialStep1Draft(preEmotions, prePractice, preBody);
    }
    return loadStep1Draft() ?? createInitialStep1Draft();
  });

  const [vedana, setVedana] = useState<VedanaId | undefined>(
    () => (restoredCheckIn?.vedana as VedanaId | undefined) ?? locationState?.prefillVedana
  );

  const [underneathFamilyId, setUnderneathFamilyId] = useState<string | undefined>(
    () => restoredCheckIn?.underneathFamilyId ?? locationState?.prefillUnderneathFamilyId
  );

  // Step 2-5 fields
  const [intensity, setIntensity] = useState<number>(() =>
    typeof restoredCheckIn?.intensity === 'number'
      ? restoredCheckIn.intensity
      : typeof locationState?.prefillIntensity === 'number'
        ? Math.max(0, Math.min(10, Math.round(locationState.prefillIntensity)))
        : 5
  );
  const [contexts, setContexts] = useState<string[]>(() => restoredCheckIn?.contexts ?? []);
  const [customContextInput, setCustomContextInput] = useState('');
  const [customContexts, setCustomContexts] = useState<string[]>([]);
  const [sleepHours, setSleepHours] = useState<number>(() => restoredCheckIn?.sleepHours ?? 7);
  const [sleepQuality, setSleepQuality] = useState<number>(() => restoredCheckIn?.sleepQuality ?? 3);
  const [note, setNote] = useState(() =>
    typeof restoredCheckIn?.note === 'string'
      ? restoredCheckIn.note
      : typeof locationState?.prefillNote === 'string'
        ? locationState.prefillNote
        : ''
  );
  const [saving, setSaving] = useState(false);

  useSaveContinuitySnapshot(() => {
    if (completedEntry) return;
    saveStep1Draft(step1Draft);
    writeContinuitySection('checkIn', {
      activeTab,
      step,
      vedana,
      underneathFamilyId,
      intensity,
      contexts,
      sleepHours,
      sleepQuality,
      note,
    });
  });

  // Stored list
  const [entries, setEntries] = useState<EmotionCheckInEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, savedTags] = await Promise.all([
        listEmotionCheckIns(),
        listCustomContextTags(),
      ]);
      setEntries(rows);
      setCustomContexts(savedTags);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'trends') {
      setActiveTab('trends');
    }
  }, [searchParams]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'trends' ? { tab: 'trends' } : {});
  };

  const handleModeChange = (nextMode: CheckInMode) => {
    setMode(nextMode);
    saveCheckInMode(nextMode);
  };

  useEffect(() => {
    if (!completedEntry) {
      saveStep1Draft(step1Draft);
    }
  }, [completedEntry, step1Draft]);

  const allContexts = useMemo(
    () => Array.from(new Set([...DEFAULT_CONTEXT_TAGS, ...customContexts])),
    [customContexts]
  );

  const step1Payload = useMemo(
    () =>
      buildStep1ResultPayload(
        step1Draft.chuaGoiTen,
        step1Draft.danhSach,
        step1Draft.bodySensationIds
      ),
    [step1Draft.chuaGoiTen, step1Draft.danhSach, step1Draft.bodySensationIds]
  );

  const legacyStep1 = useMemo(
    () =>
      buildLegacyArraysFromStep1(
        step1Draft.chuaGoiTen,
        step1Draft.danhSach,
        step1Draft.bodySensationIds
      ),
    [step1Draft.chuaGoiTen, step1Draft.danhSach, step1Draft.bodySensationIds]
  );

  const canContinueStep1 = step1Payload.chuaGoiTen || step1Payload.danhSach.length > 0;

  const handleToggleContext = (tag: string) => {
    setContexts((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomContext = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customContextInput.trim();
    if (!clean) return;
    await addCustomContextTag(clean);
    setCustomContexts((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setContexts((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setCustomContextInput('');
  };

  const resetWizard = () => {
    clearStep1Draft();
    setStep(1);
    setStep1Draft(createInitialStep1Draft());
    setVedana(undefined);
    setUnderneathFamilyId(undefined);
    setIntensity(5);
    setContexts([]);
    setSleepHours(7);
    setSleepQuality(3);
    setNote('');
    setCompletedEntry(null);
    setResetSignal((n) => n + 1);
  };

  const handleSaveCheckIn = async (skipNote = false) => {
    if (!canContinueStep1 || saving) return;
    setSaving(true);
    try {
      const saved = await saveEmotionCheckIn({
        emotions: legacyStep1.emotions,
        intensity,
        contexts,
        sleepHours,
        sleepQuality,
        note: skipNote ? '' : note,
        mode,
        practice: legacyStep1.practice.length > 0 ? legacyStep1.practice : undefined,
        vedana: mode === 'practitioner' ? vedana : undefined,
        bodySensations:
          legacyStep1.bodySensations.length > 0 ? legacyStep1.bodySensations : undefined,
        underneath:
          mode !== 'simple' && underneathFamilyId
            ? { familyId: underneathFamilyId }
            : undefined,
        chuaGoiTen: step1Payload.chuaGoiTen,
        step1Selections:
          step1Payload.danhSach.length > 0 ? step1Payload.danhSach : undefined,
        camGiacCoThe:
          step1Payload.camGiacCoThe.length > 0 ? step1Payload.camGiacCoThe : undefined,
      });
      clearStep1Draft();
      setEntries((prev) => [saved, ...prev]);
      setCompletedEntry(saved);
    } finally {
      setSaving(false);
    }
  };

  const handleSkipStep = () => {
    if (step === 1) {
      navigate('/care');
      return;
    }
    if (step < TOTAL_STEPS) {
      setStep((prev) => prev + 1);
      return;
    }
    void handleSaveCheckIn(true);
  };

  const progressPercent = Math.round((step / TOTAL_STEPS) * 100);

  const acknowledgment = useMemo(() => {
    if (!completedEntry) return '';
    return CHECKIN_WARM_ACKNOWLEDGMENTS[
      completedEntry.timestamp % CHECKIN_WARM_ACKNOWLEDGMENTS.length
    ];
  }, [completedEntry]);

  const suggestedTools = useMemo(() => {
    if (!completedEntry) return [];
    const combinedIds = [
      ...completedEntry.emotions,
      ...(completedEntry.practice ?? []).map((p) => p.id),
    ];
    return getExistingToolSuggestions(combinedIds, completedEntry.intensity);
  }, [completedEntry]);

  return (
    <div className="animate-view-enter mx-auto max-w-[960px] space-y-6">
      {/* Top Breadcrumb + Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/care"
          className="zen-btn-link px-2 py-1 text-sm text-ink-soft hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <GardenIcon className="h-3.5 w-3.5 shrink-0 text-sage-deep" />
          <span>Vườn Tâm</span>
        </Link>

        <div
          role="tablist"
          aria-label="Chế độ Check-in và Xu hướng"
          className="zen-btn-glass inline-flex p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'checkin'}
            onClick={() => switchTab('checkin')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-all ${
              activeTab === 'checkin'
                ? 'zen-btn-glass-active'
                : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Check-in 30 giây</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'trends'}
            onClick={() => switchTab('trends')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-all ${
              activeTab === 'trends'
                ? 'zen-btn-glass-active'
                : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Xu hướng & Lịch sử</span>
          </button>
        </div>
      </div>

      <header>
        <h1 className="font-serif-zen text-4xl font-medium text-ink">
          {activeTab === 'checkin' ? 'Check-in cảm xúc 30 giây' : 'Xu hướng cảm xúc & Giấc ngủ'}
        </h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          {activeTab === 'checkin'
            ? 'Ghi lại cảm xúc hiện tại theo nhịp riêng của bạn. Mọi dữ liệu chỉ lưu trên thiết bị này.'
            : 'Quan sát lại nhịp cảm xúc, bối cảnh và giấc ngủ bạn đã ghi nhận — không chấm điểm, không phán xét.'}
        </p>
      </header>

      {activeTab === 'checkin' ? (
        completedEntry ? (
          <section className="zen-card space-y-6 p-6 sm:p-8">
            <div className="space-y-2">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-mist text-sage-deep">
                <Check className="h-5 w-5 text-leaf" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h2 className="font-serif-zen text-3xl font-medium text-ink">
                Đã ghi nhận vào thiết bị
              </h2>
              <p className="text-base leading-relaxed text-ink-soft">
                {acknowledgment}
              </p>
              <div className="space-y-1 text-xs text-ink-faint">
                <p>
                  Vừa lưu:{' '}
                  {completedEntry.step1Selections && completedEntry.step1Selections.length > 0
                    ? completedEntry.step1Selections.map(formatStep1ChipText).join(', ')
                    : formatEntryPrimarySummary(completedEntry, ', ')}{' '}
                  · Cường độ {completedEntry.intensity}/10 · Ngủ {completedEntry.sleepHours}h (chất
                  lượng {completedEntry.sleepQuality}/5)
                </p>
                {completedEntry.vedana && (
                  <p>
                    Cảm thọ chung: {getVedanaInfo(completedEntry.vedana)?.label} (
                    {getVedanaInfo(completedEntry.vedana)?.sub})
                  </p>
                )}
                {completedEntry.camGiacCoThe && completedEntry.camGiacCoThe.length > 0 ? (
                  <p>Cảm giác cơ thể: {completedEntry.camGiacCoThe.join(', ')}</p>
                ) : (
                  completedEntry.bodySensations &&
                  completedEntry.bodySensations.length > 0 && (
                    <p>
                      Cảm giác nơi thân:{' '}
                      {completedEntry.bodySensations.map(getBodySensationLabel).join(', ')}
                    </p>
                  )
                )}
                {completedEntry.underneath?.familyId && (
                  <p>Bên dưới: {getEmotionLabel(completedEntry.underneath.familyId)}</p>
                )}
              </div>
            </div>

            <SafetyNotice text={completedEntry.note ?? ''} />

            <div className="space-y-3 border-t border-hairline pt-5">
              <h3 className="zen-label">
                Nếu bạn muốn làm gì đó dịu nhẹ ngay bây giờ
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {suggestedTools.map((tool) => (
                  <Link
                    key={tool.to}
                    to={tool.to}
                    className="zen-card-sm zen-card-interactive group flex flex-col justify-between bg-paper p-4"
                  >
                    <div>
                      <div className="font-serif-zen text-xl font-medium text-ink">
                        {tool.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                        {tool.description}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-sage-deep">
                      <span>{tool.actionLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => switchTab('trends')}
                className="zen-btn-primary text-sm"
              >
                Xem xu hướng & lịch sử
              </button>
              <button
                type="button"
                onClick={resetWizard}
                className="zen-btn-secondary text-sm"
              >
                Check-in lượt khác
              </button>
              <button
                type="button"
                onClick={() => navigate('/care')}
                className="zen-btn-link text-sm text-ink-soft hover:text-ink"
              >
                <GardenIcon className="h-3.5 w-3.5 shrink-0 text-sage-deep" />
                <span>Về Vườn Tâm</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="zen-card space-y-6 p-4 sm:p-7 lg:p-8">
            {/* Progress Bar + Always-visible Stop button */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-medium text-sage-deep">
                  Bước {step} / {TOTAL_STEPS}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/care')}
                  className="zen-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs"
                >
                  <Square className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Dừng</span>
                </button>
              </div>
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-sand/40"
                role="progressbar"
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={TOTAL_STEPS}
              >
                <div
                  className={`h-full rounded-full bg-btn-primary ${
                    prefersReduced ? '' : 'transition-all duration-300'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Step 1: Tinder Swipe Cards + 3 Modes + Body Sensations */}
            {step === 1 && (
              <EmotionSelectorPanel
                mode={mode}
                onModeChange={handleModeChange}
                draft={step1Draft}
                onDraftChange={setStep1Draft}
                title="Lúc này bên trong bạn có những cảm xúc nào?"
                subtitle="Chọn tối đa 3 mục gần nhất với bạn lúc này"
                resetSignal={resetSignal}
                onContinueStep={() => setStep(2)}
                onSkipStep={handleSkipStep}
                canContinue={canContinueStep1}
              />
            )}

            {/* Step 2: Intensity 0-10 */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-ink sm:text-3xl">
                    Cường độ cảm xúc lúc này khoảng bao nhiêu?
                  </h2>
                  <p className="mt-1 text-xs text-ink-soft">
                    Kéo thanh trượt từ 0 (rất êm dịu) đến 10 (rất mạnh mẽ).
                  </p>
                </div>

                <div className="zen-card-sm bg-paper p-6 text-center">
                  <div className="font-mono-tabular text-5xl font-semibold text-sage-deep">
                    {intensity}
                    <span className="text-xl font-normal text-ink-faint"> / 10</span>
                  </div>
                  <p className="mt-2 text-sm text-ink-soft">
                    {getIntensityDescription(intensity)}
                  </p>

                  <label htmlFor="quick-checkin-intensity" className="sr-only">
                    Cường độ cảm xúc từ 0 đến 10
                  </label>
                  <input
                    id="quick-checkin-intensity"
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={intensity}
                    onChange={(e) => setIntensity(Number(e.target.value))}
                    className="zen-slider mt-6 h-11 w-full cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between font-mono-tabular text-xs text-ink-faint">
                    <span>0</span>
                    <span>5</span>
                    <span>10</span>
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Context tags + Custom tag */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-ink sm:text-3xl">
                    Điều gì đang đi cùng cảm xúc này?
                  </h2>
                  <p className="mt-1 text-xs text-ink-soft">
                    Bạn có thể chọn nhiều thẻ bối cảnh hoặc thêm thẻ riêng của mình.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {allContexts.map((tag) => {
                    const active = contexts.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleToggleContext(tag)}
                        className={`min-h-[44px] px-4 py-2 text-sm font-medium ${
                          active ? 'zen-btn-glass-active' : 'zen-btn-glass'
                        }`}
                      >
                        {active && (
                          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
                        )}
                        <span>{tag}</span>
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={(e) => void handleAddCustomContext(e)} className="flex flex-wrap gap-2">
                  <label htmlFor="custom-context-input" className="sr-only">
                    Thêm thẻ bối cảnh riêng
                  </label>
                  <input
                    id="custom-context-input"
                    type="text"
                    maxLength={40}
                    value={customContextInput}
                    onChange={(e) => setCustomContextInput(e.target.value)}
                    placeholder="Thêm thẻ bối cảnh riêng (ví dụ: Chăm con, Thời tiết...)"
                    className="zen-input flex-1 bg-paper px-4 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!customContextInput.trim()}
                    className="zen-btn-secondary px-4 py-2 text-xs disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    <span>Thêm thẻ</span>
                  </button>
                </form>
              </div>
            )}

            {/* Step 4: Last night's sleep */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-ink sm:text-3xl">
                    Giấc ngủ đêm qua của bạn thế nào?
                  </h2>
                  <p className="mt-1 text-xs text-ink-soft">
                    Ước tính số giờ ngủ và cảm nhận chung khi thức dậy.
                  </p>
                </div>

                <div className="zen-card-sm space-y-5 bg-paper p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-ink">
                        Số giờ ngủ ước tính
                      </span>
                      <span className="font-mono-tabular text-2xl font-semibold text-sage-deep">
                        {sleepHours} giờ
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSleepHours((h) => Math.max(0, h - 0.5))}
                        aria-label="Giảm 0.5 giờ ngủ"
                        className="zen-btn-secondary min-w-[44px] px-0"
                      >
                        <Minus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <input
                        type="range"
                        aria-label="Số giờ ngủ đêm qua"
                        min={0}
                        max={14}
                        step={0.5}
                        value={sleepHours}
                        onChange={(e) => setSleepHours(Number(e.target.value))}
                        className="zen-slider h-11 flex-1 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setSleepHours((h) => Math.min(14, h + 0.5))}
                        aria-label="Tăng 0.5 giờ ngủ"
                        className="zen-btn-secondary min-w-[44px] px-0"
                      >
                        <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-hairline pt-4">
                    <div className="text-sm font-medium text-ink">
                      Chất lượng giấc ngủ (1–5)
                    </div>
                    <div className="mt-3 grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map((q) => {
                        const active = sleepQuality === q;
                        return (
                          <button
                            key={q}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSleepQuality(q)}
                            className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl border p-2 text-center transition-colors ${
                              active
                                ? 'border-sage/50 bg-mist font-medium text-ink'
                                : 'border-hairline bg-surface text-ink hover:bg-mist/50'
                            }`}
                          >
                            <span className="font-mono-tabular text-sm font-semibold">{q}</span>
                            <span className="mt-0.5 text-[10px] leading-tight text-ink-soft">
                              {SLEEP_QUALITY_LABELS[q]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Optional Note + Safety Keyword Check */}
            {step === 5 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-ink sm:text-3xl">
                    Bạn có muốn ghi thêm vài dòng cho riêng mình?
                  </h2>
                  <p className="mt-1 text-xs text-ink-soft">
                    Hoàn toàn không bắt buộc — chỉ lưu trên thiết bị của bạn.
                  </p>
                </div>

                <label htmlFor="quick-checkin-note" className="sr-only">
                  Ghi chú tùy chọn
                </label>
                <textarea
                  id="quick-checkin-note"
                  rows={4}
                  maxLength={600}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Viết vài chữ nếu bạn thấy muốn, hoặc bấm Bỏ qua để lưu ngay..."
                  className="zen-textarea w-full bg-paper p-4 text-sm leading-relaxed"
                />

                <SafetyNotice text={note} />
              </div>
            )}

            {/* Navigation Footer (Always has Skip / Back / Next or Save; Step 1 on Mobile uses EmotionSelectorPanel's sticky bar) */}
            <div
              className={`${
                step === 1 ? 'hidden sm:flex' : 'flex'
              } flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5`}
            >
              <div className="flex items-center gap-2">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.max(1, s - 1))}
                    className="zen-btn-secondary text-sm"
                  >
                    Quay lại
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSkipStep}
                  className="zen-btn-link px-3 py-2 text-sm text-ink-soft hover:text-ink"
                >
                  {step === TOTAL_STEPS ? 'Bỏ qua & Lưu' : 'Bỏ qua'}
                </button>
              </div>

              {step < TOTAL_STEPS ? (
                <button
                  type="button"
                  disabled={step === 1 && !canContinueStep1}
                  onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
                  className="zen-btn-primary text-sm disabled:opacity-45"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving || !canContinueStep1}
                  onClick={() => void handleSaveCheckIn(false)}
                  className="zen-btn-primary text-sm disabled:opacity-45"
                >
                  <Check className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{saving ? 'Đang lưu...' : 'Lưu check-in'}</span>
                </button>
              )}
            </div>
          </section>
        )
      ) : loading ? (
        <div className="zen-card p-8 text-sm text-ink-soft">
          Đang đọc dữ liệu từ thiết bị...
        </div>
      ) : (
        <CheckInTrendsView
          entries={entries}
          customContexts={customContexts}
          onEntriesChange={setEntries}
          onStartNewCheckIn={() => {
            resetWizard();
            switchTab('checkin');
          }}
        />
      )}

      <TherapyDisclaimer />
    </div>
  );
};
