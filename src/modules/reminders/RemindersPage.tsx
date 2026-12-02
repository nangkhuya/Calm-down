import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Clock,
  Edit3,
  Play,
  Plus,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  GardenIcon,
  MealIcon,
  MeditationIcon,
  TeaIcon,
} from '../../components/artwork/index.ts';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';
import { HorizontalCardCarousel } from '../../components/layout/HorizontalCardCarousel.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import type { ReminderActivity } from '../../types/index.ts';
import { isValidTimeSlot, normalizeTimes } from './reminderEngine.ts';
import { getReminderSoundOption } from './reminderSoundService.ts';

function renderActivityBadgeIcon(activity: ReminderActivity): React.ReactNode {
  if (activity.id === 'mind-garden' || activity.targetRoute === '/care') {
    return <GardenIcon className="h-4 w-4 shrink-0 text-sage-deep" />;
  }
  if (
    /ăn\s*(cơm|uống|chậm|có biết)|uống\s*(nước|một ngụm|trà)/i.test(activity.title) ||
    activity.targetRoute?.includes('daily=an') ||
    activity.targetRoute?.includes('daily=uong')
  ) {
    return <MealIcon className="h-4 w-4 shrink-0 text-sage-deep" />;
  }
  if (activity.id === 'sit-breathe' || activity.targetRoute === '/practice') {
    return <MeditationIcon className="h-4 w-4 shrink-0 text-sage-deep" />;
  }
  if (activity.id === 'listen-sutra' || activity.targetRoute === '/sanctuary') {
    return <TeaIcon className="h-4 w-4 shrink-0 text-sage-deep" />;
  }
  return null;
}

