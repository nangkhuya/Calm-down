import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { SafetyNotice, TherapyDisclaimer } from '../../components/safety/SafetyNotice.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  addCustomContextTag,
  listCustomContextTags,
  listEmotionCheckIns,
  saveEmotionCheckIn,
} from '../../services/storage/therapyStorage.ts';
import type {
  CheckInMode,
  EmotionCheckInEntry,
  PracticeStateSelection,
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
import { EmotionIcon } from './EmotionIcon.tsx';
import {
  BODY_SENSATIONS,
  CHECKIN_MODES,
  EMOTION_FAMILIES,
  formatEntryPrimarySummary,
  getBodySensationLabel,
  getEmotionFamilyById,
  getEmotionFamilyId,
  getEmotionLabel,
  getPracticeStateInfo,
  getVedanaInfo,
  isPracticeStateId,
  loadCheckInMode,
  PRACTICE_STATES,
  saveCheckInMode,
  UNNAMED_EMOTION,
  VEDANA_OPTIONS,
} from './emotionCatalog.ts';

type ActiveTab = 'checkin' | 'trends';
const TOTAL_STEPS = 5;

interface QuickCheckInLocationState {
  prefillEmotions?: string[];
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
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [mode, setMode] = useState<CheckInMode>(() => loadCheckInMode());
  const [step, setStep] = useState<number>(() =>
    locationState?.prefillEmotions && locationState.prefillEmotions.length > 0 ? 3 : 1
  );
  const [completedEntry, setCompletedEntry] = useState<EmotionCheckInEntry | null>(null);

  // Step 1 fields (Part A + Part B)
  const [emotions, setEmotions] = useState<string[]>(() =>
    Array.isArray(locationState?.prefillEmotions)
      ? locationState.prefillEmotions.filter((id) => !isPracticeStateId(id)).slice(0, 3)
      : []
  );
  const [practiceIds, setPracticeIds] = useState<string[]>([]);
  const [expandedFamilyId, setExpandedFamilyId] = useState<string | null>(null);

  const [bodySensations, setBodySensations] = useState<string[]>([]);
  const [bodySectionOpen, setBodySectionOpen] = useState(false);

  const [vedana, setVedana] = useState<VedanaId | undefined>(undefined);
  const [vedanaSectionOpen, setVedanaSectionOpen] = useState(false);

  const [underneathFamilyId, setUnderneathFamilyId] = useState<string | undefined>(undefined);
  const [underneathSectionOpen, setUnderneathSectionOpen] = useState(false);

  // Step 2-5 fields
  const [intensity, setIntensity] = useState<number>(() =>
    typeof locationState?.prefillIntensity === 'number'
      ? Math.max(0, Math.min(10, Math.round(locationState.prefillIntensity)))
      : 5
  );
  const [contexts, setContexts] = useState<string[]>([]);
  const [customContextInput, setCustomContextInput] = useState('');
  const [customContexts, setCustomContexts] = useState<string[]>([]);
  const [sleepHours, setSleepHours] = useState<number>(7);
  const [sleepQuality, setSleepQuality] = useState<number>(3);
  const [note, setNote] = useState(() =>
    typeof locationState?.prefillNote === 'string' ? locationState.prefillNote : ''
  );
  const [saving, setSaving] = useState(false);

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
    if (nextMode === 'simple') {
      setExpandedFamilyId(null);
    }
  };

  const allContexts = useMemo(
    () => Array.from(new Set([...DEFAULT_CONTEXT_TAGS, ...customContexts])),
    [customContexts]
  );

  const totalSelectedCount = emotions.length + practiceIds.length;
  const hasUnnamed = emotions.includes(UNNAMED_EMOTION.id);

  const handleToggleMainSelection = (id: string) => {
    setEmotions((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length + practiceIds.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleToggleUnnamed = () => {
    if (hasUnnamed) {
      setEmotions((prev) => prev.filter((item) => item !== UNNAMED_EMOTION.id));
      return;
    }
    if (totalSelectedCount >= 3) return;
    setEmotions((prev) => [...prev, UNNAMED_EMOTION.id]);
    setBodySectionOpen(true);
  };

  const handleTogglePracticeState = (id: string) => {
    setPracticeIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (emotions.length + prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleRemoveFromTray = (kind: 'emotion' | 'practice', id: string) => {
    if (kind === 'practice') {
      setPracticeIds((prev) => prev.filter((item) => item !== id));
    } else {
      setEmotions((prev) => prev.filter((item) => item !== id));
    }
  };

  const handleToggleBodySensation = (id: string) => {
    setBodySensations((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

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
    setStep(1);
    setEmotions([]);
    setPracticeIds([]);
    setExpandedFamilyId(null);
    setBodySensations([]);
    setBodySectionOpen(false);
    setVedana(undefined);
    setVedanaSectionOpen(false);
    setUnderneathFamilyId(undefined);
    setUnderneathSectionOpen(false);
    setIntensity(5);
    setContexts([]);
    setSleepHours(7);
    setSleepQuality(3);
    setNote('');
    setCompletedEntry(null);
  };

  const handleSaveCheckIn = async (skipNote = false) => {
    if (totalSelectedCount === 0 || saving) return;
    setSaving(true);
    try {
      const practiceSelections: PracticeStateSelection[] = practiceIds.map((id) => ({
        id,
        group: 'practice',
      }));

      const saved = await saveEmotionCheckIn({
        emotions,
        intensity,
        contexts,
        sleepHours,
        sleepQuality,
        note: skipNote ? '' : note,
        mode,
        practice: practiceSelections.length > 0 ? practiceSelections : undefined,
        vedana: mode === 'practitioner' ? vedana : undefined,
        bodySensations: bodySensations.length > 0 ? bodySensations : undefined,
        underneath:
          mode !== 'simple' && underneathFamilyId
            ? { familyId: underneathFamilyId }
            : undefined,
      });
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

  const expandedFamily = useMemo(
    () => (expandedFamilyId ? getEmotionFamilyById(expandedFamilyId) : undefined),
    [expandedFamilyId]
  );

  const showBodySensationsBlock =
    mode === 'nuanced' || mode === 'practitioner' || hasUnnamed;
  const showVedanaBlock = mode === 'practitioner' && totalSelectedCount >= 1;
  const showUnderneathBlock =
    (mode === 'nuanced' || mode === 'practitioner') && totalSelectedCount >= 1;

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      {/* Top Breadcrumb + Mode Tabs */}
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
          aria-label="Chế độ Check-in và Xu hướng"
          className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'checkin'}
            onClick={() => switchTab('checkin')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'checkin'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Check-in 30 giây</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'trends'}
            onClick={() => switchTab('trends')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'trends'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xu hướng & Lịch sử</span>
          </button>
        </div>
      </div>

      <header>
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          {activeTab === 'checkin' ? 'Check-in cảm xúc 30 giây' : 'Xu hướng cảm xúc & Giấc ngủ'}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          {activeTab === 'checkin'
            ? 'Ghi lại cảm xúc hiện tại theo nhịp riêng của bạn. Mọi dữ liệu chỉ lưu trên thiết bị này.'
            : 'Quan sát lại nhịp cảm xúc, bối cảnh và giấc ngủ bạn đã ghi nhận — không chấm điểm, không phán xét.'}
        </p>
      </header>

      {activeTab === 'checkin' ? (
        completedEntry ? (
          <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="space-y-2">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                <Check className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
                Đã ghi nhận vào thiết bị
              </h2>
              <p className="text-base leading-relaxed text-[var(--text-secondary)]">
                {acknowledgment}
              </p>
              <div className="space-y-1 text-xs text-[var(--text-muted)]">
                <p>
                  Vừa lưu: {formatEntryPrimarySummary(completedEntry, ', ')} · Cường độ{' '}
                  {completedEntry.intensity}/10 · Ngủ {completedEntry.sleepHours}h (chất lượng{' '}
                  {completedEntry.sleepQuality}/5)
                </p>
                {completedEntry.vedana && (
                  <p>
                    Cảm thọ chung: {getVedanaInfo(completedEntry.vedana)?.label} (
                    {getVedanaInfo(completedEntry.vedana)?.sub})
                  </p>
                )}
                {completedEntry.bodySensations && completedEntry.bodySensations.length > 0 && (
                  <p>
                    Cảm giác nơi thân:{' '}
                    {completedEntry.bodySensations.map(getBodySensationLabel).join(', ')}
                  </p>
                )}
                {completedEntry.underneath?.familyId && (
                  <p>Bên dưới: {getEmotionLabel(completedEntry.underneath.familyId)}</p>
                )}
              </div>
            </div>

            <SafetyNotice text={completedEntry.note ?? ''} />

            <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Nếu bạn muốn làm gì đó dịu nhẹ ngay bây giờ
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {suggestedTools.map((tool) => (
                  <Link
                    key={tool.to}
                    to={tool.to}
                    className="group flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <div>
                      <div className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                        {tool.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {tool.description}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)]">
                      <span>{tool.actionLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => switchTab('trends')}
                className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Xem xu hướng & lịch sử
              </button>
              <button
                type="button"
                onClick={resetWizard}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
              >
                Check-in lượt khác
              </button>
              <button
                type="button"
                onClick={() => navigate('/care')}
                className="min-h-[44px] rounded-xl px-4 py-2.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Về Vườn Tâm
              </button>
            </div>
          </section>
        ) : (
          <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            {/* Progress Bar + Always-visible Stop button */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
                  Bước {step} / {TOTAL_STEPS}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/care')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dừng</span>
                </button>
              </div>
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]"
                role="progressbar"
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={TOTAL_STEPS}
              >
                <div
                  className={`h-full bg-[var(--accent-primary)] ${
                    prefersReduced ? '' : 'transition-all duration-300'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Step 1: 3 Modes + 2-tier Emotions + Practice States + Unnamed + Body + Underneath + Vedana */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
                      Lúc này bên trong bạn có những cảm xúc nào?
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Chọn tối đa 3 mục gần nhất với bạn lúc này ({totalSelectedCount}/3).
                    </p>
                  </div>

                  {/* 3-mode selector: Giản dị · Tinh tế · Hành giả */}
                  <div
                    role="group"
                    aria-label="Chế độ chọn cảm xúc"
                    className="inline-flex self-start rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
                  >
                    {CHECKIN_MODES.map((m) => {
                      const active = mode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={active}
                          title={m.description}
                          onClick={() => handleModeChange(m.id)}
                          className={`min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected tray ("Đã chọn") */}
                {totalSelectedCount > 0 && (
                  <div
                    aria-live="polite"
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      Đã chọn ({totalSelectedCount}/3)
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {emotions.map((id) => (
                        <button
                          key={`tray-em-${id}`}
                          type="button"
                          onClick={() => handleRemoveFromTray('emotion', id)}
                          aria-label={`Bỏ chọn ${getEmotionLabel(id)}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-primary)]/20"
                        >
                          <span>{getEmotionLabel(id)}</span>
                          <X className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                        </button>
                      ))}
                      {practiceIds.map((id) => {
                        const info = getPracticeStateInfo(id);
                        return (
                          <button
                            key={`tray-pr-${id}`}
                            type="button"
                            onClick={() => handleRemoveFromTray('practice', id)}
                            aria-label={`Bỏ chọn ${info?.label ?? id}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-primary)]/20"
                          >
                            <span>{info?.label ?? id}</span>
                            {mode === 'practitioner' && info?.sub && (
                              <span className="text-[11px] text-[var(--text-secondary)]">
                                · {info.sub}
                              </span>
                            )}
                            <X className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Main Grid: 17 Emotion Families */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {EMOTION_FAMILIES.map((family) => {
                    if (mode === 'simple') {
                      const active = emotions.includes(family.id);
                      const disabled = !active && totalSelectedCount >= 3;
                      return (
                        <button
                          key={family.id}
                          type="button"
                          aria-pressed={active}
                          disabled={disabled}
                          onClick={() => handleToggleMainSelection(family.id)}
                          className={`flex min-h-[48px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                          }`}
                        >
                          <EmotionIcon name={family.iconName} className="h-4 w-4 shrink-0" />
                          <span>{family.label}</span>
                        </button>
                      );
                    }

                    // Nuanced & Practitioner modes: Tier 1 + expandable Tier 2 nuances + 1-line gloss
                    const isExpanded = expandedFamilyId === family.id;
                    const hasSelectedInFamily = emotions.some(
                      (id) => id === family.id || getEmotionFamilyId(id) === family.id
                    );

                    return (
                      <button
                        key={family.id}
                        type="button"
                        aria-expanded={isExpanded}
                        aria-pressed={hasSelectedInFamily}
                        onClick={() =>
                          setExpandedFamilyId((prev) => (prev === family.id ? null : family.id))
                        }
                        className={`flex min-h-[68px] flex-col justify-between rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                          hasSelectedInFamily
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                            : isExpanded
                              ? 'border-[var(--accent-primary)]/60 bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-medium">
                            <EmotionIcon name={family.iconName} className="h-4 w-4 shrink-0" />
                            <span>{family.label}</span>
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)]">
                          {family.gloss}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Tier-2 Nuances Drawer (Tinh tế & Hành giả) */}
                {mode !== 'simple' && expandedFamily && (
                  <div
                    aria-live="polite"
                    className="space-y-3 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium text-[var(--text-primary)]">
                          Sắc thái của “{expandedFamily.label}”
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {expandedFamily.gloss}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={emotions.includes(expandedFamily.id)}
                        disabled={!emotions.includes(expandedFamily.id) && totalSelectedCount >= 3}
                        onClick={() => handleToggleMainSelection(expandedFamily.id)}
                        className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                          emotions.includes(expandedFamily.id)
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                        }`}
                      >
                        {emotions.includes(expandedFamily.id)
                          ? `Đã chọn: ${expandedFamily.label}`
                          : `Chọn chung: ${expandedFamily.label}`}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {expandedFamily.nuances.map((nuance) => {
                        const active = emotions.includes(nuance.id);
                        const disabled = !active && totalSelectedCount >= 3;
                        return (
                          <button
                            key={nuance.id}
                            type="button"
                            aria-pressed={active}
                            disabled={disabled}
                            onClick={() => handleToggleMainSelection(nuance.id)}
                            className={`flex min-h-[56px] flex-col justify-center rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                              active
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                            }`}
                          >
                            <span className="text-xs font-medium">{nuance.label}</span>
                            <span
                              className={`mt-0.5 text-[11px] leading-snug ${
                                active ? 'opacity-90' : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {nuance.gloss}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Practice States Sub-grid (Hành giả mode only) */}
                {mode === 'practitioner' && (
                  <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
                    <div>
                      <h3 className="text-sm font-medium text-[var(--text-primary)]">
                        Trạng thái trong tu tập
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        Dùng chung giới hạn tối đa 3 mục với lưới cảm xúc ở trên ({totalSelectedCount}/3).
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {PRACTICE_STATES.map((item) => {
                        const active = practiceIds.includes(item.id);
                        const disabled = !active && totalSelectedCount >= 3;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={active}
                            disabled={disabled}
                            onClick={() => handleTogglePracticeState(item.id)}
                            className={`flex min-h-[68px] flex-col justify-between rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                              active
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                            }`}
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                              <span className="text-sm font-medium">{item.label}</span>
                              {item.sub && (
                                <span
                                  className={`text-[11px] ${
                                    active ? 'opacity-90' : 'text-[var(--text-muted)]'
                                  }`}
                                >
                                  {item.sub}
                                </span>
                              )}
                            </div>
                            <p
                              className={`mt-1 text-[11px] leading-snug ${
                                active ? 'opacity-90' : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {item.gloss}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Link: "Chưa gọi tên được" (available in ALL modes) */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    aria-pressed={hasUnnamed}
                    disabled={!hasUnnamed && totalSelectedCount >= 3}
                    onClick={handleToggleUnnamed}
                    className={`inline-flex min-h-[44px] items-center rounded-xl px-3 py-2 text-xs font-medium underline-offset-4 transition-colors ${
                      hasUnnamed
                        ? 'border border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                        : 'text-[var(--accent-primary)] hover:underline disabled:opacity-45'
                    }`}
                  >
                    {UNNAMED_EMOTION.label}
                  </button>

                  {hasUnnamed && (
                    <p
                      aria-live="polite"
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]"
                    >
                      {UNNAMED_EMOTION.hint}
                    </p>
                  )}
                </div>

                {/* Collapsible: Cảm giác nơi thân */}
                {showBodySensationsBlock && (
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                    <button
                      type="button"
                      aria-expanded={bodySectionOpen}
                      onClick={() => setBodySectionOpen((open) => !open)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-[var(--text-primary)]"
                    >
                      <span>
                        Cơ thể đang cảm thấy gì? (không bắt buộc)
                        {bodySensations.length > 0 && ` · ${bodySensations.length}/3`}
                      </span>
                      {bodySectionOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      )}
                    </button>

                    {bodySectionOpen && (
                      <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-4 py-3.5">
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Chọn tối đa 3 cảm giác bạn nhận ra trên cơ thể ({bodySensations.length}/3).
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {BODY_SENSATIONS.map((s) => {
                            const active = bodySensations.includes(s.id);
                            const disabled = !active && bodySensations.length >= 3;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                aria-pressed={active}
                                disabled={disabled}
                                onClick={() => handleToggleBodySensation(s.id)}
                                className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs transition-colors ${
                                  active
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                                }`}
                              >
                                {s.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Collapsible: Cảm thọ chung (Hành giả only, after >= 1 selection) */}
                {showVedanaBlock && (
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                    <button
                      type="button"
                      aria-expanded={vedanaSectionOpen}
                      onClick={() => setVedanaSectionOpen((open) => !open)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-[var(--text-primary)]"
                    >
                      <span>
                        Cảm thọ chung (tùy chọn)
                        {vedana ? ` · ${getVedanaInfo(vedana)?.label}` : ''}
                      </span>
                      {vedanaSectionOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      )}
                    </button>

                    {vedanaSectionOpen && (
                      <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-4 py-3.5">
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Chọn 1 cảm thọ chung nếu bạn muốn ghi nhận thêm.
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {VEDANA_OPTIONS.map((v) => {
                            const active = vedana === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setVedana((prev) => (prev === v.id ? undefined : v.id))}
                                className={`flex min-h-[48px] flex-col justify-center rounded-xl border px-3.5 py-2 text-left transition-colors ${
                                  active
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                                }`}
                              >
                                <span className="text-xs font-medium">{v.label}</span>
                                <span
                                  className={`mt-0.5 text-[11px] ${
                                    active ? 'opacity-90' : 'text-[var(--text-muted)]'
                                  }`}
                                >
                                  {v.sub}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Collapsible: Bên dưới đó còn gì không? (Tinh tế & Hành giả, after >= 1 selection) */}
                {showUnderneathBlock && (
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                    <button
                      type="button"
                      aria-expanded={underneathSectionOpen}
                      onClick={() => setUnderneathSectionOpen((open) => !open)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-[var(--text-primary)]"
                    >
                      <span>
                        Bên dưới những điều vừa chọn, có thể còn điều gì khác không? (không bắt buộc)
                        {underneathFamilyId ? ` · ${getEmotionLabel(underneathFamilyId)}` : ''}
                      </span>
                      {underneathSectionOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      )}
                    </button>

                    {underneathSectionOpen && (
                      <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-4 py-3.5">
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Chọn tối đa 1 thẻ gốc nếu bạn tự nhận thấy có lớp cảm xúc nằm bên dưới (không tính vào giới hạn 3 mục).
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {EMOTION_FAMILIES.map((family) => {
                            const active = underneathFamilyId === family.id;
                            return (
                              <button
                                key={`underneath-${family.id}`}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setUnderneathFamilyId((prev) =>
                                    prev === family.id ? undefined : family.id
                                  )
                                }
                                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs transition-colors ${
                                  active
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                                }`}
                              >
                                <EmotionIcon name={family.iconName} className="h-3.5 w-3.5 shrink-0" />
                                <span>{family.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Intensity 0-10 */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
                    Cường độ cảm xúc lúc này khoảng bao nhiêu?
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Kéo thanh trượt từ 0 (rất êm dịu) đến 10 (rất mạnh mẽ).
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center">
                  <div className="font-mono-tabular text-5xl font-semibold text-[var(--accent-primary)]">
                    {intensity}
                    <span className="text-xl font-normal text-[var(--text-muted)]"> / 10</span>
                  </div>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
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
                    className="mt-6 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                  />
                  <div className="mt-1 flex justify-between font-mono-tabular text-xs text-[var(--text-muted)]">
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
                  <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
                    Điều gì đang đi cùng cảm xúc này?
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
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
                        className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm transition-colors ${
                          active
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                        }`}
                      >
                        {tag}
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
                    className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                  <button
                    type="submit"
                    disabled={!customContextInput.trim()}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Thêm thẻ</span>
                  </button>
                </form>
              </div>
            )}

            {/* Step 4: Last night's sleep */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
                    Giấc ngủ đêm qua của bạn thế nào?
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Ước tính số giờ ngủ và cảm nhận chung khi thức dậy.
                  </p>
                </div>

                <div className="space-y-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        Số giờ ngủ ước tính
                      </span>
                      <span className="font-mono-tabular text-2xl font-semibold text-[var(--accent-primary)]">
                        {sleepHours} giờ
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSleepHours((h) => Math.max(0, h - 0.5))}
                        aria-label="Giảm 0.5 giờ ngủ"
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <input
                        type="range"
                        aria-label="Số giờ ngủ đêm qua"
                        min={0}
                        max={14}
                        step={0.5}
                        value={sleepHours}
                        onChange={(e) => setSleepHours(Number(e.target.value))}
                        className="h-11 flex-1 cursor-pointer accent-[var(--accent-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => setSleepHours((h) => Math.min(14, h + 0.5))}
                        aria-label="Tăng 0.5 giờ ngủ"
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-[var(--border-hairline)] pt-4">
                    <div className="text-sm font-medium text-[var(--text-primary)]">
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
                            className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl border p-2 text-center transition-colors ${
                              active
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                            }`}
                          >
                            <span className="font-mono-tabular text-sm font-semibold">{q}</span>
                            <span className="mt-0.5 text-[10px] leading-tight opacity-90">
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
                  <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
                    Bạn có muốn ghi thêm vài dòng cho riêng mình?
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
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
                  className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />

                <SafetyNotice text={note} />
              </div>
            )}

            {/* Navigation Footer (Always has Skip / Back / Next or Save) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-5">
              <div className="flex items-center gap-2">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.max(1, s - 1))}
                    className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    Quay lại
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSkipStep}
                  className="min-h-[44px] rounded-xl px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {step === TOTAL_STEPS ? 'Bỏ qua & Lưu' : 'Bỏ qua'}
                </button>
              </div>

              {step < TOTAL_STEPS ? (
                <button
                  type="button"
                  disabled={step === 1 && totalSelectedCount === 0}
                  onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving || totalSelectedCount === 0}
                  onClick={() => void handleSaveCheckIn(false)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? 'Đang lưu...' : 'Lưu check-in'}</span>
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
