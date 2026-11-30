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
    <div className="space-y-11 sm:space-y-14">
      {/* Hero & Gentle Greeting */}
      <section className="zen-card relative overflow-hidden px-6 py-8 sm:px-10 sm:py-11">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-mist opacity-60 blur-2xl"
        />
        <div className="zen-prose relative">
          <p className="zen-label">{VI_COPY.brand.subtitleEn}</p>
          <h1 className="mt-2.5 font-serif-zen text-4xl font-medium tracking-tight text-ink sm:text-[3rem]">
            {greeting}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-soft">
            {VI_COPY.brand.philosophy}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-hairline pt-5">
            <p className="text-sm italic text-ink-soft">“{currentMessage}”</p>
            <button
              type="button"
              onClick={handleCycleMessage}
              aria-label="Xem một lời nhắn khác"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-tea-deep transition-colors hover:bg-mist hover:text-ink"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Lời nhắn khác</span>
            </button>
          </div>
        </div>
      </section>

      {/* Check-in cảm xúc (ngay dưới banner) */}
      <section aria-label="Check-in cảm xúc">
        <div className="zen-card p-6 sm:p-8">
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
                    className="text-xs font-medium text-sage-deep underline-offset-4 hover:underline"
                  >
                    Check-in 30 giây
                  </Link>
                  <Link
                    to="/care/check-in?tab=trends"
                    className="text-xs font-medium text-tea-deep underline-offset-4 hover:underline"
                  >
                    Xem xu hướng & lịch sử
                  </Link>
                </>
              }
            />

            {totalSelectedCount > 0 && (
              <div className="space-y-4 rounded-2xl border border-hairline bg-paper p-5">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="home-checkin-intensity" className="font-medium text-ink">
                      Cường độ lúc này ({getIntensityDescription(intensity)})
                    </label>
                    <span className="font-mono-tabular font-medium text-sage-deep">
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
                    className="zen-slider mt-2 h-11 w-full cursor-pointer"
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
                    className="zen-input w-full text-sm"
                  />
                </div>

                <SafetyNotice text={quickNote} />

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={handleContinueFullCheckIn}
                    className="zen-btn-secondary text-xs"
                  >
                    Thêm bối cảnh & giấc ngủ
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={resetCheckInSelection}
                      className="zen-btn-link px-3 text-sm text-ink-soft"
                    >
                      Bỏ chọn
                    </button>
                    <button
                      type="submit"
                      disabled={savingCheckIn}
                      className="zen-btn-primary text-sm disabled:opacity-60"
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
                className="zen-toast flex-wrap justify-between text-sm"
              >
                <span>{savedNotice}</span>
                <Link
                  to="/care/check-in?tab=trends"
                  className="text-xs font-medium text-sage-deep underline underline-offset-4"
                >
                  Xem trong Xu hướng
                </Link>
              </div>
            )}
            {saveError && (
              <p role="alert" className="text-sm text-seal-text">
                {saveError}
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Four Primary Navigation Cards */}
      <section aria-labelledby="modules-heading">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2
            id="modules-heading"
            className="font-serif-zen text-2xl font-medium text-ink sm:text-3xl"
          >
            Chọn một khoảng lặng cho riêng bạn
          </h2>
          <span className="hidden text-xs text-ink-faint sm:inline">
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
                className="zen-card zen-card-interactive group flex flex-col justify-between p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-mist text-sage-deep">
                      <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-ink-faint transition-transform group-hover:translate-x-1"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 font-serif-zen text-2xl font-medium text-ink">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                    {card.description}
                  </p>
                </div>
                <div className="mt-5 text-xs font-medium text-sage-deep">{card.action}</div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Quiet Privacy Summary Card */}
      <section aria-label="Quyền riêng tư">
        <div className="zen-card flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div className="zen-prose">
            <div className="flex items-center gap-2 text-sage-deep">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              <h2 className="font-serif-zen text-xl font-medium text-ink">
                Riêng tư là mặc định
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Mọi ghi chép trong Hộp lo lắng và Vườn Tâm đều chỉ nằm trên thiết bị của bạn. Không tài khoản, không theo dõi, không chấm điểm.
            </p>
          </div>
          <div className="shrink-0">
            <Link to="/privacy" className="zen-btn-secondary text-sm">
              <span>Quản lý dữ liệu & Cài đặt</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
