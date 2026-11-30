import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  Compass,
  MessageCircleHeart,
  MoonStar,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { SafetyNotice } from '../../components/safety/SafetyNotice.tsx';
import { getGreetingByHour, VI_COPY } from '../../i18n/vi-VN.ts';
import { saveEmotionCheckIn } from '../../services/storage/therapyStorage.ts';
import type {
  CheckInMode,
  PracticeStateSelection,
  VedanaId,
} from '../../types/selfCare.ts';
import { getIntensityDescription } from '../self-care/careToolsData.ts';
import { EmotionSelectorPanel } from '../self-care/EmotionSelectorPanel.tsx';
import {
  formatEntryPrimarySummary,
  loadCheckInMode,
  saveCheckInMode,
} from '../self-care/emotionCatalog.ts';

const CARD_ICONS = [Archive, MessageCircleHeart, Compass, MoonStar];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const greeting = useMemo(() => getGreetingByHour(new Date().getHours()), []);
  const [msgIndex, setMsgIndex] = useState(0);

  // Connected directly to "Chăm sóc tâm" Check-in 30s storage & full 3-mode vocabulary
  const [mode, setMode] = useState<CheckInMode>(() => loadCheckInMode());
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>([]);
  const [practiceIds, setPracticeIds] = useState<string[]>([]);
  const [bodySensations, setBodySensations] = useState<string[]>([]);
  const [vedana, setVedana] = useState<VedanaId | undefined>(undefined);
  const [underneathFamilyId, setUnderneathFamilyId] = useState<string | undefined>(undefined);
  const [intensity, setIntensity] = useState<number>(5);
  const [quickNote, setQuickNote] = useState('');
  const [savingCheckIn, setSavingCheckIn] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const supportiveMessages = VI_COPY.home.supportiveMessages;
  const currentMessage = supportiveMessages[msgIndex % supportiveMessages.length];
  const totalSelectedCount = selectedEmotions.length + practiceIds.length;

  const handleCycleMessage = () => {
    setMsgIndex((prev) => (prev + 1) % supportiveMessages.length);
  };

  const handleModeChange = (nextMode: CheckInMode) => {
    setMode(nextMode);
    saveCheckInMode(nextMode);
  };

  const resetCheckInSelection = () => {
    setSelectedEmotions([]);
    setPracticeIds([]);
    setBodySensations([]);
    setVedana(undefined);
    setUnderneathFamilyId(undefined);
    setIntensity(5);
    setQuickNote('');
    setResetSignal((n) => n + 1);
  };

  const handleSaveQuickCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (totalSelectedCount === 0) return;

    setSavingCheckIn(true);
    setSaveError(null);
    setSavedNotice(null);
    try {
      const practiceSelections: PracticeStateSelection[] = practiceIds.map((id) => ({
        id,
        group: 'practice',
      }));

      const saved = await saveEmotionCheckIn({
        emotions: selectedEmotions,
        intensity,
        contexts: [],
        sleepHours: 7,
        sleepQuality: 3,
        note: quickNote,
        mode,
        practice: practiceSelections.length > 0 ? practiceSelections : undefined,
        vedana: mode === 'practitioner' ? vedana : undefined,
        bodySensations: bodySensations.length > 0 ? bodySensations : undefined,
        underneath:
          mode !== 'simple' && underneathFamilyId
            ? { familyId: underneathFamilyId }
            : undefined,
      });

      const summary = formatEntryPrimarySummary(saved, ', ');
      setSavedNotice(
        `Đã ghi nhận "${summary}" (${intensity}/10) vào Vườn Tâm trên thiết bị của bạn.`
      );
      resetCheckInSelection();
    } catch {
      setSaveError('Chưa thể lưu ghi nhận lúc này. Vui lòng thử lại.');
    } finally {
      setSavingCheckIn(false);
    }
  };

  const handleContinueFullCheckIn = () => {
    navigate('/care/check-in', {
      state: {
        prefillEmotions: selectedEmotions,
        prefillPracticeIds: practiceIds,
        prefillBodySensations: bodySensations,
        prefillVedana: mode === 'practitioner' ? vedana : undefined,
        prefillUnderneathFamilyId: mode !== 'simple' ? underneathFamilyId : undefined,
        prefillIntensity: intensity,
        prefillNote: quickNote,
      },
    });
  };

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* Hero & Gentle Greeting */}
      <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-8 sm:px-10 sm:py-11">
        <div className="max-w-2xl">
          <p className="text-xs tracking-widest text-[var(--text-muted)]">
            {VI_COPY.brand.subtitleEn}
          </p>
          <h1 className="mt-2 font-serif-zen text-4xl font-medium tracking-tight text-[var(--text-primary)] sm:text-5xl">
            {greeting}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            {VI_COPY.brand.philosophy}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-5">
            <p className="text-sm italic text-[var(--text-secondary)]">
              “{currentMessage}”
            </p>
            <button
              type="button"
              onClick={handleCycleMessage}
              aria-label="Xem một lời nhắn khác"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-[var(--text-muted)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lời nhắn khác</span>
            </button>
          </div>
        </div>
      </section>

      {/* Check-in cảm xúc (ngay dưới banner) với 3 chế độ: Giản dị · Tinh tế · Hành giả */}
      <section aria-label="Check-in cảm xúc">
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <form onSubmit={(e) => void handleSaveQuickCheckIn(e)} className="space-y-5">
            <EmotionSelectorPanel
              mode={mode}
              onModeChange={handleModeChange}
              emotions={selectedEmotions}
              onEmotionsChange={(next) => {
                setSavedNotice(null);
                setSaveError(null);
                setSelectedEmotions(next);
              }}
              practiceIds={practiceIds}
              onPracticeIdsChange={(next) => {
                setSavedNotice(null);
                setSaveError(null);
                setPracticeIds(next);
              }}
              bodySensations={bodySensations}
              onBodySensationsChange={setBodySensations}
              vedana={vedana}
              onVedanaChange={setVedana}
              underneathFamilyId={underneathFamilyId}
              onUnderneathFamilyIdChange={setUnderneathFamilyId}
              title={VI_COPY.home.checkInTitle}
              subtitle={`${VI_COPY.home.checkInSubtitle} Chọn tối đa 3 cảm xúc để lưu vào Vườn Tâm.`}
              resetSignal={resetSignal}
              headerLinks={
                <>
                  <Link
                    to="/care/check-in"
                    className="text-xs font-medium text-[var(--accent-primary)] underline-offset-4 hover:underline"
                  >
                    Check-in 30 giây
                  </Link>
                  <Link
                    to="/care/check-in?tab=trends"
                    className="text-xs font-medium text-[var(--accent-primary)] underline-offset-4 hover:underline"
                  >
                    Xem xu hướng & lịch sử
                  </Link>
                </>
              }
            />

            {totalSelectedCount > 0 && (
              <div className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="home-checkin-intensity"
                      className="font-medium text-[var(--text-primary)]"
                    >
                      Cường độ lúc này ({getIntensityDescription(intensity)})
                    </label>
                    <span className="font-mono-tabular font-semibold text-[var(--accent-primary)]">
                      {intensity}/10
                    </span>
                  </div>
                  <input
                    id="home-checkin-intensity"
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={intensity}
                    onChange={(e) => setIntensity(Number(e.target.value))}
                    className="mt-2 h-11 w-full cursor-pointer accent-[var(--accent-primary)]"
                  />
                </div>

                <div>
                  <label htmlFor="home-mood-note" className="sr-only">
                    Ghi chú ngắn về cảm xúc hiện tại (tùy chọn)
                  </label>
                  <input
                    id="home-mood-note"
                    type="text"
                    maxLength={240}
                    value={quickNote}
                    onChange={(e) => setQuickNote(e.target.value)}
                    placeholder="Thêm một ghi chú ngắn nếu bạn muốn (tùy chọn)..."
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>

                <SafetyNotice text={quickNote} />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleContinueFullCheckIn}
                    className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    Thêm bối cảnh & giấc ngủ
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={resetCheckInSelection}
                      className="min-h-[44px] rounded-xl px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Bỏ chọn
                    </button>
                    <button
                      type="submit"
                      disabled={savingCheckIn}
                      className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                    >
                      {savingCheckIn ? 'Đang lưu...' : 'Ghi nhận nhẹ nhàng'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {savedNotice && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--accent-primary)]"
              >
                <span>{savedNotice}</span>
                <Link
                  to="/care/check-in?tab=trends"
                  className="text-xs font-medium underline underline-offset-4"
                >
                  Xem trong Xu hướng
                </Link>
              </div>
            )}
            {saveError && (
              <p role="alert" className="text-sm text-[#B85454]">
                {saveError}
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Four Primary Navigation Cards */}
      <section aria-labelledby="modules-heading">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2
            id="modules-heading"
            className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl"
          >
            Chọn một khoảng lặng cho riêng bạn
          </h2>
          <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
            {VI_COPY.brand.tagline}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-5">
          {VI_COPY.home.cards.map((card, index) => {
            const Icon = CARD_ICONS[index];
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 transition-colors hover:bg-[var(--bg-surface-elevated)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--accent-primary)]">
                      <Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-[var(--text-muted)] transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {card.description}
                  </p>
                </div>
                <div className="mt-5 text-xs font-medium text-[var(--accent-primary)]">
                  {card.action}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Quiet Privacy Summary Card */}
      <section aria-label="Quyền riêng tư">
        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-[var(--accent-primary)]">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <h2 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                Riêng tư là mặc định
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Mọi ghi chép trong Hộp lo lắng và Vườn Tâm đều chỉ nằm trên thiết bị của bạn. Không tài khoản, không theo dõi, không chấm điểm.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              to="/privacy"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-black/5 dark:hover:bg-white/5"
            >
              <span>Quản lý dữ liệu & Cài đặt</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