function formatClockFromTimestamp(ts: number): string {
  const date = new Date(ts);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export const RemindersPage: React.FC = () => {
  const {
    state,
    progress,
    nextReminder,
    soundPreference,
    notificationPermission,
    toggleActivityEnabled,
    updateActivity,
    addCustomActivity,
    deleteActivity,
    toggleCompletedToday,
    snooze10Minutes,
    openPracticeModal,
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

  return (
    <div className="animate-view-enter space-y-7 overflow-x-clip sm:space-y-8">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="font-serif-zen text-[2rem] font-medium text-ink sm:text-4xl">
            Nhắc lịch chánh niệm
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft sm:mt-2 sm:text-base">
            Sắp xếp những điểm dừng dịu dàng trong ngày để quay về với hơi thở, thiên nhiên và sự lắng dịu.
          </p>
          <p className="mt-2 text-xs text-ink-faint">
            Chỉ lưu cục bộ trên thiết bị · Không gửi tới AI · Bỏ lỡ giờ nhắc cũng không sao
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="zen-btn-primary w-fit shrink-0 whitespace-nowrap text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>{showAddForm ? 'Đóng khung thêm' : 'Thêm hoạt động'}</span>
        </button>
      </header>

      {statusMessage && (
        <div role="status" className="zen-toast justify-between text-sm">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Đóng thông báo trạng thái"
            className="zen-btn-glass min-h-[40px] min-w-[40px] text-ink-soft hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Daily Rhythm Summary */}
      <section className="zen-card p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif-zen text-2xl font-medium text-ink">
            Nhịp thực hành hôm nay
          </h2>
          <span className="font-mono-tabular text-sm font-medium text-sage-deep">
            Đã thực hành {progress.completed}/{progress.total} hôm nay
          </span>
        </div>

        <div
          className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-sand/40"
          role="progressbar"
          aria-valuenow={progress.completed}
          aria-valuemin={0}
          aria-valuemax={Math.max(progress.total, 1)}
          aria-label="Tiến độ thực hành chánh niệm trong ngày"
        >
          <div
            className="h-full rounded-full bg-btn-primary transition-all duration-300"
            style={{ width: `${Math.round(progress.ratio * 100)}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
          <div className="flex flex-wrap items-center gap-2">
            {nextReminder ? (
              <>
                <Clock className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  Nhịp nhắc tiếp theo lúc{' '}
                  <strong className="font-mono-tabular font-medium text-ink">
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

          <Link
            to="/privacy#notification-sound"
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-1 text-xs font-medium text-sage-deep transition-colors hover:border-sage/45 hover:bg-mist/50"
          >
            <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>
              {soundPreference.enabled && soundPreference.soundId !== 'silent'
                ? getReminderSoundOption(soundPreference.soundId).shortLabel
                : 'Im lặng'}
              {state.browserNotificationEnabled && notificationPermission === 'granted'
                ? ' · Hệ thống bật'
                : ''}
            </span>
          </Link>
        </div>
      </section>

      {/* Add Custom Activity Form */}
      {showAddForm && (
        <section className="zen-card p-6 sm:p-8">
          <h2 className="font-serif-zen text-2xl font-medium text-ink">
            Thêm hoạt động chánh niệm mới
          </h2>
          <form onSubmit={handleCreateActivity} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-activity-title"
                  className="block text-xs font-medium text-ink"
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
                  className="zen-input mt-1.5 w-full bg-paper px-4 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="new-activity-desc"
                  className="block text-xs font-medium text-ink"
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
                  className="zen-input mt-1.5 w-full bg-paper px-4 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-ink">
                Các mốc giờ nhắc trong ngày
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {newTimes.map((time) => (
                  <span
                    key={time}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-hairline bg-paper px-3.5 py-1 font-mono-tabular text-xs font-medium text-ink"
                  >
                    <span>{time}</span>
                    {newTimes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setNewTimes((prev) => prev.filter((t) => t !== time))}
                        aria-label={`Bỏ mốc giờ ${time}`}
                        className="text-ink-faint hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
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
                    className="zen-input min-h-[38px] bg-paper px-3 font-mono-tabular text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddNewTimeSlot}
                    className="zen-btn-secondary min-h-[38px] px-3.5 py-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Thêm giờ</span>
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="new-activity-msg"
                className="block text-xs font-medium text-ink"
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
                className="zen-textarea mt-1.5 w-full bg-paper p-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="zen-btn-secondary px-4 py-2 text-xs"
              >
                Hủy
              </button>
              <button type="submit" className="zen-btn-primary px-5 py-2 text-xs">
                Lưu hoạt động
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Mindful Activities Carousel */}
      <section aria-labelledby="activities-heading" className="space-y-3 sm:space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="activities-heading"
            className="min-w-0 whitespace-nowrap font-serif-zen text-[clamp(1.125rem,4.8vw,1.5rem)] font-medium text-ink"
          >
            Thói quen trong ngày
          </h2>
          <span className="shrink-0 whitespace-nowrap font-mono-tabular text-xs text-ink-faint">
            {state.activities.length} hoạt động
          </span>
        </div>

        <HorizontalCardCarousel
          items={state.activities.map((activity) => ({
            ...activity,
            label: activity.title,
          }))}
          ariaLabel="Danh sách thói quen trong ngày — vuốt ngang để chuyển"
          dotsAriaLabel="Chọn thói quen trong ngày"
          renderItem={(activity) => {
            const isCompleted = completedSet.has(activity.id);
            const isEditing = editingId === activity.id;
            const snoozeTarget = state.daily.snoozedUntil[activity.id];
            const isSnoozed = typeof snoozeTarget === 'number' && snoozeTarget > nowMs;

            return (
              <article
                className={`zen-card flex h-full flex-col justify-between p-4 transition-colors sm:p-6 ${
                  isCompleted
                    ? 'border-sage/45 bg-surface'
                    : activity.enabled
                      ? 'bg-surface'
                      : 'bg-paper opacity-80'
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
                        className="block text-xs text-ink-soft"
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
                        className="zen-input mt-1 w-full bg-paper px-3.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-desc-${activity.id}`}
                        className="block text-xs text-ink-soft"
                      >
                        Mô tả ngắn
                      </label>
                      <input
                        id={`edit-desc-${activity.id}`}
                        type="text"
                        maxLength={120}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="zen-input mt-1 w-full bg-paper px-3.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-msg-${activity.id}`}
                        className="block text-xs text-ink-soft"
                      >
                        Câu nhắc êm ái
                      </label>
                      <textarea
                        id={`edit-msg-${activity.id}`}
                        rows={2}
                        maxLength={220}
                        value={editCustomMessage}
                        onChange={(e) => setEditCustomMessage(e.target.value)}
                        className="zen-textarea mt-1 w-full bg-paper p-3 text-sm"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="zen-btn-secondary min-h-[40px] px-4 py-1.5 text-xs"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="zen-btn-primary min-h-[40px] px-4 py-1.5 text-xs"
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
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="inline-flex items-center gap-2 font-serif-zen text-xl font-medium text-ink sm:text-2xl">
                              {renderActivityBadgeIcon(activity)}
                              <span>{activity.title}</span>
                            </h3>
                            {isCompleted && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-sage-deep">
                                <Check className="h-3.5 w-3.5 text-leaf" strokeWidth={1.75} aria-hidden="true" />
                                <span>Đã thực hành</span>
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                            {activity.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={activity.enabled}
                          aria-label={`Bật hoặc tắt nhắc lịch cho ${activity.title}`}
                          onClick={() => toggleActivityEnabled(activity.id)}
                          className="zen-switch shrink-0"
                        >
                          <span className="zen-switch-thumb" aria-hidden="true" />
                        </button>
                      </div>

                      {/* Scheduled Times */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 sm:mt-4 sm:gap-2">
                        {activity.times.length === 0 ? (
                          <span className="text-xs text-ink-faint">
                            Chưa đặt mốc giờ
                          </span>
                        ) : (
                          activity.times.map((slot) => (
                            <span
                              key={slot}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-hairline bg-paper px-2.5 py-0.5 font-mono-tabular text-xs font-medium text-ink sm:min-h-[36px] sm:px-3 sm:py-1"
                            >
                              <span>{slot}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveSlotFromActivity(activity, slot)}
                                aria-label={`Xóa giờ ${slot} của ${activity.title}`}
                                className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-ink-faint hover:text-ink"
                              >
                                <X className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                              </button>
                            </span>
                          ))
                        )}

                        {addingTimeForId === activity.id ? (
                          <div className="inline-flex flex-wrap items-center gap-1.5">
                            <label htmlFor={`add-time-${activity.id}`} className="sr-only">
                              Chọn giờ nhắc thêm cho {activity.title}
                            </label>
                            <input
                              id={`add-time-${activity.id}`}
                              type="time"
                              value={pendingTimeValue}
                              onChange={(e) => setPendingTimeValue(e.target.value)}
                              className="zen-input min-h-[34px] bg-paper px-2.5 font-mono-tabular text-xs sm:min-h-[36px]"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddSlotToActivity(activity)}
                              className="zen-btn-primary min-h-[34px] px-3 py-1 text-xs sm:min-h-[36px]"
                            >
                              Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddingTimeForId(null)}
                              aria-label="Hủy thêm giờ"
                              className="zen-btn-glass min-h-[34px] min-w-[34px] text-ink-faint hover:text-ink sm:min-h-[36px] sm:min-w-[36px]"
                            >
                              <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setAddingTimeForId(activity.id);
                              setPendingTimeValue('12:00');
                            }}
                            className="zen-btn-glass min-h-[34px] px-2.5 py-0.5 text-xs text-ink-soft hover:text-ink sm:min-h-[36px] sm:px-3 sm:py-1"
                          >
                            <Plus className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                            <span>Thêm giờ</span>
                          </button>
                        )}
                      </div>

                      {/* Custom Reminder Message */}
                      {activity.customMessage && (
                        <p className="mt-2.5 border-t border-hairline pt-2.5 text-xs italic leading-relaxed text-ink-soft sm:mt-3 sm:pt-3">
                          “{activity.customMessage}”
                        </p>
                      )}

                      {isSnoozed && (
                        <p className="mt-2 font-mono-tabular text-xs text-sage-deep">
                          Sẽ nhắc lại lúc {formatClockFromTimestamp(snoozeTarget)}
                        </p>
                      )}
                    </div>

                    {/* Action Row */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3.5 sm:mt-5 sm:pt-4">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => toggleCompletedToday(activity.id)}
                          className={`min-h-[38px] whitespace-nowrap px-3 py-1.5 text-xs font-medium sm:min-h-[40px] sm:px-3.5 ${
                            isCompleted
                              ? 'zen-btn-glass-active'
                              : 'zen-btn-glass'
                          }`}
                        >
                          <Check
                            className={`h-3.5 w-3.5 ${isCompleted ? 'text-current' : ''}`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>{isCompleted ? 'Đã thực hành' : 'Đánh dấu đã xong'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openPracticeModal(activity)}
                          className="zen-btn-secondary min-h-[38px] whitespace-nowrap px-3 py-1.5 text-xs sm:min-h-[40px] sm:px-3.5"
                        >
                          <Play className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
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
                            className="zen-btn-glass min-h-[38px] whitespace-nowrap px-2.5 py-1.5 text-xs text-ink-soft hover:text-ink sm:min-h-[40px] sm:px-3"
                          >
                            <Clock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            <span>+10 phút</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditing(activity)}
                          aria-label={`Chỉnh sửa ${activity.title}`}
                          className="zen-btn-glass min-h-[38px] min-w-[38px] text-ink-soft hover:text-ink sm:min-h-[40px] sm:min-w-[40px]"
                        >
                          <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        </button>

                        {!activity.isDefault && (
                          <button
                            type="button"
                            onClick={() => setActivityToDelete(activity)}
                            aria-label={`Xóa ${activity.title}`}
                            className="zen-btn-glass min-h-[38px] min-w-[38px] text-seal-text sm:min-h-[40px] sm:min-w-[40px]"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          }}
        />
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
