import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileCode2,
  HelpCircle,
  KeyRound,
  LayoutGrid,
  Lock,
  RefreshCw,
  RotateCcw,
  Share2,
  Shield,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { useMindfulnessBell, useMindfulnessBellDeferral } from '../../hooks/useMindfulnessBell.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useReadingFocus } from '../../hooks/useReadingFocus.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import { useAppUpdate } from '../../hooks/useAppUpdate.tsx';
import { READING_FOCUS_OPTIONS } from '../../components/layout/readingFocusUtils.ts';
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
import {
  formatAppDateTime,
  getComputedAppVersionSummary,
  getCurrentAppBuildInfo,
  resolveNewestBuildVersion,
} from '../../services/app/appUpdateService.ts';
import {
  getGroupedReleaseHistory,
  inferChangeLevel,
} from '../../services/app/appReleaseNotes.ts';
import { shareAppLink } from '../../services/app/appShareService.ts';
import {
  notifyServiceWorkerWidgetRefresh,
  refreshInstalledPwaWidgets,
  WIDGET_1_ROUTE,
} from '../../services/app/pwaWidgetService.ts';
import {
  MN10_CONTEMPLATIONS,
  getNextMn10Index,
} from '../../data/mn10Contemplations.ts';
import { HomeTodayWidgetCard } from '../home/HomeTodayWidgetCard.tsx';
import {
  getHomeDateMeta,
  getHomeMonkByIndex,
  getInitialHomeMonkIndex,
  getTimeSlot,
  pickGreeting,
} from '../home/homeHelpers.ts';
import { NotificationSettingsCard } from '../reminders/NotificationSettingsCard.tsx';

