import React from 'react';
import { RefreshCw } from 'lucide-react';
import {
  checkForAppUpdate,
  clearPendingRestartUpdate,
  performHardAppReload,
} from '../../services/app/appUpdateService.ts';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  restarting: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  public state: AppErrorBoundaryState = {
    hasError: false,
    restarting: false,
  };

  public static getDerivedStateFromError(): Partial<AppErrorBoundaryState> {
    return { hasError: true };
  }

  public componentDidCatch(error: Error): void {
    console.warn('[AN TÂM] Caught render boundary error, prompting restart:', error.message);
  }

  private handleRestartNow = async (): Promise<void> => {
    if (this.state.restarting) return;
    this.setState({ restarting: true });

    clearPendingRestartUpdate();
    const fallbackTimer = window.setTimeout(() => {
      void performHardAppReload({ resetToRoot: true, unregisterWorkers: true });
    }, 1500);

    try {
      await checkForAppUpdate({ applyIfAvailable: true });
    } catch {
      // Reload proceeds in finally
    } finally {
      window.clearTimeout(fallbackTimer);
      await performHardAppReload({ resetToRoot: true, unregisterWorkers: true });
    }
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 z-[110] flex items-center justify-center bg-paper p-3 text-ink sm:p-5">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="app-boundary-restart-title"
          aria-describedby="app-boundary-restart-desc"
          className="zen-card max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto p-5 zen-scrollbar sm:max-h-[calc(100dvh-2.5rem)] sm:p-7"
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sage/35 bg-mist text-sage-deep"
            >
              <RefreshCw
                className={`h-4 w-4 ${this.state.restarting ? 'animate-spin' : ''}`}
                strokeWidth={1.7}
              />
            </span>
            <div className="min-w-0">
              <h2
                id="app-boundary-restart-title"
                className="font-serif-zen text-xl font-medium leading-snug text-ink sm:text-2xl"
              >
                Cần khởi động lại ứng dụng để cập nhật phiên bản
              </h2>
              <p
                id="app-boundary-restart-desc"
                className="mt-2.5 text-sm leading-relaxed text-ink-soft"
              >
                Phiên bản đang mở cần khởi động lại để đồng bộ với bản cập nhật mới và hiển thị ổn định. Nhấn OK để cập nhật ngay — dữ liệu cá nhân trên thiết bị vẫn được giữ nguyên vẹn.
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end">
            <button
              type="button"
              disabled={this.state.restarting}
              onClick={() => void this.handleRestartNow()}
              className="zen-btn-primary min-w-[96px] px-5 text-sm disabled:opacity-70"
            >
              {this.state.restarting ? 'Đang cập nhật…' : 'OK'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
