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
import { CareToolCard } from './CareToolCard.tsx';
import { CARE_TOOLS } from './careToolsData.ts';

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
    <div className="animate-view-enter space-y-8">
      <header className="max-w-2xl">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)]">
          <HeartHandshake className="h-4 w-4" aria-hidden="true" />
          <span>Thực hành tự chăm sóc · Lưu hoàn toàn trên thiết bị</span>
        </div>
        <h1 className="mt-2 font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          Vườn Tâm
        </h1>
        <p className="mt-2 text-base leading-relaxed text-[var(--text-secondary)]">
          Những bài thực hành ngắn, dịu nhẹ để quan sát cảm xúc, lắng nghe cơ thể và chăm sóc tâm trí theo nhịp của riêng bạn. Không gửi máy chủ, không AI, không đánh giá.
        </p>
      </header>

      {/* Enabled Tools Grid */}
      <section aria-labelledby="care-tools-heading">
        <h2 id="care-tools-heading" className="sr-only">
          Danh sách công cụ chăm sóc tâm
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {enabledTools.map((tool) => (
            <CareToolCard key={tool.id} tool={tool} checkInCount={checkInCount} />
          ))}
        </div>
      </section>

      {/* Local Data Backup (Export / Import JSON) */}
      <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
          <div className="flex-1 space-y-3">
            <div>
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Sao lưu & Khôi phục dữ liệu riêng
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Toàn bộ dữ liệu Vườn Tâm nằm hoàn toàn trên thiết bị (phiên bản lưu trữ v{THERAPY_STORAGE_SCHEMA_VERSION}). Bạn có thể xuất tệp JSON để sao lưu hoặc nhập lại khi đổi thiết bị.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleExportJson()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
              >
                <Download className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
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
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
              >
                <Upload className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Nhập JSON</span>
              </button>
            </div>

            {statusMessage && (
              <p role="status" className="text-xs text-[var(--accent-primary)]">
                {statusMessage}
              </p>
            )}
            {errorMessage && (
              <p role="alert" className="text-xs text-[#B85454]">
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
