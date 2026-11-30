import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  Compass,
  MessageCircleHeart,
  MoonStar,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { getGreetingByHour, VI_COPY } from '../../i18n/vi-VN.ts';
import { saveMoodEntry } from '../../services/storage/db.ts';
import type { MoodState } from '../../types/index.ts';

const CARD_ICONS = [Archive, MessageCircleHeart, Compass, MoonStar];

export const HomePage: React.FC = () => {
  const greeting = useMemo(() => getGreetingByHour(new Date().getHours()), []);
  const [msgIndex, setMsgIndex] = useState(0);
  const [selectedMood, setSelectedMood] = useState<MoodState | null>(null);
  const [quickNote, setQuickNote] = useState('');
  const [savingMood, setSavingMood] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [moodError, setMoodError] = useState<string | null>(null);

  const supportiveMessages = VI_COPY.home.supportiveMessages;
  const currentMessage = supportiveMessages[msgIndex % supportiveMessages.length];

  const handleCycleMessage = () => {
    setMsgIndex((prev) => (prev + 1) % supportiveMessages.length);
  };

  const handleSaveMood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMood) return;
    setSavingMood(true);
    setMoodError(null);
    setSavedNotice(null);
    try {
      await saveMoodEntry(selectedMood, quickNote);
      const moodLabel =
        VI_COPY.moods.find((m) => m.id === selectedMood)?.label || 'cảm xúc của bạn';
      setSavedNotice(`Đã ghi nhận trạng thái "${moodLabel}" vào bộ nhớ riêng trên thiết bị.`);
      setSelectedMood(null);
      setQuickNote('');
    } catch {
      setMoodError('Chưa thể lưu ghi nhận lúc này. Vui lòng thử lại.');
    } finally {
      setSavingMood(false);
    }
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

      {/* Lightweight Emotional Check-in + Privacy Note */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                {VI_COPY.home.checkInTitle}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {VI_COPY.home.checkInSubtitle}
              </p>
            </div>
            <Link
              to="/mood"
              className="text-xs font-medium text-[var(--accent-primary)] underline-offset-4 hover:underline"
            >
              Xem nhật ký cảm xúc
            </Link>
          </div>

          <form onSubmit={(e) => void handleSaveMood(e)} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {VI_COPY.moods.map((mood) => {
                const active = selectedMood === mood.id;
                return (
                  <button
                    key={mood.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedMood(active ? null : mood.id);
                      setSavedNotice(null);
                    }}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)] font-medium'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                    }`}
                  >
                    {mood.label}
                  </button>
                );
              })}
            </div>

            {selectedMood && (
              <div className="space-y-3 pt-1">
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
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMood(null);
                      setQuickNote('');
                    }}
                    className="min-h-[44px] rounded-xl px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Bỏ chọn
                  </button>
                  <button
                    type="submit"
                    disabled={savingMood}
                    className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                  >
                    {savingMood ? 'Đang lưu...' : 'Ghi nhận nhẹ nhàng'}
                  </button>
                </div>
              </div>
            )}

            {savedNotice && (
              <p role="status" className="text-sm text-[var(--accent-primary)]">
                {savedNotice}
              </p>
            )}
            {moodError && (
              <p role="alert" className="text-sm text-[#B85454]">
                {moodError}
              </p>
            )}
          </form>
        </div>

        {/* Quiet Privacy Summary Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div>
            <div className="flex items-center gap-2 text-[var(--accent-primary)]">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <h2 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                Riêng tư là mặc định
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Mọi ghi chép trong Hộp lo lắng và Nhật ký cảm xúc đều chỉ nằm trên thiết bị của bạn. Không tài khoản, không theo dõi, không chấm điểm.
            </p>
          </div>
          <div className="mt-6">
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
