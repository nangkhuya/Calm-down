import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  Clock,
  Feather,
  History,
  ListChecks,
  Pause,
  Play,
  Plus,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Wind,
} from 'lucide-react';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog.tsx';
import { SafetyNotice, TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import {
  type BrowserNotificationPermission,
  dispatchGentleNotification,
  getNotificationPermission,
  requestNotificationPermission,
} from '../../reminders/notificationService.ts';
import {
  addWorryTimeItem,
  DEFAULT_WORRY_TIME_SETTINGS,
  deleteWorryTimeItem,
  deleteWorryTimeSession,
  getWorryTimeSettings,
  listWorryTimeItems,
  listWorryTimeSessions,
  saveWorryTimeSession,
  saveWorryTimeSettings,
  updateWorryTimeItem,
} from '../../../services/storage/therapyStorage.ts';
import type {
  WorryDisposition,
  WorryTimeItem,
  WorryTimeSessionEntry,
  WorryTimeSettings,
} from '../../../types/selfCare.ts';
import {
  emitWorryTimeUpdated,
  formatEndTime,
  isWithinWorryTimeWindow,
  WORRY_TIME_ADD_CONFIRMATION,
} from './worryTimeSchedule.ts';

type ActiveTab = 'box' | 'history';
type SessionPhase = 'idle' | 'active' | 'closed';

interface ItemDraftDecision {
  disposition: WorryDisposition;
  actionStep: string;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const WorryTimePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: ActiveTab = searchParams.get('tab') === 'history' ? 'history' : 'box';

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [settings, setSettings] = useState<WorryTimeSettings>(DEFAULT_WORRY_TIME_SETTINGS);
  const [items, setItems] = useState<WorryTimeItem[]>([]);
  const [sessions, setSessions] = useState<WorryTimeSessionEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick capture
  const [quickInput, setQuickInput] = useState('');
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<WorryTimeItem | null>(null);
  const [sessionToDelete, setSessionToDelete] = useState<WorryTimeSessionEntry | null>(null);

  // Notifications status
  const [notifPerm, setNotifPerm] = useState<BrowserNotificationPermission>(() =>
    getNotificationPermission()
  );
  const [notifStatusMessage, setNotifStatusMessage] = useState<string | null>(null);

  // Worry time active session
  const [sessionPhase, setSessionPhase] = useState<SessionPhase>('idle');
  const [sessionItems, setSessionItems] = useState<WorryTimeItem[]>([]);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [decisions, setDecisions] = useState<Record<string, ItemDraftDecision>>({});
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timeExpiredNotice, setTimeExpiredNotice] = useState(false);
  const [lastClosedSession, setLastClosedSession] = useState<WorryTimeSessionEntry | null>(null);
  const [releaseBreathCount, setReleaseBreathCount] = useState(0);

  const secondsLeftRef = useRef(20 * 60);
  const sessionStartedAtRef = useRef(0);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, allItems, allSessions] = await Promise.all([
        getWorryTimeSettings(),
        listWorryTimeItems(),
        listWorryTimeSessions(),
      ]);
      setSettings(cfg);
      setItems(allItems);
      setSessions(allSessions);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (searchParams.get('tab') === 'history') {
      setActiveTab('history');
    }
  }, [searchParams]);

  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'history' ? { tab: 'history' } : {});
  };

  const pendingItems = useMemo(
    () => items.filter((item) => item.disposition === 'pending'),
    [items]
  );

  const inWindowNow = useMemo(() => isWithinWorryTimeWindow(settings), [settings]);
  const endTimeLabel = useMemo(
    () => formatEndTime(settings.startTime, settings.durationMinutes),
    [settings.startTime, settings.durationMinutes]
  );

  // Countdown timer during active session
  useEffect(() => {
    if (sessionPhase !== 'active' || !timerRunning) return;
    const interval = window.setInterval(() => {
      const next = secondsLeftRef.current - 1;
      secondsLeftRef.current = Math.max(0, next);
      setSecondsLeft(secondsLeftRef.current);

      if (next <= 0) {
        window.clearInterval(interval);
        setTimerRunning(false);
        setTimeExpiredNotice(true);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sessionPhase, timerRunning]);

  const updateSettings = async (patch: Partial<WorryTimeSettings>) => {
    const updated = await saveWorryTimeSettings(patch);
    setSettings(updated);
    emitWorryTimeUpdated();
  };

  const handleToggleBrowserNotification = async () => {
    setNotifStatusMessage(null);
    const current = getNotificationPermission();
    setNotifPerm(current);

    if (current === 'unsupported') {
      setNotifStatusMessage(
        'Trình duyệt chưa hỗ trợ thông báo đẩy. AN TÂM sẽ nhắc nhẹ ngay khi bạn mở ứng dụng.'
      );
      return;
    }

    if (settings.browserNotificationEnabled) {
      await updateSettings({ browserNotificationEnabled: false });
      setNotifStatusMessage(
        'Đã tắt thông báo trình duyệt. Lời nhắc nhẹ khi mở app vẫn giữ nguyên.'
      );
      return;
    }

    const perm = await requestNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      await updateSettings({ browserNotificationEnabled: true, enabled: true });
      setNotifStatusMessage('Đã bật thông báo nhẹ nhàng khi đến khung giờ lo âu.');
    } else {
      await updateSettings({ browserNotificationEnabled: false });
      setNotifStatusMessage(
        'Chưa có quyền thông báo trình duyệt — không sao cả, AN TÂM sẽ hiện lời nhắc nhẹ khi bạn mở app.'
      );
    }
  };

  const handleSendTestNotif = async () => {
    const res = await dispatchGentleNotification({
      title: 'AN TÂM · Giờ lo âu',
      body: `Khung giờ ${settings.startTime}–${endTimeLabel} đã sẵn sàng để bạn mở hộp lo âu nhẹ nhàng.`,
      tag: 'antam-worry-time-test',
    });
    setNotifStatusMessage(
      res.sent
        ? 'Đã gửi một thông báo thử qua trình duyệt.'
        : 'Chưa thể gửi thông báo trình duyệt (chưa cấp quyền hoặc chưa hỗ trợ). AN TÂM vẫn nhắc trong app.'
    );
  };

  const handleQuickAddWorry = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickInput.trim();
    if (!clean) return;
    const saved = await addWorryTimeItem(clean);
    setItems((prev) => [saved, ...prev]);
    setQuickInput('');
    setAddedNotice(WORRY_TIME_ADD_CONFIRMATION);
    emitWorryTimeUpdated();
  };

  const handleStartWorryTimeSession = () => {
    const initialSeconds = settings.durationMinutes * 60;
    const initialDecisions: Record<string, ItemDraftDecision> = {};
    for (const item of pendingItems) {
      initialDecisions[item.id] = {
        disposition: 'pending',
        actionStep: item.actionStep ?? '',
      };
    }
    secondsLeftRef.current = initialSeconds;
    sessionStartedAtRef.current = Date.now();
    setSessionItems(pendingItems);
    setDecisions(initialDecisions);
    setReviewIdx(0);
    setSecondsLeft(initialSeconds);
    setTimerRunning(true);
    setTimeExpiredNotice(false);
    setReleaseBreathCount(0);
    setLastClosedSession(null);
    setSessionPhase('active');
  };

  const currentReviewItem = sessionItems[reviewIdx];
  const currentDecision = currentReviewItem
    ? decisions[currentReviewItem.id] ?? { disposition: 'pending' as WorryDisposition, actionStep: '' }
    : null;

  const setCurrentDisposition = (disposition: WorryDisposition) => {
    if (!currentReviewItem) return;
    setDecisions((prev) => ({
      ...prev,
      [currentReviewItem.id]: {
        disposition,
        actionStep: prev[currentReviewItem.id]?.actionStep ?? '',
      },
    }));
  };

  const setCurrentActionStep = (actionStep: string) => {
    if (!currentReviewItem) return;
    setDecisions((prev) => ({
      ...prev,
      [currentReviewItem.id]: {
        disposition: prev[currentReviewItem.id]?.disposition ?? 'actionable',
        actionStep,
      },
    }));
  };

  const handleCloseBoxSession = async () => {
    setTimerRunning(false);
    const snapshot: WorryTimeSessionEntry['itemsSnapshot'] = [];
    let actionableCount = 0;
    let outOfControlCount = 0;

    const updatedItems = [...items];

    for (const item of sessionItems) {
      const dec = decisions[item.id];
      if (!dec || dec.disposition === 'pending') {
        continue; // Keep unreviewed items pending for next time
      }
      if (dec.disposition === 'actionable') actionableCount += 1;
      if (dec.disposition === 'out_of_control') outOfControlCount += 1;

      snapshot.push({
        id: item.id,
        text: item.text,
        disposition: dec.disposition,
        actionStep: dec.disposition === 'actionable' ? dec.actionStep.trim() || undefined : undefined,
      });
    }

    const actualDuration = Math.max(
      1,
      Math.round((Date.now() - sessionStartedAtRef.current) / 1000)
    );

    const savedSession = await saveWorryTimeSession({
      durationSeconds: actualDuration,
      reviewedCount: snapshot.length,
      actionableCount,
      outOfControlCount,
      itemsSnapshot: snapshot,
    });

    for (const snap of snapshot) {
      const updated = await updateWorryTimeItem(snap.id, {
        disposition: snap.disposition,
        actionStep: snap.actionStep,
        resolvedAt: Date.now(),
        sessionId: savedSession.id,
      });
      if (updated) {
        const idx = updatedItems.findIndex((x) => x.id === updated.id);
        if (idx >= 0) updatedItems[idx] = updated;
      }
    }

    setItems(updatedItems);
    setSessions((prev) => [savedSession, ...prev]);
    setLastClosedSession(savedSession);
    setSessionPhase('closed');
    emitWorryTimeUpdated();
  };

  const handleConfirmDeleteItem = async () => {
    if (!itemToDelete) return;
    await deleteWorryTimeItem(itemToDelete.id);
    setItems((prev) => prev.filter((i) => i.id !== itemToDelete.id));
    setItemToDelete(null);
    emitWorryTimeUpdated();
  };

  const handleConfirmDeleteSession = async () => {
    if (!sessionToDelete) return;
    await deleteWorryTimeSession(sessionToDelete.id);
    setSessions((prev) => prev.filter((s) => s.id !== sessionToDelete.id));
    setSessionToDelete(null);
    emitWorryTimeUpdated();
  };

  const formatDate = (ts: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));

  const safetyCheckText = useMemo(() => {
    const actionText = currentDecision?.actionStep ?? '';
    return `${quickInput}\n${actionText}`;
  }, [quickInput, currentDecision]);

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/care"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Chăm sóc tâm</span>
        </Link>

        <div
          role="tablist"
          aria-label="Chọn Hộp Giờ lo âu hoặc Lịch sử"
          className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'box'}
            onClick={() => switchTab('box')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
              activeTab === 'box'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hộp & Giờ lo âu</span>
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
            <span>Lịch sử ({sessions.length})</span>
          </button>
        </div>
      </div>

      <header>
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          Giờ lo âu (CBT)
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          Thay vì để nỗi lo kéo đi cả ngày, bạn có thể gửi tạm nó vào hộp và hẹn một khung giờ cố định để xem xét bình tĩnh.
        </p>
      </header>

      {loading ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
          Đang đọc dữ liệu từ thiết bị...
        </div>
      ) : activeTab === 'box' ? (
        sessionPhase === 'active' ? (
          /* ACTIVE WORRY TIME REVIEW SESSION */
          <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] px-4 py-2 font-mono-tabular text-2xl font-semibold text-[var(--accent-primary)]">
                  {formatClock(secondsLeft)}
                </div>
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  disabled={secondsLeft === 0}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
                >
                  {timerRunning ? (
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
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setSessionPhase('idle');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dừng</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCloseBoxSession()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đóng hộp & Lưu</span>
                </button>
              </div>
            </div>

            {timeExpiredNotice && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-primary)]/45 bg-[var(--bg-canvas)] p-4 text-sm"
              >
                <span className="text-[var(--text-primary)]">
                  Đã hết khung giờ lo âu hôm nay rồi. Bạn có thể đóng hộp ngay để nghỉ ngơi nhé.
                </span>
                <button
                  type="button"
                  onClick={() => void handleCloseBoxSession()}
                  className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)]"
                >
                  Đóng hộp ngay
                </button>
              </div>
            )}

            {sessionItems.length === 0 ? (
              <div className="space-y-4 py-6 text-center">
                <p className="font-serif-zen text-2xl text-[var(--text-primary)]">
                  Hộp lo âu đang trống nhẹ nhàng
                </p>
                <p className="text-sm text-[var(--text-secondary)]">
                  Không có điều nào đang chờ cần duyệt. Bạn có thể đóng hộp hoặc hít thở vài nhịp bình yên.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCloseBoxSession()}
                  className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)]"
                >
                  Đóng hộp
                </button>
              </div>
            ) : currentReviewItem ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="font-mono-tabular font-medium text-[var(--accent-primary)]">
                    Mục {reviewIdx + 1} / {sessionItems.length}
                  </span>
                  <span>Ghi lúc {formatDate(currentReviewItem.createdAt)}</span>
                </div>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
                  <p className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                    “{currentReviewItem.text}”
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={currentDecision?.disposition === 'actionable'}
                    onClick={() => setCurrentDisposition('actionable')}
                    className={`flex min-h-[60px] items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                      currentDecision?.disposition === 'actionable'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                    }`}
                  >
                    <ListChecks className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                    <div>
                      <div className="text-sm font-medium">Mình làm được gì đó</div>
                      <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        Viết ra 1 bước hành động nhỏ, vừa sức.
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-pressed={currentDecision?.disposition === 'out_of_control'}
                    onClick={() => setCurrentDisposition('out_of_control')}
                    className={`flex min-h-[60px] items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                      currentDecision?.disposition === 'out_of_control'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                    }`}
                  >
                    <Feather className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                    <div>
                      <div className="text-sm font-medium">Ngoài tầm kiểm soát</div>
                      <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        Gợi ý thở nhẹ và tạm thả đi lúc này.
                      </div>
                    </div>
                  </button>
                </div>

                {currentDecision?.disposition === 'actionable' && (
                  <div className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                    <label
                      htmlFor="worry-action-step"
                      className="block text-xs font-medium text-[var(--text-primary)]"
                    >
                      1 bước hành động nhỏ nhất bạn có thể làm là gì?
                    </label>
                    <input
                      id="worry-action-step"
                      type="text"
                      maxLength={300}
                      value={currentDecision.actionStep}
                      onChange={(e) => setCurrentActionStep(e.target.value)}
                      placeholder="Ví dụ: Sáng mai nhắn hỏi lại đồng nghiệp lúc 9h..."
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                )}

                {currentDecision?.disposition === 'out_of_control' && (
                  <div className="space-y-3 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                      <Wind className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                      <span>Thở chậm một nhịp và nhẹ nhàng thả điều này xuống</span>
                    </div>
                    <p>
                      Khi một chuyện nằm ngoài khả năng xoay xở hiện tại, bạn không cần tiếp tục gồng mình suy nghĩ về nó. Hãy hít vào 4 giây và thở ra dài 6 giây vài lần.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReleaseBreathCount((c) => c + 1)}
                        className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]"
                      >
                        {releaseBreathCount === 0
                          ? 'Thở ra 1 nhịp thả lỏng'
                          : `Đã thở thả lỏng ${releaseBreathCount} nhịp`}
                      </button>
                      <Link
                        to="/care/stabilize"
                        className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--accent-primary)]"
                      >
                        Mở bài thở ổn định
                      </Link>
                    </div>
                  </div>
                )}

                <SafetyNotice text={safetyCheckText} />

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (reviewIdx < sessionItems.length - 1) {
                        setReviewIdx((i) => i + 1);
                      } else {
                        void handleCloseBoxSession();
                      }
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <SkipForward className="h-4 w-4" aria-hidden="true" />
                    <span>Bỏ qua mục này</span>
                  </button>

                  {reviewIdx < sessionItems.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setReviewIdx((i) => i + 1)}
                      className="min-h-[48px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      Sang mục tiếp theo
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleCloseBoxSession()}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      <Archive className="h-4 w-4" aria-hidden="true" />
                      <span>Đóng hộp & Lưu phiên</span>
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        ) : sessionPhase === 'closed' && lastClosedSession ? (
          /* CLOSED SESSION SUMMARY */
          <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <Archive className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-serif-zen text-3xl font-medium text-[var(--text-primary)]">
              Đã đóng hộp lo âu hôm nay
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Bạn đã xem qua {lastClosedSession.reviewedCount} điều bận tâm ({lastClosedSession.actionableCount} điều có bước hành động nhỏ, {lastClosedSession.outOfControlCount} điều ngoài tầm kiểm soát để thả đi). Phần thời gian còn lại trong ngày, tâm trí bạn được phép nghỉ ngơi.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setSessionPhase('idle')}
                className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)]"
              >
                Quay lại Hộp lo âu
              </button>
              <button
                type="button"
                onClick={() => {
                  setSessionPhase('idle');
                  switchTab('history');
                }}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)]"
              >
                Xem lịch sử đóng hộp
              </button>
            </div>
          </section>
        ) : (
          /* IDLE: SCHEDULE SETTINGS + QUICK CAPTURE + PENDING BOX */
          <div className="space-y-6">
            {/* Quick Capture Box */}
            <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
              <div>
                <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                  Gửi tạm một điều lo nghĩ vào hộp
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Ghi nhanh một dòng mỗi khi chợt bận tâm trong ngày để đầu óc rảnh rang quay về hiện tại.
                </p>
              </div>

              <form onSubmit={(e) => void handleQuickAddWorry(e)} className="flex flex-col gap-3 sm:flex-row">
                <label htmlFor="worry-time-quick-input" className="sr-only">
                  Ghi nhanh điều lo nghĩ
                </label>
                <input
                  id="worry-time-quick-input"
                  type="text"
                  maxLength={300}
                  value={quickInput}
                  onChange={(e) => {
                    setQuickInput(e.target.value);
                    if (addedNotice) setAddedNotice(null);
                  }}
                  placeholder="Viết một dòng ngắn điều bạn đang bận tâm..."
                  className="min-h-[48px] flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="submit"
                  disabled={!quickInput.trim()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Gửi vào hộp</span>
                </button>
              </form>

              {addedNotice && (
                <p
                  role="status"
                  className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--accent-primary)]"
                >
                  {addedNotice}
                </p>
              )}

              <SafetyNotice text={quickInput} />
            </section>

            {/* Fixed Daily Worry Time Schedule */}
            <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                    Khung giờ lo âu cố định mỗi ngày
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Ví dụ 18:00–18:20. Nhắc bằng thông báo trình duyệt nếu bạn cho phép; nếu không, app chỉ nhắc nhẹ khi mở app.
                  </p>
                </div>

                <button
                  type="button"
                  aria-pressed={settings.enabled}
                  onClick={() => void updateSettings({ enabled: !settings.enabled })}
                  className={`min-h-[44px] rounded-xl border px-4 py-2 text-xs font-medium transition-colors ${
                    settings.enabled
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                  }`}
                >
                  {settings.enabled ? 'Đang bật khung giờ' : 'Bật lịch hằng ngày'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <label
                    htmlFor="worry-time-start"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Giờ bắt đầu mỗi ngày
                  </label>
                  <div className="mt-2 flex items-center gap-3">
                    <input
                      id="worry-time-start"
                      type="time"
                      value={settings.startTime}
                      onChange={(e) => {
                        if (e.target.value) {
                          void updateSettings({ startTime: e.target.value });
                        }
                      }}
                      className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono-tabular text-sm text-[var(--text-primary)]"
                    />
                    <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                      → {endTimeLabel}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    Thời lượng phiên
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[10, 15, 20, 30].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        aria-pressed={settings.durationMinutes === mins}
                        onClick={() => void updateSettings({ durationMinutes: mins })}
                        className={`min-h-[44px] flex-1 rounded-xl border px-3 py-2 font-mono-tabular text-xs font-medium transition-colors ${
                          settings.durationMinutes === mins
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        {mins} phút
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="space-y-0.5 text-xs">
                  <div className="font-medium text-[var(--text-primary)]">
                    Thông báo trình duyệt (tùy chọn)
                  </div>
                  <p className="text-[var(--text-muted)]">
                    {notifPerm === 'granted' && settings.browserNotificationEnabled
                      ? 'Đã cấp quyền và đang bật nhắc nhẹ đúng giờ.'
                      : 'Nếu chưa bật, AN TÂM chỉ nhắc nhẹ trên màn hình khi bạn mở app.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={settings.browserNotificationEnabled}
                    onClick={() => void handleToggleBrowserNotification()}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                      settings.browserNotificationEnabled
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    }`}
                  >
                    {settings.browserNotificationEnabled ? (
                      <Bell className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {settings.browserNotificationEnabled ? 'Đang bật thông báo' : 'Bật thông báo'}
                    </span>
                  </button>

                  {settings.browserNotificationEnabled && notifPerm === 'granted' && (
                    <button
                      type="button"
                      onClick={() => void handleSendTestNotif()}
                      className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]"
                    >
                      Gửi thử
                    </button>
                  )}
                </div>
              </div>

              {notifStatusMessage && (
                <p role="status" className="text-xs text-[var(--accent-primary)]">
                  {notifStatusMessage}
                </p>
              )}
            </section>

            {/* Pending Worry Box & Start Session CTA */}
            <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                    Đang chờ trong hộp ({pendingItems.length})
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {inWindowNow
                      ? `Đang trong khung giờ lo âu (${settings.startTime}–${endTimeLabel}). Bạn có thể mở hộp ngay lúc này.`
                      : 'Bạn có thể đợi đến khung giờ đã hẹn hoặc mở hộp ngay nếu thấy sẵn sàng.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleStartWorryTimeSession}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Bắt đầu Giờ lo âu ({settings.durationMinutes} phút)</span>
                </button>
              </div>

              {pendingItems.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-secondary)]">
                  Hộp hiện chưa có điều nào đang chờ. Khi nào chợt lo nghĩ trong ngày, bạn cứ gửi vào đây một dòng nhé.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                  {pendingItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm text-[var(--text-primary)]">{item.text}</p>
                        <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          Gửi vào lúc {formatDate(item.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setItemToDelete(item)}
                        aria-label="Xóa mục lo âu"
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-[#B85454] hover:bg-[#B85454]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )
      ) : sessions.length === 0 ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
          <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
            Chưa có phiên Giờ lo âu nào được đóng hộp
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
            Sau mỗi lần duyệt các điều trong hộp và nhấn “Đóng hộp”, bản ghi sẽ xuất hiện ở đây để bạn nhìn lại các bước hành động nhỏ đã chọn.
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => switchTab('box')}
              className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)]"
            >
              Về Hộp & Giờ lo âu
            </button>
          </div>
        </div>
      ) : (
        <section className="space-y-4">
          {sessions.map((s) => (
            <article
              key={s.id}
              className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-mono-tabular text-xs text-[var(--text-muted)]">
                    {formatDate(s.timestamp)} · {formatClock(s.durationSeconds)}
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg bg-[var(--accent-primary)]/15 px-2.5 py-1 font-medium text-[var(--accent-primary)]">
                      Đã duyệt {s.reviewedCount} mục
                    </span>
                    <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[var(--text-secondary)]">
                      Làm được gì đó: {s.actionableCount}
                    </span>
                    <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[var(--text-secondary)]">
                      Ngoài tầm kiểm soát: {s.outOfControlCount}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSessionToDelete(s)}
                  aria-label="Xóa lịch sử phiên Giờ lo âu"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs text-[#B85454] hover:bg-[#B85454]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xóa</span>
                </button>
              </div>

              {s.itemsSnapshot.length > 0 && (
                <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3">
                  {s.itemsSnapshot.map((snap) => (
                    <div
                      key={snap.id}
                      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-[var(--text-primary)]">{snap.text}</span>
                        <span className="shrink-0 text-[var(--accent-primary)]">
                          {snap.disposition === 'actionable' ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Làm được gì đó
                            </span>
                          ) : (
                            'Ngoài tầm kiểm soát'
                          )}
                        </span>
                      </div>
                      {snap.actionStep && (
                        <p className="mt-1 text-[var(--text-secondary)]">
                          Bước nhỏ: {snap.actionStep}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(itemToDelete)}
        title="Xóa mục lo âu này?"
        description="Nội dung sẽ được xóa khỏi hộp trên thiết bị của bạn."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDeleteItem()}
        onCancel={() => setItemToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(sessionToDelete)}
        title="Xóa bản ghi phiên Giờ lo âu này?"
        description="Lịch sử phiên đóng hộp này sẽ bị xóa khỏi thiết bị."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDeleteSession()}
        onCancel={() => setSessionToDelete(null)}
      />

      <TherapyDisclaimer />
    </div>
  );
};
