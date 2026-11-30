import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Clock,
  Edit3,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import type { ReminderActivity } from '../../types/index.ts';
import { isValidTimeSlot, normalizeTimes } from './reminderEngine.ts';

function formatClockFromTimestamp(ts: number): string {
  const date = new Date(ts);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export const RemindersPage: React.FC = () => {
  const {
    state,
    notificationPermission,
    progress,
    nextReminder,
    toggleActivityEnabled,
    updateActivity,
    addCustomActivity,
    deleteActivity,
    toggleCompletedToday,
    snooze10Minutes,
    openPracticeModal,
    toggleBrowserNotifications,
    sendTestNotification,
  } = useReminders();

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add custom activity form state
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newTimeInput, setNewTimeInput] = useState('09:00');
  const [newTimes, setNewTimes] = useState<string[]>(['09:00']);
  const [newCustomMessage, setNewCustomMessage] = useState('');

  // Per-card inline time adder & editor state
  const [addingTimeForId, setAddingTimeForId] = useState<string | null>(null);
  const [pendingTimeValue, setPendingTimeValue] = useState('12:00');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCustomMessage, setEditCustomMessage] = useState('');
  const [activityToDelete, setActivityToDelete] = useState<ReminderActivity | null>(null);

  const completedSet = new Set(state.daily.completedIds);
  const nowMs = Date.now();

  const handleToggleBrowserNotification = async () => {
    const res = await toggleBrowserNotifications();
    setStatusMessage(res.message);
  };

  const handleSendTest = async () => {
    const res = await sendTestNotification();
    setStatusMessage(res.message);
  };

  const handleAddNewTimeSlot = () => {
    if (!isValidTimeSlot(newTimeInput)) return;
    setNewTimes((prev) => normalizeTimes([...prev, newTimeInput]));
  };

  const handleCreateActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addCustomActivity({
      title: newTitle,
      description: newDescription,
      times: newTimes.length > 0 ? newTimes : ['09:00'],
      customMessage: newCustomMessage,
    });
    setNewTitle('');
    setNewDescription('');
    setNewTimeInput('09:00');
    setNewTimes(['09:00']);
    setNewCustomMessage('');
    setShowAddForm(false);
    setStatusMessage('Đã thêm hoạt động nhắc lịch mới vào thiết bị của bạn.');
  };

  const handleAddSlotToActivity = (activity: ReminderActivity) => {
    if (!isValidTimeSlot(pendingTimeValue)) return;
    updateActivity(activity.id, {
      times: normalizeTimes([...activity.times, pendingTimeValue]),
    });
    setAddingTimeForId(null);
  };

  const handleRemoveSlotFromActivity = (activity: ReminderActivity, slot: string) => {
    updateActivity(activity.id, {
      times: activity.times.filter((t) => t !== slot),
    });
  };

  const startEditing = (activity: ReminderActivity) => {
    setEditingId(activity.id);
    setEditTitle(activity.title);
    setEditDescription(activity.description);
    setEditCustomMessage(activity.customMessage);
  };

  const handleSaveEdit = (e: React.FormEvent, activityId: string) => {
    e.preventDefault();
    updateActivity(activityId, {
      title: editTitle,
      description: editDescription,
      customMessage: editCustomMessage,
    });
    setEditingId(null);
  };

  const handleConfirmDelete = () => {
    if (!activityToDelete) return;
    deleteActivity(activityToDelete.id);
    setActivityToDelete(null);
    setStatusMessage('Đã xóa hoạt động tùy chỉnh khỏi danh sách.');
  };

  const notificationStateText =
    notificationPermission === 'unsupported'
      ? 'Trình duyệt không hỗ trợ thông báo hệ thống'
      : notificationPermission === 'denied'
        ? 'Quyền thông báo trình duyệt đang bị chặn'
        : state.browserNotificationEnabled && notificationPermission === 'granted'
          ? 'Đang bật thông báo trình duyệt'
          : 'Đang tắt · chỉ nhắc nhẹ khi mở ứng dụng';

  return (
    <div className="animate-view-enter space-y-8">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="font-serif-zen text-4xl font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]">
            Nhắc lịch chánh niệm
          </h1>
          <p className="mt-2 text-base leading-relaxed text-[#6E665B] dark:text-[var(--text-secondary)]">
            Sắp xếp những điểm dừng dịu dàng trong ngày để quay về với hơi thở, thiên nhiên và sự lắng dịu.
          </p>
          <p className="mt-2 text-xs text-[#6E665B] dark:text-[var(--text-muted)]">
            Chỉ lưu cục bộ trên thiết bị · Không gửi tới AI · Bỏ lỡ giờ nhắc cũng không sao
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex min-h-[44px] w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#4E6352] px-5 py-2.5 text-sm font-medium text-[#FDFBF7] transition-colors hover:bg-[#3F5243] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)] dark:hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{showAddForm ? 'Đóng khung thêm' : 'Thêm hoạt động'}</span>
        </button>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#4E6352]/35 bg-[#F7F3EA] px-4 py-3 text-sm text-[#1F1D1A] dark:border-[var(--accent-primary)]/35 dark:bg-[var(--bg-surface)] dark:text-[var(--text-primary)]"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Đóng thông báo trạng thái"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#6E665B] hover:text-[#1F1D1A] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Daily Rhythm Summary & Browser Notification Setting */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border border-[#DED6C6] bg-[#F7F3EA] p-6 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)] lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif-zen text-2xl font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]">
              Nhịp thực hành hôm nay
            </h2>
            <span className="font-mono-tabular text-sm font-medium text-[#4E6352] dark:text-[var(--accent-primary)]">
              Đã thực hành {progress.completed}/{progress.total} hôm nay
            </span>
          </div>

          <div
            className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#DED6C6]/65 dark:bg-[var(--bg-canvas)]"
            role="progressbar"
            aria-valuenow={progress.completed}
            aria-valuemin={0}
            aria-valuemax={Math.max(progress.total, 1)}
            aria-label="Tiến độ thực hành chánh niệm trong ngày"
          >
            <div
              className="h-full rounded-full bg-[#4E6352] transition-all duration-300 dark:bg-[var(--accent-primary)]"
              style={{ width: `${Math.round(progress.ratio * 100)}%` }}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#6E665B] dark:text-[var(--text-secondary)]">
            {nextReminder ? (
              <>
                <Clock className="h-3.5 w-3.5 text-[#4E6352] dark:text-[var(--accent-primary)]" aria-hidden="true" />
                <span>
                  Nhịp nhắc tiếp theo lúc{' '}
                  <strong className="font-mono-tabular font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]">
                    {nextReminder.time}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>{nextReminder.activity.title}</span>
              </>
            ) : (
              <span>
                Không còn giờ nhắc nào sắp tới trong hôm nay. Bạn có thể tự chọn thực hành bất cứ lúc nào thấy thoải mái.
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-[#DED6C6] bg-[#F7F3EA] p-6 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)]">
          <div>
            <div className="flex items-center gap-2 text-[#4E6352] dark:text-[var(--accent-primary)]">
              {state.browserNotificationEnabled && notificationPermission === 'granted' ? (
                <Bell className="h-4 w-4" aria-hidden="true" />
              ) : (
                <BellOff className="h-4 w-4" aria-hidden="true" />
              )}
              <h2 className="font-serif-zen text-xl font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]">
                Thông báo trình duyệt
              </h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#6E665B] dark:text-[var(--text-secondary)]">
              {notificationStateText}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleBrowserNotification()}
              disabled={notificationPermission === 'unsupported'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                state.browserNotificationEnabled && notificationPermission === 'granted'
                  ? 'border-[#4E6352] bg-[#4E6352] text-[#FDFBF7] dark:border-[var(--accent-primary)] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)]'
                  : 'border-[#DED6C6] bg-[#FDFBF7] text-[#1F1D1A] hover:border-[#4E6352]/45 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]'
              }`}
            >
              <span>
                {state.browserNotificationEnabled && notificationPermission === 'granted'
                  ? 'Đang bật · Nhấn để tắt'
                  : 'Bật thông báo trình duyệt'}
              </span>
            </button>

            {state.browserNotificationEnabled && notificationPermission === 'granted' && (
              <button
                type="button"
                onClick={() => void handleSendTest()}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-3 py-1.5 text-xs text-[#6E665B] transition-colors hover:text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]"
              >
                Thử thông báo
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Add Custom Activity Form */}
      {showAddForm && (
        <section className="rounded-3xl border border-[#DED6C6] bg-[#FBF9F4] p-6 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)] sm:p-8">
          <h2 className="font-serif-zen text-2xl font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]">
            Thêm hoạt động chánh niệm mới
          </h2>
          <form onSubmit={handleCreateActivity} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-activity-title"
                  className="block text-xs font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]"
                >
                  Tên hoạt động
                </label>
                <input
                  id="new-activity-title"
                  type="text"
                  required
                  maxLength={60}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ví dụ: Uống trà chậm rãi, Vươn vai..."
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-3.5 py-2 text-sm text-[#1F1D1A] placeholder:text-[#6E665B]/70 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="new-activity-desc"
                  className="block text-xs font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]"
                >
                  Mô tả ngắn (tùy chọn)
                </label>
                <input
                  id="new-activity-desc"
                  type="text"
                  maxLength={120}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Nhắc nhỏ ý nghĩa của khoảng dừng này..."
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-3.5 py-2 text-sm text-[#1F1D1A] placeholder:text-[#6E665B]/70 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]">
                Các mốc giờ nhắc trong ngày
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {newTimes.map((time) => (
                  <span
                    key={time}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DED6C6] bg-[#F7F3EA] px-3 py-1 font-mono-tabular text-xs font-medium text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                  >
                    <span>{time}</span>
                    {newTimes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setNewTimes((prev) => prev.filter((t) => t !== time))}
                        aria-label={`Bỏ mốc giờ ${time}`}
                        className="text-[#6E665B] hover:text-[#1F1D1A] dark:text-[var(--text-secondary)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </span>
                ))}

                <div className="inline-flex items-center gap-1.5">
                  <label htmlFor="new-activity-time" className="sr-only">
                    Chọn giờ nhắc mới
                  </label>
                  <input
                    id="new-activity-time"
                    type="time"
                    value={newTimeInput}
                    onChange={(e) => setNewTimeInput(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-2.5 font-mono-tabular text-xs text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddNewTimeSlot}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-3 py-1 text-xs font-medium text-[#1F1D1A] hover:border-[#4E6352]/45 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Thêm giờ</span>
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="new-activity-msg"
                className="block text-xs font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]"
              >
                Câu nhắc êm ái tùy chỉnh
              </label>
              <textarea
                id="new-activity-msg"
                rows={2}
                maxLength={220}
                value={newCustomMessage}
                onChange={(e) => setNewCustomMessage(e.target.value)}
                placeholder="Ví dụ: Dừng lại một chút, cảm nhận hơi ấm của tách trà trên tay..."
                className="mt-1.5 w-full rounded-xl border border-[#DED6C6] bg-[#FDFBF7] p-3 text-sm text-[#1F1D1A] placeholder:text-[#6E665B]/70 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[42px] rounded-xl px-4 py-2 text-xs text-[#6E665B] hover:text-[#1F1D1A] dark:text-[var(--text-secondary)]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-[#4E6352] px-5 py-2 text-xs font-medium text-[#FDFBF7] transition-colors hover:bg-[#3F5243] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)] dark:hover:bg-[var(--accent-hover)]"
              >
                Lưu hoạt động
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Mindful Activities List */}
      <section aria-labelledby="activities-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="activities-heading"
            className="font-serif-zen text-2xl font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]"
          >
            Các nhịp thực hành trong ngày
          </h2>
          <span className="font-mono-tabular text-xs text-[#6E665B] dark:text-[var(--text-muted)]">
            {state.activities.length} hoạt động
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {state.activities.map((activity) => {
            const isCompleted = completedSet.has(activity.id);
            const isEditing = editingId === activity.id;
            const snoozeTarget = state.daily.snoozedUntil[activity.id];
            const isSnoozed = typeof snoozeTarget === 'number' && snoozeTarget > nowMs;

            return (
              <article
                key={activity.id}
                className={`flex flex-col justify-between rounded-3xl border p-6 transition-colors ${
                  isCompleted
                    ? 'border-[#4E6352]/40 bg-[#FBF9F4] dark:border-[var(--accent-primary)]/45 dark:bg-[var(--bg-surface)]'
                    : activity.enabled
                      ? 'border-[#DED6C6] bg-[#F7F3EA] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-surface)]'
                      : 'border-[#DED6C6]/75 bg-[#FDFBF7] opacity-80 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)]'
                }`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, activity.id)}
                    className="space-y-3"
                  >
                    <div>
                      <label
                        htmlFor={`edit-title-${activity.id}`}
                        className="block text-xs text-[#6E665B] dark:text-[var(--text-secondary)]"
                      >
                        Tên hoạt động
                      </label>
                      <input
                        id={`edit-title-${activity.id}`}
                        type="text"
                        required
                        maxLength={60}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-3 py-1.5 text-sm text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-desc-${activity.id}`}
                        className="block text-xs text-[#6E665B] dark:text-[var(--text-secondary)]"
                      >
                        Mô tả ngắn
                      </label>
                      <input
                        id={`edit-desc-${activity.id}`}
                        type="text"
                        maxLength={120}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-3 py-1.5 text-sm text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-msg-${activity.id}`}
                        className="block text-xs text-[#6E665B] dark:text-[var(--text-secondary)]"
                      >
                        Câu nhắc êm ái
                      </label>
                      <textarea
                        id={`edit-msg-${activity.id}`}
                        rows={2}
                        maxLength={220}
                        value={editCustomMessage}
                        onChange={(e) => setEditCustomMessage(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DED6C6] bg-[#FDFBF7] p-3 text-sm text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs text-[#6E665B] hover:text-[#1F1D1A] dark:text-[var(--text-secondary)]"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="min-h-[40px] rounded-xl bg-[#4E6352] px-4 py-1.5 text-xs font-medium text-[#FDFBF7] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)]"
                      >
                        Lưu thay đổi
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      {/* Card Top: Title + Toggle Switch */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-serif-zen text-2xl font-medium text-[#1F1D1A] dark:text-[var(--text-primary)]">
                              {activity.title}
                            </h3>
                            {isCompleted && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4E6352] dark:text-[var(--accent-primary)]">
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Đã thực hành</span>
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#6E665B] dark:text-[var(--text-secondary)]">
                            {activity.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={activity.enabled}
                          aria-label={`Bật hoặc tắt nhắc lịch cho ${activity.title}`}
                          onClick={() => toggleActivityEnabled(activity.id)}
                          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-end"
                        >
                          <span
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                              activity.enabled
                                ? 'bg-[#4E6352] dark:bg-[var(--accent-primary)]'
                                : 'bg-[#DED6C6] dark:bg-white/15'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-[#FDFBF7] transition-transform ${
                                activity.enabled ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </span>
                        </button>
                      </div>

                      {/* Scheduled Times */}
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {activity.times.length === 0 ? (
                          <span className="text-xs text-[#6E665B] dark:text-[var(--text-muted)]">
                            Chưa đặt mốc giờ
                          </span>
                        ) : (
                          activity.times.map((slot) => (
                            <span
                              key={slot}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DED6C6] bg-[#FDFBF7] px-2.5 py-1 font-mono-tabular text-xs font-medium text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                            >
                              <span>{slot}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveSlotFromActivity(activity, slot)}
                                aria-label={`Xóa giờ ${slot} của ${activity.title}`}
                                className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-[#6E665B] hover:text-[#1F1D1A] dark:text-[var(--text-secondary)]"
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </span>
                          ))
                        )}

                        {addingTimeForId === activity.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <label htmlFor={`add-time-${activity.id}`} className="sr-only">
                              Chọn giờ nhắc thêm cho {activity.title}
                            </label>
                            <input
                              id={`add-time-${activity.id}`}
                              type="time"
                              value={pendingTimeValue}
                              onChange={(e) => setPendingTimeValue(e.target.value)}
                              className="min-h-[34px] rounded-lg border border-[#DED6C6] bg-[#FDFBF7] px-2 font-mono-tabular text-xs text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddSlotToActivity(activity)}
                              className="min-h-[34px] rounded-lg bg-[#4E6352] px-2.5 text-xs font-medium text-[#FDFBF7] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)]"
                            >
                              Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddingTimeForId(null)}
                              aria-label="Hủy thêm giờ"
                              className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-[#6E665B]"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setAddingTimeForId(activity.id);
                              setPendingTimeValue('12:00');
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-dashed border-[#DED6C6] px-2.5 py-1 text-xs text-[#6E665B] transition-colors hover:border-[#4E6352]/45 hover:text-[#1F1D1A] dark:border-[var(--border-hairline)] dark:text-[var(--text-secondary)] dark:hover:text-[var(--text-primary)]"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            <span>Thêm giờ</span>
                          </button>
                        )}
                      </div>

                      {/* Custom Reminder Message */}
                      {activity.customMessage && (
                        <p className="mt-3 border-t border-[#DED6C6]/70 pt-3 text-xs italic leading-relaxed text-[#6E665B] dark:border-[var(--border-hairline)] dark:text-[var(--text-secondary)]">
                          “{activity.customMessage}”
                        </p>
                      )}

                      {isSnoozed && (
                        <p className="mt-2 font-mono-tabular text-xs text-[#4E6352] dark:text-[var(--accent-primary)]">
                          Sẽ nhắc lại lúc {formatClockFromTimestamp(snoozeTarget)}
                        </p>
                      )}
                    </div>

                    {/* Action Row */}
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#DED6C6]/70 pt-4 dark:border-[var(--border-hairline)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleCompletedToday(activity.id)}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                            isCompleted
                              ? 'border-[#4E6352] bg-[#4E6352] text-[#FDFBF7] dark:border-[var(--accent-primary)] dark:bg-[var(--accent-primary)] dark:text-[var(--accent-text)]'
                              : 'border-[#DED6C6] bg-[#FDFBF7] text-[#1F1D1A] hover:border-[#4E6352]/45 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isCompleted ? 'Đã thực hành' : 'Đánh dấu đã xong'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openPracticeModal(activity)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DED6C6] bg-[#FDFBF7] px-3 py-1.5 text-xs font-medium text-[#1F1D1A] transition-colors hover:border-[#4E6352]/45 dark:border-[var(--border-hairline)] dark:bg-[var(--bg-canvas)] dark:text-[var(--text-primary)]"
                        >
                          <Play className="h-3.5 w-3.5 text-[#4E6352] dark:text-[var(--accent-primary)]" aria-hidden="true" />
                          <span>Thực hành ngay</span>
                        </button>

                        {!isCompleted && activity.enabled && (
                          <button
                            type="button"
                            onClick={() => {
                              snooze10Minutes(activity.id);
                              setStatusMessage(
                                `Đã hẹn nhắc lại "${activity.title}" sau 10 phút.`
                              );
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs text-[#6E665B] transition-colors hover:bg-black/5 hover:text-[#1F1D1A] dark:text-[var(--text-secondary)] dark:hover:bg-white/5 dark:hover:text-[var(--text-primary)]"
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>+10 phút</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditing(activity)}
                          aria-label={`Chỉnh sửa ${activity.title}`}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#6E665B] transition-colors hover:bg-black/5 hover:text-[#1F1D1A] dark:text-[var(--text-secondary)] dark:hover:bg-white/5 dark:hover:text-[var(--text-primary)]"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        {!activity.isDefault && (
                          <button
                            type="button"
                            onClick={() => setActivityToDelete(activity)}
                            aria-label={`Xóa ${activity.title}`}
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#B85454] transition-colors hover:bg-[#B85454]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(activityToDelete)}
        title="Xóa hoạt động nhắc lịch này?"
        description="Hoạt động tùy chỉnh và các mốc giờ của nó sẽ bị xóa khỏi thiết bị."
        confirmLabel="Xóa"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setActivityToDelete(null)}
      />
    </div>
  );
};
