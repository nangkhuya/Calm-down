import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileCode2,
  KeyRound,
  Lock,
  RotateCcw,
  Shield,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useMindfulnessBell, useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import {
  clearAllPersonalData,
  listMoodEntries,
  listPracticeHistory,
  listWorryNotes,
  restoreLegacyPersonalData,
} from '../../services/storage/db.ts';
import {
  clearAllTherapyRecords,
  exportTherapyBundle,
  importTherapyJsonString,
  THERAPY_STORAGE_SCHEMA_VERSION,
} from '../../services/storage/therapyStorage.ts';
import {
  clearStoredPinConfig,
  enableOrUpdateAppPin,
  isValidPinFormat,
  readStoredPinConfig,
  verifyStoredAppPin,
  type StoredPinConfig,
} from '../../services/privacy/pinLockService.ts';
import {
  buildExportBundle,
  triggerJsonDownload,
} from '../../services/privacy/exportService.ts';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';
import { MindfulnessBellCard } from '../../components/bell/MindfulnessBellCard.tsx';
import { PWAInstallButton } from '../../components/feedback/PWAInstallButton.tsx';
import { resetNarrationSettings } from '../../services/audio/narrationService.ts';
import { isStandaloneHtml } from '../../utils/standaloneAssets.ts';

export const PrivacyPage: React.FC = () => {
  const { preferences, updatePreferences, resetAllPreferences, refreshPreferences } =
    usePreferences();
  const { state: reminderState, clearRemindersData } = useReminders();
  const { resetBellSettings } = useMindfulnessBell();

  const [confirmClearStep1Open, setConfirmClearStep1Open] = useState(false);
  const [confirmClearStep2Open, setConfirmClearStep2Open] = useState(false);
  useMindfulnessBellDeferral('wipe-step2-dialog', confirmClearStep2Open);
  const [wipeConfirmText, setWipeConfirmText] = useState('');
  const [wipeConfirmChecked, setWipeConfirmChecked] = useState(false);

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [exportingHtml, setExportingHtml] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // PIN lock state
  const [pinConfig, setPinConfig] = useState<StoredPinConfig | null>(() => readStoredPinConfig());
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const standaloneMode = isStandaloneHtml();

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && confirmClearStep2Open) {
        setConfirmClearStep2Open(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmClearStep2Open]);

  const handleExportAll = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const [worryNotes, moodEntries, practiceHistory, selfCareTherapy] = await Promise.all([
        listWorryNotes(),
        listMoodEntries(),
        listPracticeHistory(),
        exportTherapyBundle(),
      ]);
      const bundle = {
        ...buildExportBundle({
          worryNotes,
          moodEntries,
          practiceHistory,
          preferences,
        }),
        reminders: reminderState,
        selfCareTherapy,
      };
      const dateTag = new Date().toISOString().slice(0, 10);
      triggerJsonDownload(`antam-du-lieu-ca-nhan-${dateTag}.json`, bundle);
      setStatusMessage(
        `Đã xuất toàn bộ dữ liệu cá nhân và Vườn Tâm (v${THERAPY_STORAGE_SCHEMA_VERSION}) thành tệp JSON.`
      );
    } catch {
      setErrorMessage('Chưa thể xuất tệp JSON lúc này. Vui lòng thử lại.');
    }
  };

  const handleImportAllJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      let totalImported = 0;

      // Case 1: Pure self-care therapy JSON export
      if (parsed && parsed.featureGroup === 'self-care-therapy') {
        const res = await importTherapyJsonString(text, 'merge');
        totalImported += res.importedCount;
      } else if (parsed && parsed.app === 'AN TÂM') {
        // Case 2: Unified AN TÂM bundle
        const legacyRes = await restoreLegacyPersonalData({
          worryNotes: parsed.worryNotes as never,
          moodEntries: parsed.moodEntries as never,
          practiceHistory: parsed.practiceHistory as never,
          preferences: parsed.preferences as never,
        });
        totalImported += legacyRes.count;

        if (parsed.selfCareTherapy && typeof parsed.selfCareTherapy === 'object') {
          const scRes = await importTherapyJsonString(
            JSON.stringify(parsed.selfCareTherapy),
            'merge'
          );
          totalImported += scRes.importedCount;
        }
        await refreshPreferences();
      } else {
        throw new Error('Tệp JSON không phải bản sao lưu hợp lệ của AN TÂM.');
      }

      setStatusMessage(
        `Đã nhập và gộp thành công ${totalImported} bản ghi vào bộ nhớ trên thiết bị.`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể nhập tệp JSON này.');
    } finally {
      e.target.value = '';
    }
  };

  const handleOpenStep2Wipe = () => {
    setConfirmClearStep1Open(false);
    setWipeConfirmText('');
    setWipeConfirmChecked(false);
    setConfirmClearStep2Open(true);
  };

  const handleConfirmClearAllFinal = async () => {
    if (!wipeConfirmChecked || wipeConfirmText.trim().toUpperCase() !== 'XOA') return;
    await Promise.all([clearAllPersonalData(), clearAllTherapyRecords()]);
    clearRemindersData();
    clearStoredPinConfig();
    resetNarrationSettings();
    resetBellSettings();
    setPinConfig(null);
    await refreshPreferences();
    setConfirmClearStep2Open(false);
    setStatusMessage(
      'Đã xóa vĩnh viễn toàn bộ dữ liệu cá nhân, Vườn Tâm, nhắc lịch và mã PIN khỏi thiết bị.'
    );
  };

  const handleConfirmResetPrefs = async () => {
    await resetAllPreferences();
    resetNarrationSettings();
    resetBellSettings();
    setConfirmResetOpen(false);
    setStatusMessage('Đã khôi phục cài đặt giao diện và âm thanh về mặc định.');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setStatusMessage(null);
    if (pinConfig) {
      const ok = await verifyStoredAppPin(currentPinInput);
      if (!ok) {
        setPinError('Mã PIN hiện tại chưa đúng.');
        return;
      }
    }
    if (!isValidPinFormat(newPinInput)) {
      setPinError('Mã PIN mới cần gồm từ 4 đến 6 chữ số.');
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setPinError('Mã PIN xác nhận chưa khớp.');
      return;
    }
    setPinBusy(true);
    try {
      const saved = await enableOrUpdateAppPin(newPinInput);
      setPinConfig(saved);
      setCurrentPinInput('');
      setNewPinInput('');
      setConfirmPinInput('');
      setStatusMessage(
        pinConfig
          ? 'Đã đổi mã PIN khóa màn hình.'
          : 'Đã bật khóa màn hình bằng mã PIN (4–6 số).'
      );
    } catch (err: unknown) {
      setPinError(err instanceof Error ? err.message : 'Không thể lưu mã PIN lúc này.');
    } finally {
      setPinBusy(false);
    }
  };

  const handleRemovePin = async () => {
    setPinError(null);
    setStatusMessage(null);
    if (!pinConfig) return;
    const ok = await verifyStoredAppPin(currentPinInput);
    if (!ok) {
      setPinError('Vui lòng nhập đúng mã PIN hiện tại để tắt khóa màn hình.');
      return;
    }
    clearStoredPinConfig();
    setPinConfig(null);
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setStatusMessage('Đã tắt khóa màn hình bằng mã PIN.');
  };

  const handleLockNow = () => {
    if (!pinConfig) return;
    window.dispatchEvent(new CustomEvent('antam:lock-screen'));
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
      setStatusMessage(
        'Chưa thể tải bản HTML lúc này. Bạn có thể chạy lại lệnh xuất hoặc thử lại sau.'
      );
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

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-[#B85454]/40 bg-[#B85454]/10 px-5 py-3.5 text-sm text-[#B85454]"
        >
          {errorMessage}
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
              <li>· Toàn bộ Vườn Tâm (Check-in, CBT, ACT, Hộp cứu hộ, Giấc ngủ).</li>
              <li>· Hộp lo lắng (chỉ khi bạn chọn "Cất vào hộp cá nhân").</li>
              <li>· Thời gian thực tập chánh niệm, Chuông chánh niệm và Nhắc lịch trong ngày.</li>
              <li>· Cài đặt giao diện, cỡ chữ lớn, âm lượng và khóa PIN màn hình.</li>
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
              <li>· Không bao giờ gửi dữ liệu từ nhóm tính năng Vườn Tâm.</li>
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
              Chế độ hiển thị (Sáng / Tối)
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Chọn nền giấy sáng dịu ban ngày hoặc nền trà thất tối dịu cho buổi tối.
            </div>
          </div>
          <div className="flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
            <button
              type="button"
              aria-pressed={preferences.theme === 'light'}
              onClick={() => void updatePreferences({ theme: 'light' })}
              className={`min-h-[40px] rounded-lg px-4 text-xs font-medium transition-colors ${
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
              className={`min-h-[40px] rounded-lg px-4 text-xs font-medium transition-colors ${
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
              htmlFor="large-text-toggle"
              className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <Type className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Cỡ chữ lớn (Large Text)</span>
            </label>
            <p className="text-xs text-[var(--text-secondary)]">
              Tăng kích thước chữ toàn ứng dụng để đọc nhẹ mắt và rõ ràng hơn.
            </p>
          </div>
          <input
            id="large-text-toggle"
            type="checkbox"
            checked={Boolean(preferences.largeText)}
            onChange={(e) => void updatePreferences({ largeText: e.target.checked })}
            className="h-5 w-5 accent-[var(--accent-primary)]"
          />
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
              Thu gọn hiệu ứng gấp giấy, cuộn chữ và chuyển cảnh để tạo cảm giác tĩnh hơn.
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
              Sử dụng Hộp lo lắng, Vườn Tâm và Bình yên ngay cả khi không có mạng.
            </div>
          </div>
          <PWAInstallButton />
        </div>
      </section>

      {/* Mindfulness Bell Settings Card */}
      <MindfulnessBellCard />

      {/* Screen-Lock PIN (4-6 digits, WebCrypto salted PBKDF2 hash) */}
      <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[var(--accent-primary)]">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Khóa ứng dụng bằng mã PIN (4–6 số)
            </h2>
          </div>
          {pinConfig && (
            <button
              type="button"
              onClick={handleLockNow}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
            >
              <Lock className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Khóa màn hình ngay</span>
            </button>
          )}
        </div>

        <p className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)]">Thông tin trung thực: </strong>
          Đây là khóa màn hình, không phải mã hóa dữ liệu. Mã PIN được băm có muối (salted hash) bằng WebCrypto và chỉ lưu cục bộ để tránh người khác mở ứng dụng trực tiếp trên trình duyệt.
        </p>

        <form onSubmit={(e) => void handleSavePin(e)} className="space-y-3">
          {pinConfig && (
            <div>
              <label
                htmlFor="current-pin-input"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Mã PIN hiện tại
              </label>
              <input
                id="current-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={currentPinInput}
                onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Nhập PIN đang dùng"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono-tabular text-sm text-[var(--text-primary)] sm:max-w-xs"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-pin-input"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                {pinConfig ? 'Mã PIN mới (4–6 chữ số)' : 'Đặt mã PIN (4–6 chữ số)'}
              </label>
              <input
                id="new-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPinInput}
                onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Ví dụ: 1234"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono-tabular text-sm text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="confirm-pin-input"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Nhập lại mã PIN
              </label>
              <input
                id="confirm-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPinInput}
                onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Nhập lại để xác nhận"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono-tabular text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          {pinError && (
            <p role="alert" className="text-xs text-[#B85454]">
              {pinError}
            </p>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={pinBusy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pinConfig ? 'Đổi mã PIN' : 'Bật khóa màn hình PIN'}</span>
            </button>

            {pinConfig && (
              <button
                type="button"
                onClick={() => void handleRemovePin()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <span>Tắt khóa PIN</span>
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Data Ownership Controls */}
      <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          Quản lý dữ liệu cá nhân
        </h2>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          Xuất toàn bộ dữ liệu (bao gồm Hộp lo lắng, Check-in, Thought Record, Hộp cứu hộ, Giấc ngủ và cài đặt) để lưu giữ hoặc khôi phục trên thiết bị khác.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => void handleExportAll()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <Download className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Xuất toàn bộ dữ liệu (JSON)</span>
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportAllJson(e)}
            className="sr-only"
            aria-label="Chọn tệp JSON để nhập dữ liệu AN TÂM"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <Upload className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Nhập dữ liệu (JSON)</span>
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
            onClick={() => setConfirmClearStep1Open(true)}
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
        description="Giao diện, cỡ chữ lớn, tùy chọn giảm chuyển động và thông báo AI sẽ quay về mặc định. Dữ liệu Hộp lo lắng và Vườn Tâm vẫn được giữ lại."
        confirmLabel="Đặt lại cài đặt"
        onConfirm={() => void handleConfirmResetPrefs()}
        onCancel={() => setConfirmResetOpen(false)}
      />

      {/* Wipe Step 1 */}
      <ConfirmDialog
        open={confirmClearStep1Open}
        title="Xác nhận lớp 1: Xóa toàn bộ dữ liệu?"
        description="Mọi dữ liệu trong Hộp lo lắng, Check-in, Thought Record, Hộp đồ cứu hộ cá nhân, Nhật ký giấc ngủ, Nhắc lịch và mã PIN trên thiết bị này sẽ bị xóa sạch. Nếu cần, hãy xuất JSON sao lưu trước."
        confirmLabel="Tiếp tục bước xác nhận cuối"
        destructive
        onConfirm={handleOpenStep2Wipe}
        onCancel={() => setConfirmClearStep1Open(false)}
      />

      {/* Wipe Step 2 (2-layer confirmation) */}
      {confirmClearStep2Open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wipe-step2-title"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] p-6 shadow-xl">
            <h2
              id="wipe-step2-title"
              className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]"
            >
              Xác nhận lớp 2: Không thể hoàn tác
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Dữ liệu chỉ nằm trên thiết bị này nên sau khi xóa sẽ không thể khôi phục nếu bạn chưa xuất bản sao lưu JSON.
            </p>

            <label className="flex items-start gap-2.5 text-xs text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={wipeConfirmChecked}
                onChange={(e) => setWipeConfirmChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#8B3A3A]"
              />
              <span>Tôi hiểu rằng toàn bộ dữ liệu trên thiết bị này sẽ bị xóa vĩnh viễn.</span>
            </label>

            <div>
              <label
                htmlFor="wipe-confirm-word"
                className="block text-xs text-[var(--text-secondary)]"
              >
                Gõ <strong className="font-mono-tabular text-[var(--text-primary)]">XOA</strong> để xác nhận:
              </label>
              <input
                id="wipe-confirm-word"
                type="text"
                value={wipeConfirmText}
                onChange={(e) => setWipeConfirmText(e.target.value)}
                placeholder="XOA"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-mono-tabular text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearStep2Open(false)}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!wipeConfirmChecked || wipeConfirmText.trim().toUpperCase() !== 'XOA'}
                onClick={() => void handleConfirmClearAllFinal()}
                className="min-h-[44px] rounded-xl bg-[#8B3A3A] px-4 py-2 text-sm font-medium text-[#FAF7F0] hover:bg-[#732E2E] disabled:opacity-40"
              >
                Xóa vĩnh viễn toàn bộ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
