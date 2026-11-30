import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  Heart,
  Mail,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog.tsx';
import { SafetyNotice, TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import {
  createTherapyId,
  DEFAULT_SELF_COMPASSION_SETTINGS,
  deleteGratitudeAchievement,
  deleteSelfCompassionLetter,
  getSelfCompassionSettings,
  listGratitudeAchievements,
  listSelfCompassionLetters,
  saveGratitudeAchievement,
  saveSelfCompassionLetter,
  saveSelfCompassionSettings,
} from '../../../services/storage/therapyStorage.ts';
import type {
  GratitudeAchievementEntry,
  GratitudeItem,
  SelfCompassionLetterEntry,
  SelfCompassionSettings,
} from '../../../types/selfCare.ts';
import { getLocalDateKey } from '../worry-time/worryTimeSchedule.ts';
import {
  GRATITUDE_STARTER_EXAMPLES,
  SELF_COMPASSION_LETTER_PARTS,
} from './selfCompassionData.ts';

type ActiveTab = 'letter' | 'gratitude';

function createEmptyThreeItems(): GratitudeItem[] {
  return [
    { id: createTherapyId(), kind: 'gratitude', text: '' },
    { id: createTherapyId(), kind: 'achievement', text: '' },
    { id: createTherapyId(), kind: 'gratitude', text: '' },
  ];
}

export const SelfCompassionPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: ActiveTab = searchParams.get('tab') === 'gratitude' ? 'gratitude' : 'letter';

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [loading, setLoading] = useState(true);

  // Letter state
  const [letters, setLetters] = useState<SelfCompassionLetterEntry[]>([]);
  const [editingLetterId, setEditingLetterId] = useState<string | undefined>(undefined);
  const [mindfulnessPart, setMindfulnessPart] = useState('');
  const [commonHumanityPart, setCommonHumanityPart] = useState('');
  const [friendKindnessPart, setFriendKindnessPart] = useState('');
  const [letterNotice, setLetterNotice] = useState<string | null>(null);
  const [letterToDelete, setLetterToDelete] = useState<SelfCompassionLetterEntry | null>(null);

  // Gratitude / Achievements state
  const [entries, setEntries] = useState<GratitudeAchievementEntry[]>([]);
  const [todayItems, setTodayItems] = useState<GratitudeItem[]>(createEmptyThreeItems);
  const [settings, setSettings] = useState<SelfCompassionSettings>(DEFAULT_SELF_COMPASSION_SETTINGS);
  const [gratitudeNotice, setGratitudeNotice] = useState<string | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<GratitudeAchievementEntry | null>(null);

  const todayKey = useMemo(() => getLocalDateKey(), []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [allLetters, allGratitude, cfg] = await Promise.all([
        listSelfCompassionLetters(),
        listGratitudeAchievements(),
        getSelfCompassionSettings(),
      ]);
      setLetters(allLetters);
      setEntries(allGratitude);
      setSettings(cfg);

      const todayExisting = allGratitude.find((e) => e.dateKey === todayKey);
      if (todayExisting && todayExisting.items.length > 0) {
        const padded = [...todayExisting.items];
        while (padded.length < 3) {
          padded.push({ id: createTherapyId(), kind: 'gratitude', text: '' });
        }
        setTodayItems(padded.slice(0, 3));
      }
    } finally {
      setLoading(false);
    }
  }, [todayKey]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (searchParams.get('tab') === 'gratitude') {
      setActiveTab('gratitude');
    }
  }, [searchParams]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'gratitude' ? { tab: 'gratitude' } : {});
  };

  const handleSaveLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mindfulnessPart.trim() && !commonHumanityPart.trim() && !friendKindnessPart.trim()) {
      return;
    }
    const saved = await saveSelfCompassionLetter({
      id: editingLetterId,
      mindfulnessPart,
      commonHumanityPart,
      friendKindnessPart,
    });
    setLetters((prev) => {
      const others = prev.filter((l) => l.id !== saved.id);
      return [saved, ...others];
    });
    setEditingLetterId(undefined);
    setMindfulnessPart('');
    setCommonHumanityPart('');
    setFriendKindnessPart('');
    setLetterNotice('Đã cất bức thư gửi chính mình an toàn trên thiết bị.');
  };

  const handleSaveTodayGratitude = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasAny = todayItems.some((item) => item.text.trim().length > 0);
    if (!hasAny) return;
    const saved = await saveGratitudeAchievement({
      dateKey: todayKey,
      skippedToday: false,
      items: todayItems,
    });
    setEntries((prev) => {
      const others = prev.filter((item) => item.id !== saved.id);
      return [saved, ...others];
    });
    setGratitudeNotice('Đã lưu những điều nhỏ đáng quý hôm nay trên thiết bị.');
  };

  const handleSkipToday = async () => {
    const saved = await saveGratitudeAchievement({
      dateKey: todayKey,
      skippedToday: true,
      items: [],
    });
    setEntries((prev) => {
      const others = prev.filter((item) => item.id !== saved.id);
      return [saved, ...others];
    });
    setTodayItems(createEmptyThreeItems());
    setGratitudeNotice('Hôm nay bạn chọn nghỉ ghi — hoàn toàn ổn, không sao cả nhé.');
  };

  const handleToggleReminder = async () => {
    const updated = await saveSelfCompassionSettings({
      selfKindnessReminderEnabled: !settings.selfKindnessReminderEnabled,
    });
    setSettings(updated);
  };

  const handleConfirmDeleteLetter = async () => {
    if (!letterToDelete) return;
    await deleteSelfCompassionLetter(letterToDelete.id);
    setLetters((prev) => prev.filter((l) => l.id !== letterToDelete.id));
    setLetterToDelete(null);
  };

  const handleConfirmDeleteEntry = async () => {
    if (!entryToDelete) return;
    await deleteGratitudeAchievement(entryToDelete.id);
    setEntries((prev) => prev.filter((e) => e.id !== entryToDelete.id));
    setEntryToDelete(null);
  };

  const formatDate = (ts: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));

  const letterValues = {
    mindfulnessPart,
    commonHumanityPart,
    friendKindnessPart,
  };

  const setLetterPart = (
    key: 'mindfulnessPart' | 'commonHumanityPart' | 'friendKindnessPart',
    val: string
  ) => {
    if (key === 'mindfulnessPart') setMindfulnessPart(val);
    if (key === 'commonHumanityPart') setCommonHumanityPart(val);
    if (key === 'friendKindnessPart') setFriendKindnessPart(val);
  };

  const combinedSafetyText = [
    mindfulnessPart,
    commonHumanityPart,
    friendKindnessPart,
    ...todayItems.map((i) => i.text),
  ].join('\n');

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
          aria-label="Chọn Thư gửi chính mình hoặc 3 điều biết ơn"
          className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'letter'}
            onClick={() => switchTab('letter')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'letter'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thư gửi chính mình</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'gratitude'}
            onClick={() => switchTab('gratitude')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'gratitude'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>3 điều biết ơn / Đã làm</span>
          </button>
        </div>
      </div>

      <header className="max-w-2xl">
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          Tự thương mình
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          Nói chuyện với bản thân bằng giọng điệu bao dung như cách bạn an ủi một người bạn thân đang mệt mỏi.
        </p>
      </header>

      {loading ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
          Đang đọc dữ liệu từ thiết bị...
        </div>
      ) : activeTab === 'letter' ? (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleSaveLetter(e)}
            className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8"
          >
            {SELF_COMPASSION_LETTER_PARTS.map((part) => (
              <div key={part.key} className="space-y-2.5">
                <div>
                  <label
                    htmlFor={`letter-${part.key}`}
                    className="block font-serif-zen text-2xl font-medium text-[var(--text-primary)]"
                  >
                    {part.title}
                  </label>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{part.subtitle}</p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {part.starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        const cur = letterValues[part.key];
                        setLetterPart(part.key, cur ? `${cur}\n${prompt}` : prompt);
                      }}
                      className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      + “{prompt}”
                    </button>
                  ))}
                </div>

                <textarea
                  id={`letter-${part.key}`}
                  rows={3}
                  maxLength={1200}
                  value={letterValues[part.key]}
                  onChange={(e) => setLetterPart(part.key, e.target.value)}
                  placeholder={part.placeholder}
                  className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            ))}

            <SafetyNotice text={combinedSafetyText} />

            {letterNotice && (
              <p role="status" className="text-xs text-[var(--accent-primary)]">
                {letterNotice}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border-hairline)] pt-4">
              {editingLetterId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLetterId(undefined);
                    setMindfulnessPart('');
                    setCommonHumanityPart('');
                    setFriendKindnessPart('');
                  }}
                  className="min-h-[44px] rounded-xl px-4 py-2 text-xs text-[var(--text-secondary)]"
                >
                  Hủy sửa
                </button>
              )}
              <button
                type="submit"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{editingLetterId ? 'Cập nhật thư' : 'Lưu thư gửi chính mình'}</span>
              </button>
            </div>
          </form>

          {/* Saved Letters */}
          <section className="space-y-3">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Những lá thư bạn đã viết ({letters.length})
            </h2>
            {letters.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-secondary)]">
                Chưa có lá thư nào được lưu. Khi nào thấy lòng chật vật, hãy thử viết vài dòng như đang nói với người bạn thân nhất nhé.
              </div>
            ) : (
              <div className="space-y-3">
                {letters.map((letter) => (
                  <article
                    key={letter.id}
                    className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-mono-tabular">{formatDate(letter.timestamp)}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLetterId(letter.id);
                            setMindfulnessPart(letter.mindfulnessPart);
                            setCommonHumanityPart(letter.commonHumanityPart);
                            setFriendKindnessPart(letter.friendKindnessPart);
                            setLetterNotice(null);
                          }}
                          className="min-h-[44px] rounded-xl px-3 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setLetterToDelete(letter)}
                          aria-label="Xóa bức thư"
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 py-1 text-xs text-seal-text hover:bg-[var(--seal-tint)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>

                    {letter.mindfulnessPart && (
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Ghi nhận: </strong>
                        {letter.mindfulnessPart}
                      </p>
                    )}
                    {letter.commonHumanityPart && (
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Nhân loại chung: </strong>
                        {letter.commonHumanityPart}
                      </p>
                    )}
                    {letter.friendKindnessPart && (
                      <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)]">
                        {letter.friendKindnessPart}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* TAB 2: 3 GRATITUDE / ACHIEVEMENTS + POSITIVE-ONLY REMINDER */
        <div className="space-y-6">
          {/* Self-Kindness Reminder Toggle */}
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <div className="max-w-xl space-y-1">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Lời nhắc từ chính bạn khi mở app</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Khi bật, mỗi lần mở AN TÂM sẽ hiện ngẫu nhiên 1 điều cũ trong mục biết ơn / điều đã làm được dưới đây. Tuyệt đối KHÔNG lấy từ nhật ký cảm xúc hay Thought Record.
              </p>
            </div>

            <button
              type="button"
              aria-pressed={settings.selfKindnessReminderEnabled}
              onClick={() => void handleToggleReminder()}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition-colors ${
                settings.selfKindnessReminderEnabled
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
              }`}
            >
              {settings.selfKindnessReminderEnabled ? (
                <>
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  <span>Đang bật</span>
                </>
              ) : (
                <>
                  <BellOff className="h-4 w-4" aria-hidden="true" />
                  <span>Đang tắt</span>
                </>
              )}
            </button>
          </section>

          {/* Today's 3 Entries */}
          <form
            onSubmit={(e) => void handleSaveTodayGratitude(e)}
            className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7"
          >
            <div>
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Hôm nay ({todayKey}): 3 điều biết ơn hoặc 3 điều mình đã làm được
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Chỉ cần 1 điều nhỏ xíu cũng rất đủ. Ngày nào mệt quá bạn hoàn toàn có thể bỏ qua mà không có nhắc nhở nặng nề.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {GRATITUDE_STARTER_EXAMPLES.map((ex) => (
                <span
                  key={ex}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] text-[var(--text-muted)]"
                >
                  Gợi ý: {ex}
                </span>
              ))}
            </div>

            <div className="space-y-3">
              {todayItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
                      #{idx + 1}
                    </span>
                    <select
                      aria-label={`Phân loại điều ${idx + 1}`}
                      value={item.kind}
                      onChange={(e) => {
                        const kind = e.target.value as 'gratitude' | 'achievement';
                        setTodayItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, kind } : row))
                        );
                      }}
                      className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="gratitude">Điều biết ơn</option>
                      <option value="achievement">Điều đã làm được</option>
                    </select>
                  </div>

                  <input
                    type="text"
                    maxLength={240}
                    aria-label={`Nội dung điều ${idx + 1}`}
                    value={item.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTodayItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, text: val } : row))
                      );
                    }}
                    placeholder="Viết một điều nhỏ hôm nay..."
                    className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
              ))}
            </div>

            <SafetyNotice text={combinedSafetyText} />

            {gratitudeNotice && (
              <p role="status" className="text-xs text-[var(--accent-primary)]">
                {gratitudeNotice}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
              <button
                type="button"
                onClick={() => void handleSkipToday()}
                className="min-h-[44px] rounded-xl px-4 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Hôm nay chưa viết được · Bỏ qua nhẹ nhàng
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-6 py-2 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Lưu ngày hôm nay</span>
              </button>
            </div>
          </form>

          {/* Gratitude History */}
          <section className="space-y-3">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Nhật ký biết ơn & việc đã làm ({entries.length})
            </h2>
            {entries.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-secondary)]">
                Chưa có bản ghi nào. Bắt đầu từ 1 điều nhỏ khi nào bạn thấy sẵn sàng nhé.
              </div>
            ) : (
              <div className="space-y-3">
                {entries.map((entry) => (
                  <article
                    key={entry.id}
                    className="space-y-2.5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                        {entry.dateKey}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEntryToDelete(entry)}
                        aria-label={`Xóa bản ghi ngày ${entry.dateKey}`}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 py-1 text-xs text-seal-text hover:bg-[var(--seal-tint)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </div>

                    {entry.skippedToday ? (
                      <p className="text-xs italic text-[var(--text-muted)]">
                        Hôm nay mình cho phép bản thân tạm nghỉ ghi.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-sm text-[var(--text-primary)]">
                        {entry.items.map((item) => (
                          <li key={item.id} className="flex items-start gap-2">
                            <span className="mt-0.5 rounded bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--accent-primary)]">
                              {item.kind === 'achievement' ? 'Đã làm' : 'Biết ơn'}
                            </span>
                            <span>{item.text}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(letterToDelete)}
        title="Xóa bức thư này?"
        description="Bức thư sẽ bị xóa khỏi thiết bị của bạn."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDeleteLetter()}
        onCancel={() => setLetterToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        title="Xóa bản ghi ngày này?"
        description="Bản ghi biết ơn/đã làm được sẽ bị xóa khỏi thiết bị."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDeleteEntry()}
        onCancel={() => setEntryToDelete(null)}
      />

      <TherapyDisclaimer />
    </div>
  );
};
