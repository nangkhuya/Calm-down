import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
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
import { CARE_TOOLS } from './careToolsData.ts';

export const CareHubPage: React.FC = () => {
  const [checkInCount, setCheckInCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enabledTools = useMemo(() => CARE_TOOLS.filter((tool) => tool.enabled), []);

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
        `Đã xuất dữ liệu Chăm sóc tâm ra tệp JSON (phiên bản cấu trúc v${THERAPY_STORAGE_SCHEMA_VERSION}).`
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
          Chăm sóc tâm
        </h1>
        <p className="mt-2 text-base leading-relaxed text-[var(--text-secondary)]">
          Những bài thực hành ngắn, dịu nhẹ để quan sát cảm xúc, lắng nghe cơ thể và chăm sóc tâm trí theo nhịp của riêng bạn. Không gửi máy chủ, không AI, không đánh giá.
        </p>
      </header>

      {/* Enabled Tools Grid (unbuilt tools remain hidden) */}
      <section aria-labelledby="care-tools-heading">
        <h2 id="care-tools-heading" className="sr-only">
          Danh sách công cụ chăm sóc tâm
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {enabledTools.map((tool) => (
            <div
              key={tool.id}
              className="flex flex-col justify-between rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 transition-colors hover:bg-[var(--bg-surface-elevated)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-lg bg-[var(--accent-primary)]/12 px-2.5 py-1 font-medium text-[var(--accent-primary)]">
                    {tool.approach}
                  </span>
                  <span className="font-mono-tabular text-[var(--text-muted)]">
                    {tool.durationHint}
                  </span>
                </div>
                <h3 className="mt-4 font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                  {tool.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {tool.subtitle}
                </p>
                {tool.id === 'quick-checkin' && (
                  <p className="mt-3 font-mono-tabular text-xs text-[var(--text-muted)]">
                    Đã lưu trên máy: {checkInCount} lượt check-in
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <Link
                  to={tool.to}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <span>Bắt đầu</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                {tool.id === 'quick-checkin' && (
                  <Link
                    to="/care/check-in?tab=trends"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Xem xu hướng</span>
                  </Link>
                )}
                {tool.id === 'stabilize-now' && (
                  <Link
                    to="/care/stabilize?tab=efficacy"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Xem hiệu quả</span>
                  </Link>
                )}
                {tool.id === 'cbt-thought-record' && (
                  <Link
                    to="/care/cbt?tab=history"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Lịch sử & nháp</span>
                  </Link>
                )}
                {tool.id === 'cbt-worry-time' && (
                  <Link
                    to="/care/worry-time?tab=history"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Lịch sử đóng hộp</span>
                  </Link>
                )}
                {tool.id === 'behavioral-activation' && (
                  <Link
                    to="/care/behavioral-activation?tab=insights"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Việc nâng tâm trạng</span>
                  </Link>
                )}
                {tool.id === 'act-values' && (
                  <Link
                    to="/care/act?tab=defusion"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Tách khỏi suy nghĩ</span>
                  </Link>
                )}
                {tool.id === 'self-compassion' && (
                  <Link
                    to="/care/self-compassion?tab=gratitude"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>3 điều biết ơn</span>
                  </Link>
                )}
                {tool.id === 'sleep-care' && (
                  <Link
                    to="/care/sleep?tab=meditation"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Thiền ngủ</span>
                  </Link>
                )}
              </div>
            </div>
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
                Toàn bộ dữ liệu Chăm sóc tâm nằm hoàn toàn trên thiết bị (phiên bản lưu trữ v{THERAPY_STORAGE_SCHEMA_VERSION}). Bạn có thể xuất tệp JSON để sao lưu hoặc nhập lại khi đổi thiết bị.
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
                aria-label="Chọn tệp JSON để nhập dữ liệu Chăm sóc tâm"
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
