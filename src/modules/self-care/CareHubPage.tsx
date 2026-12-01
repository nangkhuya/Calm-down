import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  HeartHandshake,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { TherapyDisclaimer } from '../../components/safety/SafetyNotice.tsx';
import {
  exportTherapyJsonString,
  importTherapyJsonString,
  listEmotionCheckIns,
  THERAPY_STORAGE_SCHEMA_VERSION,
} from '../../services/storage/therapyStorage.ts';
import { HorizontalCardCarousel } from '../../components/layout/HorizontalCardCarousel.tsx';
import { CareToolCard } from './CareToolCard.tsx';
import { CARE_TOOLS } from './careToolsData.ts';
import { MindGardenSection } from './mind-garden/MindGardenSection.tsx';

export const CareHubPage: React.FC = () => {
  const [checkInCount, setCheckInCount] = useState(0);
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

      <section aria-labelledby="care-tools-heading" className="space-y-4 border-t border-hairline pt-7 sm:pt-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-sage-deep">
            <HeartHandshake className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <h2 id="care-tools-heading" className="font-sans text-xs font-medium uppercase tracking-[0.14em] text-ink-faint">
              Thực hành tự chăm sóc · Lưu hoàn toàn trên thiết bị
            </h2>
          </div>
          <p className="text-xs text-ink-faint">Không gửi máy chủ · Không đánh giá</p>
        </div>
        <HorizontalCardCarousel
          items={enabledTools.map((tool) => ({ ...tool, label: tool.title }))}
          ariaLabel="Danh sách công cụ thực hành Vườn Tâm — vuốt ngang để chuyển"
          dotsAriaLabel="Chọn công cụ Vườn Tâm"
          renderItem={(tool) => <CareToolCard tool={tool} checkInCount={checkInCount} />}
        />
      </section>

      <section className="zen-card p-5 sm:p-8">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
          <div className="flex-1 space-y-3">
            <div>
              <h2 className="font-serif-zen text-2xl font-medium text-ink">
                Sao lưu & Khôi phục dữ liệu riêng
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                Toàn bộ dữ liệu Vườn Tâm nằm hoàn toàn trên thiết bị (phiên bản lưu trữ v{THERAPY_STORAGE_SCHEMA_VERSION}). Bạn có thể xuất tệp JSON để sao lưu hoặc nhập lại khi đổi thiết bị.
              </p>
            </div>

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
          </div>
        </div>
      </section>

      <TherapyDisclaimer />
    </div>
  );
};
