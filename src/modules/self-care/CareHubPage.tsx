import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { GardenIcon } from '../../components/artwork/index.ts';
import { TherapyDisclaimer } from '../../components/safety/SafetyNotice.tsx';
import {
  exportTherapyJsonString,
  importTherapyJsonString,
  listEmotionCheckIns,
  THERAPY_STORAGE_SCHEMA_VERSION,
} from '../../services/storage/therapyStorage.ts';
import { HorizontalCardCarousel } from '../../components/layout/HorizontalCardCarousel.tsx';
import { CareBreathingTimer } from './CareBreathingTimer.tsx';
import { CareToolCard } from './CareToolCard.tsx';
import { CARE_TOOLS } from './careToolsData.ts';
import { MindGardenSection } from './mind-garden/MindGardenSection.tsx';

export const CareHubPage: React.FC = () => {
  const [checkInCount, setCheckInCount] = useState(0);
  const [backupSectionOpen, setBackupSectionOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enabledTools = useMemo(
    () => CARE_TOOLS.filter((tool) => tool.enabled && (tool.hub ?? 'care') === 'care'),
    []
  );

  const refreshSummary = useCallback(async () => {
    try {
      const checkIns = await listEmotionCheckIns();
      setCheckInCount(checkIns.length);
    } catch {
      // Non-blocking summary read
    }
  }, []);

  useEffect(() => {
    void refreshSummary();
  }, [refreshSummary]);

  const handleExportJson = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const json = await exportTherapyJsonString();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const dateTag = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `antam-cham-soc-tam-${dateTag}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage(
        `Đã xuất dữ liệu Vườn Tâm ra tệp JSON (phiên bản cấu trúc v${THERAPY_STORAGE_SCHEMA_VERSION}).`
      );
    } catch {
      setErrorMessage('Chưa thể xuất tệp JSON lúc này. Xin hãy thử lại.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const result = await importTherapyJsonString(text, 'merge');
      await refreshSummary();
      setStatusMessage(`Đã nhập ${result.importedCount} bản ghi vào bộ nhớ trên thiết bị.`);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Không thể nhập tệp JSON này.'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="animate-view-enter space-y-8 overflow-x-clip sm:space-y-10">
      <MindGardenSection />

      <CareBreathingTimer />

      <section aria-labelledby="care-tools-heading" className="space-y-4 border-t border-hairline pt-7 sm:pt-8">
        <div className="flex flex-col items-center gap-1 text-center">
          <h2
            id="care-tools-heading"
            className="font-serif-zen inline-flex items-center justify-center gap-2 text-[1.0625rem] font-semibold leading-snug text-[#7D1E2E] dark:text-[#DF7A84] sm:text-[1.125rem]"
          >
            <GardenIcon className="h-[18px] w-[18px] shrink-0" />
            <span>Thực hành tự chăm sóc</span>
          </h2>
          <p className="text-xs text-ink-faint">Lưu hoàn toàn trên thiết bị</p>
        </div>
        <HorizontalCardCarousel
          items={enabledTools.map((tool) => ({ ...tool, label: tool.title }))}
          ariaLabel="Danh sách công cụ thực hành Vườn Tâm — vuốt ngang để chuyển"
          dotsAriaLabel="Chọn công cụ Vườn Tâm"
          renderItem={(tool) => <CareToolCard tool={tool} checkInCount={checkInCount} />}
        />
      </section>

      <section aria-labelledby="care-backup-heading" className="zen-card p-4 sm:p-6">
        <button
          type="button"
          onClick={() => setBackupSectionOpen((prev) => !prev)}
          aria-expanded={backupSectionOpen}
          aria-controls="care-backup-panel"
          className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5 text-sage-deep">
            <ShieldCheck className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <h2
              id="care-backup-heading"
              className="font-serif-zen text-xl font-medium text-ink sm:text-[1.375rem]"
            >
              Sao lưu &amp; Khôi phục dữ liệu riêng
            </h2>
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                backupSectionOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </span>
        </button>

        {backupSectionOpen && (
          <div id="care-backup-panel" className="mt-4 space-y-3 border-t border-hairline pt-4">
            <p className="text-xs leading-relaxed text-ink-soft">
              Toàn bộ dữ liệu Vườn Tâm nằm hoàn toàn trên thiết bị (phiên bản lưu trữ v{THERAPY_STORAGE_SCHEMA_VERSION}). Bạn có thể xuất tệp JSON để sao lưu hoặc nhập lại khi đổi thiết bị.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleExportJson()}
                className="zen-btn-secondary text-xs"
              >
                <Download className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                <span>Xuất JSON</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportFile(e)}
                className="sr-only"
                aria-label="Chọn tệp JSON để nhập dữ liệu Vườn Tâm"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="zen-btn-secondary text-xs"
              >
                <Upload className="h-4 w-4 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                <span>Nhập JSON</span>
              </button>
            </div>

            {statusMessage && (
              <p role="status" className="text-xs text-sage-deep">
                {statusMessage}
              </p>
            )}
            {errorMessage && (
              <p role="alert" className="text-xs text-seal-text">
                {errorMessage}
              </p>
            )}

            <div className="flex justify-end border-t border-hairline/70 pt-3">
              <button
                type="button"
                onClick={() => setBackupSectionOpen(false)}
                aria-label="Thu gọn Sao lưu & Khôi phục dữ liệu riêng"
                title="Thu gọn"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-soft transition-colors hover:border-sage/45 hover:text-ink"
              >
                <ChevronUp className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      <TherapyDisclaimer />
    </div>
  );
};