export const PrivacyPage: React.FC = () => {
  const { preferences, updatePreferences, resetAllPreferences, refreshPreferences } =
    usePreferences();
  const { mode: readingFocusMode, setMode: setReadingFocusMode } = useReadingFocus();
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
  const versionSummary = getComputedAppVersionSummary();
  const releaseHistoryGroups = getGroupedReleaseHistory();

  // App version & refresh check state
  const {
    autoUpdateEnabled,
    toggleAutoUpdate,
    currentBuild,
    updateResult,
    lastCheckRecord,
    justUpdated,
    updateChecking,
    refreshAndApplyUpdate,
  } = useAppUpdate();
  const buildInfo = currentBuild ?? getCurrentAppBuildInfo();
  const [appUpdateOpen, setAppUpdateOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [dataDisclosureOpen, setDataDisclosureOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [themeOptionsOpen, setThemeOptionsOpen] = useState(false);
  const [pinSectionOpen, setPinSectionOpen] = useState(false);
  const [dataManagementOpen, setDataManagementOpen] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  useMindfulnessBellDeferral('install-guide-dialog', installGuideOpen);
  const [shareCopied, setShareCopied] = useState(false);
  const shareResetTimerRef = useRef<number | null>(null);
  const [widgetNow] = useState(() => new Date());
  const [widgetMn10Index, setWidgetMn10Index] = useState(0);
  const widgetDateMeta = useMemo(() => getHomeDateMeta(widgetNow), [widgetNow]);
  const widgetGreeting = useMemo(
    () => pickGreeting(getTimeSlot(widgetNow), widgetNow),
    [widgetNow]
  );
  const widgetMonk = useMemo(
    () => getHomeMonkByIndex(getInitialHomeMonkIndex(widgetNow)),
    [widgetNow]
  );
  const widgetContemplation =
    MN10_CONTEMPLATIONS[widgetMn10Index] ?? MN10_CONTEMPLATIONS[0];
  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const activeVersion = resolveNewestBuildVersion(
    buildInfo.version,
    justUpdated?.version,
    updateResult?.status === 'update-applied' ? updateResult.latest?.version : undefined
  );
  const activeBuildTime =
    (updateResult?.status === 'update-applied' && updateResult.latest?.buildTime) ||
    justUpdated?.buildTime ||
    buildInfo.buildTime;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmClearStep2Open) {
          setConfirmClearStep2Open(false);
        }
        if (installGuideOpen) {
          setInstallGuideOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmClearStep2Open, installGuideOpen]);

  useEffect(() => {
    return () => {
      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current);
      }
    };
  }, []);

  const handleRefreshAppUpdate = async () => {
    await refreshAndApplyUpdate();
  };

  const handleShareApp = async () => {
    setErrorMessage(null);
    const result = await shareAppLink();
    if (result.outcome === 'shared') {
      setStatusMessage('Đã chia sẻ liên kết ứng dụng AN TÂM.');
      return;
    }
    if (result.outcome === 'copied') {
      setShareCopied(true);
      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current);
      }
      shareResetTimerRef.current = window.setTimeout(() => {
        setShareCopied(false);
        shareResetTimerRef.current = null;
      }, 2200);
      setStatusMessage(`Đã sao chép liên kết ứng dụng (${result.url}) để gửi đến người khác.`);
      return;
    }
    if (result.outcome === 'manual') {
      setErrorMessage(`Chưa thể tự động sao chép liên kết. Bạn có thể chia sẻ địa chỉ: ${result.url}`);
    }
  };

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
    <div className="mx-auto max-w-[740px] space-y-3.5 sm:space-y-4">
      <header className="pb-1 sm:pb-2">
        <h1 className="font-serif-zen text-[2rem] font-medium text-ink sm:text-[2.65rem]">
          Quyền riêng tư & Cài đặt
        </h1>
        <p className="zen-prose mt-2 text-sm leading-relaxed text-ink-soft sm:mt-2.5 sm:text-base">
          Bạn luôn nắm toàn quyền đối với dữ liệu và trải nghiệm của mình trên AN TÂM.
        </p>
      </header>

      {statusMessage && (
        <div role="status" className="zen-toast text-sm">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--seal-border)] bg-[var(--seal-tint)] px-5 py-3.5 text-sm text-seal-text"
        >
          {errorMessage}
        </div>
      )}

      {/* App Version & Refresh Update Control (Collapsed by default) */}
      <section aria-labelledby="app-update-heading" className="zen-card p-4 sm:p-6">
        <button
          type="button"
          onClick={() => setAppUpdateOpen((prev) => !prev)}
          aria-expanded={appUpdateOpen}
          aria-controls="app-update-panel"
          className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="app-update-heading"
              className="font-serif-zen text-xl font-medium text-ink sm:text-[1.375rem]"
            >
              Phiên bản &amp; Cập nhật ứng dụng
            </h2>
            {updateResult?.status === 'update-available' ? (
              <span className="rounded-md border border-[var(--seal-border)] bg-[var(--seal-tint)] px-2 py-0.5 text-[11px] font-medium text-seal-text">
                Có bản cập nhật mới
              </span>
            ) : updateResult?.status === 'offline' ? (
              <span className="rounded-md border border-hairline bg-paper px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                Ngoại tuyến
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-sage/35 bg-mist/60 px-2 py-0.5 text-[11px] font-medium text-sage-deep">
                <CheckCircle2 className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
                <span>Up-to-date</span>
              </span>
            )}
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                appUpdateOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </span>
        </button>

        {appUpdateOpen && (
          <div id="app-update-panel" className="mt-5 space-y-5 border-t border-hairline pt-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink-soft">
                Làm mới để nhận các tính năng mới nhất của AN TÂM mà vẫn giữ nguyên toàn bộ dữ liệu trên thiết bị.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoUpdateEnabled}
                  onClick={toggleAutoUpdate}
                  aria-label={`Tự động cập nhật: ${autoUpdateEnabled ? 'Đang mở' : 'Đang tắt'}`}
                  className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    autoUpdateEnabled
                      ? 'border-sage/40 bg-mist/60 text-sage-deep hover:border-sage/60'
                      : 'border-hairline bg-paper text-ink-soft hover:border-sage/35 hover:text-ink'
                  }`}
                >
                  <span className="whitespace-nowrap">Tự động cập nhật</span>
                  <span
                    aria-hidden="true"
                    data-checked={autoUpdateEnabled ? 'true' : 'false'}
                    className="zen-switch zen-switch-sm pointer-events-none"
                  >
                    <span className="zen-switch-thumb" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRefreshAppUpdate()}
                  disabled={updateChecking}
                  aria-label="Làm mới và kiểm tra phiên bản mới nhất của ứng dụng"
                  className="zen-btn-primary !min-h-[42px] shrink-0 px-4 py-2 text-xs disabled:opacity-65"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${updateChecking ? 'animate-spin' : ''}`}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                  <span>{updateChecking ? 'Đang kiểm tra…' : 'Làm mới & Cập nhật'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-hairline pt-4 sm:grid-cols-3">
              <div className="rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-ink-faint">
                  Phiên bản hiện tại
                </div>
                <div className="mt-1 font-mono-tabular text-sm font-medium text-ink">
                  v{activeVersion}
                </div>
              </div>

              <div className="rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-ink-faint">
                  Thời gian phiên bản
                </div>
                <div className="mt-1 font-mono-tabular text-xs font-medium text-ink">
                  {formatAppDateTime(activeBuildTime) || '—'}
                </div>
              </div>

              <div className="rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-ink-faint">
                  Kiểm tra gần nhất
                </div>
                <div className="mt-1 font-mono-tabular text-xs font-medium text-ink">
                  {lastCheckRecord?.checkedAt
                    ? formatAppDateTime(lastCheckRecord.checkedAt)
                    : 'Đang kiểm tra…'}
                </div>
              </div>
            </div>

            {(justUpdated ||
              updateResult?.status === 'update-applied' ||
              updateResult?.status === 'update-available' ||
              updateResult?.status === 'offline' ||
              updateResult?.status === 'standalone') && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-sage/25 bg-mist/45 px-4 py-3 text-xs leading-relaxed text-ink"
              >
                {justUpdated ? (
                  <span>
                    <strong className="font-medium text-sage-deep">Đã cập nhật mới nhất: </strong>
                    Ứng dụng vừa làm mới sang phiên bản{' '}
                    <span className="font-mono-tabular font-medium">
                      v{resolveNewestBuildVersion(activeVersion, justUpdated.version)}
                    </span>{' '}
                    lúc{' '}
                    <span className="font-mono-tabular">
                      {formatAppDateTime(justUpdated.updatedAt)}
                    </span>
                    . Dữ liệu cá nhân của bạn vẫn được giữ nguyên vẹn.
                  </span>
                ) : updateResult?.status === 'update-applied' ? (
                  <span>
                    <strong className="font-medium text-sage-deep">Đã làm mới phiên bản: </strong>
                    Hệ thống đã cập nhật lên bản{' '}
                    <span className="font-mono-tabular font-medium">
                      v{updateResult.latest?.version ?? activeVersion}
                    </span>
                    {updateResult.latest?.buildTime
                      ? ` (${formatAppDateTime(updateResult.latest.buildTime)})`
                      : ''}
                    . Hoạt động của bạn vẫn được giữ nguyên.
                  </span>
                ) : updateResult?.status === 'update-available' ? (
                  <span>
                    <strong className="font-medium text-seal-text">Có bản cập nhật mới: </strong>
                    Phiên bản{' '}
                    <span className="font-mono-tabular font-medium">
                      v{updateResult.latest?.version ?? activeVersion}
                    </span>
                    {updateResult.latest?.buildTime
                      ? ` (${formatAppDateTime(updateResult.latest.buildTime)})`
                      : ''}{' '}
                    đã sẵn sàng. Nhấn <strong>Làm mới &amp; Cập nhật</strong> để áp dụng ngay.
                  </span>
                ) : updateResult?.status === 'offline' ? (
                  <span>
                    <strong className="font-medium text-ink">Đang ngoại tuyến: </strong>
                    Chưa thể kết nối máy chủ để kiểm tra bản mới. Bạn vẫn đang dùng ổn định phiên bản{' '}
                    <span className="font-mono-tabular font-medium">v{activeVersion}</span>.
                  </span>
                ) : (
                  <span>
                    <strong className="font-medium text-sage-deep">Bản HTML độc lập (Up-to-date): </strong>
                    Phiên bản{' '}
                    <span className="font-mono-tabular font-medium">v{activeVersion}</span> · phát hành{' '}
                    <span className="font-mono-tabular">
                      {formatAppDateTime(activeBuildTime)}
                    </span>
                    .
                  </span>
                )}
              </div>
            )}

            {/* Chia sẻ ứng dụng & Nhật ký thay đổi */}
            <div className="space-y-3 border-t border-hairline pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleShareApp()}
                  aria-label="Chia sẻ liên kết ứng dụng AN TÂM"
                  className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-sage/45 hover:bg-mist/40"
                >
                  {shareCopied ? (
                    <Check className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                  )}
                  <span>{shareCopied ? 'Đã sao chép link' : 'Share'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setChangelogOpen((prev) => !prev)}
                  aria-expanded={changelogOpen}
                  className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-sage/45 hover:bg-mist/40"
                >
                  <span>Nhật ký thay đổi ({versionSummary.totalChanges})</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-ink-faint transition-transform duration-150 ${
                      changelogOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {changelogOpen && (
                <div className="space-y-3 border-t border-hairline/75 pt-3">
                  {releaseHistoryGroups.map((group) => (
                    <div key={group.version} className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-medium text-ink">
                          v{group.version}
                          {group.status === 'released' && group.bumpType === 'major' && (
                            <span className="ml-1.5 font-sans text-[11px] font-medium text-seal-text">
                              · Cột mốc Major
                            </span>
                          )}
                          {group.status === 'released' && group.bumpType === 'minor' && (
                            <span className="ml-1.5 font-sans text-[11px] font-medium text-sage-deep">
                              · Nâng cấp Minor
                            </span>
                          )}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-ink-faint">
                          {group.status === 'released'
                            ? `Đã phát hành · ${group.points}/${versionSummary.changesPerBump} điểm (${group.changes.length} thay đổi)${group.date ? ` · ${group.date}` : ''}`
                            : `Đang tích lũy · ${group.points}/${versionSummary.changesPerBump} điểm (còn ${Math.max(1, versionSummary.changesPerBump - group.points)} điểm lên v${group.version})`}
                        </span>
                      </div>
                      <ul className="space-y-1 pl-3 text-xs leading-relaxed text-ink-soft">
                        {group.changes.map((entry) => {
                          const level = inferChangeLevel(entry);
                          return (
                            <li key={entry.id}>
                              <span className="font-medium text-ink">{entry.area}</span>
                              {level === 'minor' && (
                                <span className="text-sage-deep"> · Tính năng (+2đ)</span>
                              )}
                              {level === 'major' && (
                                <span className="text-seal-text"> · Cột mốc lớn</span>
                              )}
                              <span aria-hidden="true"> · </span>
                              <span>{entry.summary}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                  <div className="space-y-1 border-t border-hairline/60 pt-2 text-[11px] text-ink-faint">
                    <p>
                      Quy ước tự động: Tinh chỉnh (+1đ) · Tính năng mới (+2đ) · Đủ{' '}
                      {versionSummary.changesPerBump}đ nâng Patch ·{' '}
                      {versionSummary.patchesPerMinor} Patch nâng Minor ·{' '}
                      {versionSummary.minorsPerMajor} Minor nâng Major.
                    </p>
                    <div>
                      <span className="font-mono-tabular font-medium text-ink-soft">
                        v{versionSummary.baseVersion}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>Mốc nền ban đầu của ứng dụng AN TÂM</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-hairline/70 pt-3">
              <button
                type="button"
                onClick={() => setAppUpdateOpen(false)}
                aria-label="Thu gọn Phiên bản & Cập nhật ứng dụng"
                title="Thu gọn"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
              >
                <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Privacy Architecture Disclosure (Collapsed by default) */}
      <section aria-labelledby="data-disclosure-heading" className="zen-card p-4 sm:p-6">
        <button
          type="button"
          onClick={() => setDataDisclosureOpen((prev) => !prev)}
          aria-expanded={dataDisclosureOpen}
          aria-controls="privacy-data-disclosure-panel"
          className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5 text-sage-deep">
            <Shield className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <h2
              id="data-disclosure-heading"
              className="font-serif-zen text-xl font-medium text-ink sm:text-[1.375rem]"
            >
              Dữ liệu của bạn đi đâu?
            </h2>
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                dataDisclosureOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </span>
        </button>

        {dataDisclosureOpen && (
          <div
            id="privacy-data-disclosure-panel"
            className="mt-4 space-y-4 border-t border-hairline pt-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              <div className="rounded-2xl border border-hairline bg-paper p-4">
                <h3 className="text-sm font-medium text-ink">
                  Ở lại hoàn toàn trên thiết bị của bạn
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-soft">
                  <li>· Toàn bộ Vườn Tâm (Check-in, CBT, ACT, Hộp cứu hộ, Giấc ngủ).</li>
                  <li>· Hộp lo lắng (chỉ khi bạn chọn "Cất vào hộp cá nhân").</li>
                  <li>· Thời gian thực tập chánh niệm, Chuông chánh niệm và Nhắc lịch trong ngày.</li>
                  <li>· Cài đặt giao diện, cỡ chữ lớn, âm lượng và khóa PIN màn hình.</li>
                </ul>
              </div>

              <div className="rounded-2xl border border-hairline bg-paper p-4">
                <h3 className="text-sm font-medium text-ink">
                  Gửi tới Google Gemini khi bạn trò chuyện với AI
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-soft">
                  <li>· Chỉ gửi khi bạn chủ động nhấn gửi tại mục 'Trò chuyện cùng AI' trong trang Đồng hành.</li>
                  <li>· Gửi qua máy chủ bảo mật để tạo phản hồi tiếng Việt phù hợp.</li>
                  <li>· Không lưu lịch sử chat vào cơ sở dữ liệu ứng dụng.</li>
                  <li>· Không bao giờ gửi dữ liệu từ nhóm tính năng Vườn Tâm.</li>
                </ul>
              </div>
            </div>

            <div className="flex justify-end border-t border-hairline/70 pt-3">
              <button
                type="button"
                onClick={() => setDataDisclosureOpen(false)}
                aria-label="Thu gọn Dữ liệu của bạn đi đâu?"
                title="Thu gọn"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
              >
                <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Notification & Sound Settings Card */}
      <NotificationSettingsCard onStatusMessage={setStatusMessage} />

      {/* Mindfulness Bell Settings Card (right after Notification & Sound) */}
      <MindfulnessBellCard />

      {/* Appearance & Accessibility Preferences (Collapsed by default) */}
      <section aria-labelledby="appearance-heading" className="zen-card p-4 sm:p-6">
        <button
          type="button"
          onClick={() => setAppearanceOpen((prev) => !prev)}
          aria-expanded={appearanceOpen}
          aria-controls="appearance-options-panel"
          className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
        >
          <h2
            id="appearance-heading"
            className="font-serif-zen text-xl font-medium text-ink sm:text-[1.375rem]"
          >
            Giao diện &amp; Trợ năng
          </h2>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                appearanceOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </span>
        </button>

        {appearanceOpen && (
          <div
            id="appearance-options-panel"
            className="mt-4 space-y-5 border-t border-hairline pt-4"
          >
            <div className="border-b border-hairline pb-4">
              <button
                type="button"
                onClick={() => setThemeOptionsOpen((prev) => !prev)}
                aria-expanded={themeOptionsOpen}
                aria-controls="theme-options-panel"
                className="flex w-full cursor-pointer items-center justify-between gap-4 text-left"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-ink">Giao diện hiển thị</div>
                  <div className="text-xs text-ink-soft">
                    Chọn nền giấy ấm ban ngày, sương mai tươi mát, trà thất ban đêm hoặc theo cài đặt thiết bị.
                  </div>
                </div>
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink">
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${
                      themeOptionsOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </span>
              </button>

              {themeOptionsOpen && (
                <div
                  id="theme-options-panel"
                  role="group"
                  aria-label="Chọn giao diện Ngày, Tươi mát, Đêm hoặc Theo thiết bị"
                  className="zen-btn-glass mt-3.5 grid w-full grid-cols-2 gap-1.5 !rounded-[20px] p-1.5 sm:inline-flex sm:w-auto sm:flex-nowrap sm:items-center sm:gap-1 sm:!rounded-full sm:p-1"
                >
                  {(
                    [
                      { value: 'light', label: 'Ngày' },
                      { value: 'fresh', label: 'Tươi mát' },
                      { value: 'dark', label: 'Đêm' },
                      { value: 'system', label: 'Theo thiết bị' },
                    ] as const
                  ).map((option) => {
                    const active = preferences.theme === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => void updatePreferences({ theme: option.value })}
                        className={`min-h-[42px] whitespace-nowrap rounded-full px-3 text-xs font-medium transition-all sm:min-h-[40px] sm:px-3.5 ${
                          active
                            ? 'zen-btn-glass-active'
                            : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
              <div>
                <label
                  htmlFor="large-text-toggle"
                  className="flex items-center gap-1.5 text-sm font-medium text-ink"
                >
                  <Type className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                  <span>Cỡ chữ lớn (Large Text)</span>
                </label>
                <p className="text-xs text-ink-soft">
                  Tăng kích thước chữ toàn ứng dụng để đọc nhẹ mắt và rõ ràng hơn.
                </p>
              </div>
              <button
                id="large-text-toggle"
                type="button"
                role="switch"
                aria-checked={Boolean(preferences.largeText)}
                aria-label="Cỡ chữ lớn"
                onClick={() => void updatePreferences({ largeText: !preferences.largeText })}
                className="zen-switch"
              >
                <span className="zen-switch-thumb" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
                  <BookOpenText className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                  <span>Chế độ đọc sách</span>
                </div>
                <p className="text-xs text-ink-soft">
                  Làm mờ hoặc ẩn các thanh điều hướng khi bạn đang ở trong trang đọc sâu.
                </p>
              </div>
              <div
                role="radiogroup"
                aria-label="Chọn Chế độ đọc sách"
                className="zen-btn-glass inline-flex shrink-0 items-center gap-1 p-1"
              >
                {READING_FOCUS_OPTIONS.map((option) => {
                  const selected = readingFocusMode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setReadingFocusMode(option.value)}
                      className={`min-h-[38px] cursor-pointer whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors ${
                        selected
                          ? 'zen-btn-glass-active'
                          : 'text-ink-soft hover:bg-mist/40 hover:text-ink'
                      }`}
                    >
                      {option.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
              <div>
                <label htmlFor="reduced-motion-toggle" className="block text-sm font-medium text-ink">
                  Giảm chuyển động chuyển trang
                </label>
                <p className="text-xs text-ink-soft">
                  Thu gọn hiệu ứng lật trang khi chuyển qua lại giữa các trang, giữ chuyển cảnh nhẹ nhàng và mượt mà.
                </p>
              </div>
              <button
                id="reduced-motion-toggle"
                type="button"
                role="switch"
                aria-checked={preferences.reducedMotion}
                aria-label="Giảm chuyển động chuyển trang"
                onClick={() => void updatePreferences({ reducedMotion: !preferences.reducedMotion })}
                className="zen-switch"
              >
                <span className="zen-switch-thumb" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
              <div>
                <label
                  htmlFor="reduced-other-motion-toggle"
                  className="block text-sm font-medium text-ink"
                >
                  Giảm chuyển động khác trong ứng dụng
                </label>
                <p className="text-xs text-ink-soft">
                  Thu gọn hiệu ứng vòng tròn thở, Vườn Tâm, hồ cá Koi, gấp giấy và các hoạt ảnh khác.
                </p>
              </div>
              <button
                id="reduced-other-motion-toggle"
                type="button"
                role="switch"
                aria-checked={preferences.reducedOtherMotion}
                aria-label="Giảm chuyển động khác trong ứng dụng"
                onClick={() =>
                  void updatePreferences({ reducedOtherMotion: !preferences.reducedOtherMotion })
                }
                className="zen-switch"
              >
                <span className="zen-switch-thumb" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-ink">Cài đặt ứng dụng ngoại tuyến (PWA)</div>
                  <div className="text-xs text-ink-soft">
                    Sử dụng Hộp lo lắng, Vườn Tâm và Bình yên ngay cả khi không có mạng.
                  </div>
                </div>
                <PWAInstallButton />
              </div>

              <div className="space-y-3 border-t border-hairline pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
                      <LayoutGrid className="h-4 w-4 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                      <span>Widget 1 · Ngày giờ &amp; Kinh trên màn hình chính</span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      Hiển thị ngày dương – âm lịch, lời chào an lành và câu quán niệm MN 10 ngay ngoài ứng dụng.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void refreshInstalledPwaWidgets(widgetMn10Index).then((res) => {
                          setStatusMessage(
                            res.synced
                              ? 'Đã gửi yêu cầu làm mới dữ liệu Widget 1 tới Service Worker.'
                              : 'Service Worker chưa kích hoạt ở ngữ cảnh hiện tại; Widget 1 sẽ tự đồng bộ khi cài PWA.'
                          );
                        });
                      }}
                      className="zen-btn-glass min-h-[36px] whitespace-nowrap px-2.5 py-1 text-[11.5px] text-ink-soft hover:text-ink sm:px-3.5 sm:text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                      <span>Đồng bộ Widget</span>
                    </button>

                    <Link
                      to={WIDGET_1_ROUTE}
                      className="zen-btn-secondary min-h-[36px]! whitespace-nowrap px-2.5! py-1! text-[11.5px] sm:px-3.5! sm:text-xs"
                    >
                      <span>Mở Widget 1</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => setInstallGuideOpen(true)}
                      aria-label="Cách dùng sau khi cài"
                      title="Cách dùng sau khi cài"
                      className="zen-btn-glass inline-flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center p-0! text-ink-soft hover:text-ink"
                    >
                      <HelpCircle className="h-4 w-4 text-sage-deep" strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <HomeTodayWidgetCard
                  variant="preview"
                  dateMeta={widgetDateMeta}
                  greeting={widgetGreeting}
                  monkVisual={widgetMonk}
                  activeContemplation={widgetContemplation}
                  mn10Index={widgetMn10Index}
                  onAdvanceContemplation={() => {
                    setWidgetMn10Index((prev) => {
                      const next = getNextMn10Index(prev);
                      notifyServiceWorkerWidgetRefresh(next);
                      return next;
                    });
                  }}
                  prefersReduced={prefersReduced}
                />
              </div>
            </div>

            <div className="flex justify-end border-t border-hairline/70 pt-3">
              <button
                type="button"
                onClick={() => setAppearanceOpen(false)}
                aria-label="Thu gọn Giao diện & Trợ năng"
                title="Thu gọn"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
              >
                <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Screen-Lock PIN (4-6 digits, WebCrypto salted PBKDF2 hash, Collapsed by default) */}
      <section aria-labelledby="pin-lock-heading" className="zen-card p-4 sm:p-6">
        <button
          type="button"
          onClick={() => setPinSectionOpen((prev) => !prev)}
          aria-expanded={pinSectionOpen}
          aria-controls="pin-lock-panel"
          className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2 text-sage-deep">
            <KeyRound className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <h2
              id="pin-lock-heading"
              className="font-serif-zen text-xl font-medium text-ink sm:text-[1.375rem]"
            >
              Khóa ứng dụng bằng mã PIN (4–6 số)
            </h2>
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                pinSectionOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </span>
        </button>

        {pinSectionOpen && (
          <div id="pin-lock-panel" className="mt-4 space-y-4 border-t border-hairline pt-4">
            {pinConfig && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleLockNow}
                  className="zen-btn-secondary !min-h-[40px] px-4 text-xs"
                >
                  <Lock className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                  <span>Khóa màn hình ngay</span>
                </button>
              </div>
            )}

            <p className="rounded-2xl border border-hairline bg-paper px-4 py-3 text-xs leading-relaxed text-ink-soft">
              <strong className="text-ink">Thông tin trung thực: </strong>
              Đây là khóa màn hình, không phải mã hóa dữ liệu. Mã PIN được băm có muối (salted hash) bằng WebCrypto và chỉ lưu cục bộ để tránh người khác mở ứng dụng trực tiếp trên trình duyệt.
            </p>

            <form onSubmit={(e) => void handleSavePin(e)} className="space-y-3">
              {pinConfig && (
                <div>
                  <label
                    htmlFor="current-pin-input"
                    className="block text-xs font-medium text-ink-soft"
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
                    className="zen-input mt-1 w-full bg-paper font-mono-tabular text-sm sm:max-w-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-pin-input" className="block text-xs font-medium text-ink-soft">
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
                    className="zen-input mt-1 w-full bg-paper font-mono-tabular text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="confirm-pin-input"
                    className="block text-xs font-medium text-ink-soft"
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
                    className="zen-input mt-1 w-full bg-paper font-mono-tabular text-sm"
                  />
                </div>
              </div>

              {pinError && (
                <p role="alert" className="text-xs text-seal-text">
                  {pinError}
                </p>
              )}

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="submit"
                  disabled={pinBusy}
                  className="zen-btn-primary text-xs disabled:opacity-50"
                >
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{pinConfig ? 'Đổi mã PIN' : 'Bật khóa màn hình PIN'}</span>
                </button>

                {pinConfig && (
                  <button
                    type="button"
                    onClick={() => void handleRemovePin()}
                    className="zen-btn-secondary text-xs text-ink-soft"
                  >
                    <span>Tắt khóa PIN</span>
                  </button>
                )}
              </div>
            </form>

            <div className="flex justify-end border-t border-hairline/70 pt-3">
              <button
                type="button"
                onClick={() => setPinSectionOpen(false)}
                aria-label="Thu gọn Khóa ứng dụng bằng mã PIN"
                title="Thu gọn"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
              >
                <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Data Ownership Controls (Collapsed by default) */}
      <section aria-labelledby="data-management-heading" className="zen-card p-4 sm:p-6">
        <button
          type="button"
          onClick={() => setDataManagementOpen((prev) => !prev)}
          aria-expanded={dataManagementOpen}
          aria-controls="data-management-panel"
          className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
        >
          <h2
            id="data-management-heading"
            className="font-serif-zen text-xl font-medium text-ink sm:text-[1.375rem]"
          >
            Quản lý dữ liệu cá nhân
          </h2>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                dataManagementOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </span>
        </button>

        {dataManagementOpen && (
          <div id="data-management-panel" className="mt-4 space-y-4 border-t border-hairline pt-4">
            <p className="text-xs leading-relaxed text-ink-soft">
              Xuất toàn bộ dữ liệu (bao gồm Hộp lo lắng, Check-in, Thought Record, Hộp cứu hộ, Giấc ngủ và cài đặt) để lưu giữ hoặc khôi phục trên thiết bị khác.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => void handleExportAll()}
                className="zen-btn-secondary text-sm"
              >
                <Download className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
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
                className="zen-btn-secondary text-sm"
              >
                <Upload className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                <span>Nhập dữ liệu (JSON)</span>
              </button>

              {!standaloneMode && (
                <button
                  type="button"
                  disabled={exportingHtml}
                  onClick={() => void handleExportHtmlApp()}
                  className="zen-btn-secondary text-sm disabled:opacity-60"
                >
                  <FileCode2 className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                  <span>{exportingHtml ? 'Đang tạo tệp HTML...' : 'Xuất ứng dụng (file .html)'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="zen-btn-secondary text-sm"
              >
                <RotateCcw className="h-4 w-4 text-ink-soft" strokeWidth={1.5} aria-hidden="true" />
                <span>Đặt lại cài đặt mặc định</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmClearStep1Open(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--seal-border)] bg-[var(--seal-tint)] px-5 py-2 text-sm font-medium text-seal-text transition-colors hover:border-seal"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Xóa toàn bộ dữ liệu cá nhân</span>
              </button>
            </div>

            <div className="flex justify-end border-t border-hairline/70 pt-3">
              <button
                type="button"
                onClick={() => setDataManagementOpen(false)}
                aria-label="Thu gọn Quản lý dữ liệu cá nhân"
                title="Thu gọn"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
              >
                <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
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
      {confirmClearStep2Open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wipe-step2-title"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setConfirmClearStep2Open(false);
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setConfirmClearStep2Open(false);
            }}
          >
            <div className="zen-card zen-notification-surface max-h-[calc(100dvh-1.5rem)] w-full max-w-md space-y-4 overflow-y-auto p-5 zen-scrollbar sm:max-h-[calc(100dvh-2.5rem)] sm:p-6">
              <h2
                id="wipe-step2-title"
                className="font-serif-zen text-xl font-medium text-ink sm:text-2xl"
              >
                Xác nhận lớp 2: Không thể hoàn tác
              </h2>
              <p className="text-sm leading-relaxed text-ink-soft">
                Dữ liệu chỉ nằm trên thiết bị này nên sau khi xóa sẽ không thể khôi phục nếu bạn chưa xuất bản sao lưu JSON.
              </p>

              <label className="flex items-start gap-2.5 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={wipeConfirmChecked}
                  onChange={(e) => setWipeConfirmChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--seal-fill)]"
                />
                <span>Tôi hiểu rằng toàn bộ dữ liệu trên thiết bị này sẽ bị xóa vĩnh viễn.</span>
              </label>

              <div>
                <label htmlFor="wipe-confirm-word" className="block text-xs text-ink-soft">
                  Gõ <strong className="font-mono-tabular text-ink">XOA</strong> để xác nhận:
                </label>
                <input
                  id="wipe-confirm-word"
                  type="text"
                  value={wipeConfirmText}
                  onChange={(e) => setWipeConfirmText(e.target.value)}
                  placeholder="XOA"
                  className="zen-input mt-1.5 w-full bg-paper font-mono-tabular text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmClearStep2Open(false)}
                  className="zen-btn-secondary px-4 text-sm"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={!wipeConfirmChecked || wipeConfirmText.trim().toUpperCase() !== 'XOA'}
                  onClick={() => void handleConfirmClearAllFinal()}
                  className="zen-btn-seal px-5 text-sm disabled:opacity-40"
                >
                  Xóa vĩnh viễn toàn bộ
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      {/* Install & Widget Usage Guide Popup */}
      {installGuideOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-xs sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-guide-title"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setInstallGuideOpen(false);
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setInstallGuideOpen(false);
            }}
          >
            <div className="zen-card zen-notification-surface zen-scrollbar max-h-[calc(100dvh-1.5rem)] w-full max-w-lg space-y-4 overflow-y-auto p-5 sm:max-h-[calc(100dvh-2.5rem)] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-sage-deep">
                  <HelpCircle className="h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                  <h2
                    id="install-guide-title"
                    className="font-serif-zen text-xl font-medium text-ink sm:text-2xl"
                  >
                    Cách dùng sau khi cài
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(false)}
                  aria-label="Đóng hướng dẫn"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </button>
              </div>

              <ul className="list-disc space-y-2.5 pl-4 text-xs leading-relaxed text-ink-soft sm:text-sm">
                <li>
                  <strong className="font-medium text-ink">Windows (Edge / Chrome / Cốc Cốc):</strong> Trên Windows 11 (Edge/Chrome), mở bảng Widgets (<span className="font-mono-tabular">Win + W</span>) và chọn thêm <em>AN TÂM · Ngày giờ &amp; Kinh</em>. Trên Cốc Cốc, nhấn biểu tượng cài đặt trên thanh địa chỉ (hoặc <em>Menu → Lưu và chia sẻ → Cài đặt AN TÂM</em>) rồi chuột phải vào biểu tượng ứng dụng để mở nhanh <em>Widget 1</em>, hoặc tạo lối tắt mở thẳng trang <span className="font-mono-tabular">/widget/1</span>.
                </li>
                <li>
                  <strong className="font-medium text-ink">macOS (Safari / Cốc Cốc / Chrome):</strong> Trên Safari (macOS Sonoma trở lên), chọn <em>Tệp (File) → Thêm vào Dock (Add to Dock)</em> hoặc nút <em>Chia sẻ → Thêm vào Dock</em>. Trên Cốc Cốc hoặc Chrome, bấm biểu tượng cài đặt ở cuối thanh địa chỉ (hoặc <em>Menu → Tạo lối tắt…</em>). Bạn có thể mở trang <span className="font-mono-tabular">/widget/1</span> rồi thêm riêng vào Dock để xem nhanh như một thẻ đồng hành tối giản.
                </li>
                <li>
                  <strong className="font-medium text-ink">iPhone / iPad / Android (Safari / Chrome / Cốc Cốc):</strong> Nhấn giữ biểu tượng ứng dụng đã cài để mở nhanh lối tắt <em>Widget 1</em>, hoặc mở trang <span className="font-mono-tabular">/widget/1</span> rồi chọn <em>Chia sẻ → Thêm vào Màn hình chính</em> (Safari) hay <em>Menu → Thêm vào Màn hình chính</em> (Chrome/Cốc Cốc).
                </li>
              </ul>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(false)}
                  className="zen-btn-primary !min-h-[40px] px-5 text-xs sm:text-sm"
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
