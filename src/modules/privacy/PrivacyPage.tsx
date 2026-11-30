import React, { useState } from 'react';
import { Download, FileCode2, RotateCcw, Shield, Trash2 } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import {
  clearAllPersonalData,
  listMoodEntries,
  listPracticeHistory,
  listWorryNotes,
} from '../../services/storage/db.ts';
import {
  buildExportBundle,
  triggerJsonDownload,
} from '../../services/privacy/exportService.ts';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';
import { PWAInstallButton } from '../../components/feedback/PWAInstallButton.tsx';
import { isStandaloneHtml } from '../../utils/standaloneAssets.ts';

export const PrivacyPage: React.FC = () => {
  const { preferences, updatePreferences, resetAllPreferences, refreshPreferences } =
    usePreferences();
  const { state: reminderState, clearRemindersData } = useReminders();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [exportingHtml, setExportingHtml] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const standaloneMode = isStandaloneHtml();

  const handleExportAll = async () => {
    const [worryNotes, moodEntries, practiceHistory] = await Promise.all([
      listWorryNotes(),
      listMoodEntries(),
      listPracticeHistory(),
    ]);
    const bundle = {
      ...buildExportBundle({
        worryNotes,
        moodEntries,
        practiceHistory,
        preferences,
      }),
      reminders: reminderState,
    };
    const dateTag = new Date().toISOString().slice(0, 10);
    triggerJsonDownload(`antam-du-lieu-ca-nhan-${dateTag}.json`, bundle);
    setStatusMessage('Đã xuất toàn bộ dữ liệu cá nhân thành tệp JSON.');
  };

  const handleConfirmClearAll = async () => {
    await clearAllPersonalData();
    clearRemindersData();
    await refreshPreferences();
    setConfirmClearOpen(false);
    setStatusMessage('Đã xóa toàn bộ ghi chú, cảm xúc, nhắc lịch và lịch sử thực tập khỏi thiết bị.');
  };

  const handleConfirmResetPrefs = async () => {
    await resetAllPreferences();
    setConfirmResetOpen(false);
    setStatusMessage('Đã khôi phục cài đặt giao diện và âm thanh về mặc định.');
  };

  const handleExportHtmlApp = async () => {
    setExportingHtml(true);
    setStatusMessage(null);
    try {
      const response = await fetch('/api/export/html');
      if (!response.ok) {
        throw new Error('EXPORT_FAILED');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'an-tam-app.html';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage('Đã tải xuống bản ứng dụng HTML độc lập (an-tam-app.html).');
    } catch {
      setStatusMessage('Chưa thể tải bản HTML lúc này. Bạn có thể chạy lại lệnh xuất hoặc thử lại sau.');
    } finally {
      setExportingHtml(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          Quyền riêng tư & Cài đặt
        </h1>
        <p className="mt-2 text-base text-[var(--text-secondary)]">
          Bạn luôn nắm toàn quyền đối với dữ liệu và trải nghiệm của mình trên AN TÂM.
        </p>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] px-5 py-3.5 text-sm text-[var(--text-primary)]"
        >
          {statusMessage}
        </div>
      )}

      {/* Privacy Architecture Disclosure */}
      <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-[var(--accent-primary)]">
          <Shield className="h-5 w-5" aria-hidden="true" />
          <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
            Dữ liệu của bạn đi đâu?
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">
              Ở lại hoàn toàn trên thiết bị của bạn
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <li>· Hộp lo lắng (chỉ khi bạn chọn "Cất vào hộp cá nhân").</li>
              <li>· Nhật ký nhịp cảm xúc và ghi chú đi kèm.</li>
              <li>· Thời gian thực tập chánh niệm và Nhắc lịch trong ngày.</li>
              <li>· Cài đặt giao diện, âm lượng và tùy chọn trợ năng.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">
              Gửi tới Google Gemini khi bạn trò chuyện
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <li>· Chỉ gửi khi bạn chủ động nhấn gửi tại mục Đồng hành.</li>
              <li>· Gửi qua máy chủ bảo mật để tạo phản hồi tiếng Việt phù hợp.</li>
              <li>· Không lưu lịch sử chat vào cơ sở dữ liệu ứng dụng.</li>
              <li>· Không ghi nhật ký nội dung chia sẻ hay Hộp lo lắng.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Appearance & Accessibility Preferences */}
      <section className="space-y-6 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          Giao diện & Trợ năng
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
            <div className="text-sm font-medium text-[var(--text-primary)]">
              Chế độ hiển thị
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Chọn nền giấy sáng dịu ban ngày hoặc nền trà thất tĩnh lặng ban đêm.
            </div>
          </div>
          <div className="flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
            <button
              type="button"
              aria-pressed={preferences.theme === 'light'}
              onClick={() => void updatePreferences({ theme: 'light' })}
              className={`min-h-[38px] rounded-lg px-4 text-xs font-medium transition-colors ${
                preferences.theme === 'light'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Sáng (Giấy ấm)
            </button>
            <button
              type="button"
              aria-pressed={preferences.theme === 'dark'}
              onClick={() => void updatePreferences({ theme: 'dark' })}
              className={`min-h-[38px] rounded-lg px-4 text-xs font-medium transition-colors ${
                preferences.theme === 'dark'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tối (Trà thất)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
            <label
              htmlFor="reduced-motion-toggle"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Giảm chuyển động (Reduced Motion)
            </label>
            <p className="text-xs text-[var(--text-secondary)]">
              Thu gọn hiệu ứng gấp giấy và chuyển cảnh để tạo cảm giác tĩnh hơn.
            </p>
          </div>
          <input
            id="reduced-motion-toggle"
            type="checkbox"
            checked={preferences.reducedMotion}
            onChange={(e) => void updatePreferences({ reducedMotion: e.target.checked })}
            className="h-5 w-5 accent-[var(--accent-primary)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[var(--text-primary)]">
              Cài đặt ứng dụng ngoại tuyến (PWA)
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Sử dụng Hộp lo lắng, Thực tập và Bình yên ngay cả khi không có mạng.
            </div>
          </div>
          <PWAInstallButton />
        </div>
      </section>

      {/* Data Ownership Controls */}
      <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          Quản lý dữ liệu cá nhân
        </h2>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => void handleExportAll()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <Download className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Xuất toàn bộ dữ liệu (JSON)</span>
          </button>

          {!standaloneMode && (
            <button
              type="button"
              disabled={exportingHtml}
              onClick={() => void handleExportHtmlApp()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)] disabled:opacity-60"
            >
              <FileCode2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{exportingHtml ? 'Đang tạo tệp HTML...' : 'Xuất ứng dụng (file .html)'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <RotateCcw className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            <span>Đặt lại cài đặt mặc định</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#B85454]/40 bg-[#B85454]/10 px-4 py-2 text-sm font-medium text-[#C76C6C] transition-colors hover:bg-[#B85454]/20"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Xóa toàn bộ dữ liệu cá nhân</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Đặt lại cài đặt ứng dụng?"
        description="Giao diện, tùy chọn giảm chuyển động và thông báo AI sẽ quay về mặc định. Dữ liệu Hộp lo lắng và Cảm xúc vẫn được giữ lại."
        confirmLabel="Đặt lại cài đặt"
        onConfirm={() => void handleConfirmResetPrefs()}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Xóa toàn bộ dữ liệu cá nhân?"
        description="Mọi tờ giấy đã lưu trong Hộp lo lắng, nhật ký cảm xúc và lịch sử thực tập trên thiết bị này sẽ bị xóa vĩnh viễn và không thể khôi phục."
        confirmLabel="Xóa tất cả"
        destructive
        onConfirm={() => void handleConfirmClearAll()}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
