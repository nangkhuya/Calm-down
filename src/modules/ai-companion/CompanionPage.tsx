import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Send,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { useOnlineStatus } from '../../hooks/useOnlineStatus.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  CompanionClientError,
  sendCompanionMessage,
} from '../../services/ai/companionClient.ts';
import type {
  CompanionMessage,
  CompanionMode,
  RequestedCompanionMode,
  SafetyLevel,
} from '../../types/index.ts';
import { CareToolCard } from '../self-care/CareToolCard.tsx';
import { CARE_TOOLS } from '../self-care/careToolsData.ts';

function createMsgId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const MODE_LABELS: Record<CompanionMode, string> = {
  listen: 'Lắng nghe',
  untangle: 'Gỡ rối',
  ground: 'Tiếp đất',
};

export const CompanionPage: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { preferences, updatePreferences } = usePreferences();

  const companionTools = useMemo(
    () => CARE_TOOLS.filter((tool) => tool.enabled && tool.hub === 'companion'),
    []
  );

  // Strictly in-memory session state (never persisted)
  const [messages, setMessages] = useState<CompanionMessage[]>([]);
  const [selectedMode, setSelectedMode] = useState<RequestedCompanionMode>('auto');
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestSafety, setLatestSafety] = useState<SafetyLevel>('none');

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: preferences.reducedMotion ? 'auto' : 'smooth' });
  }, [messages, isSending, preferences.reducedMotion]);

  const handleAcceptNotice = () => {
    void updatePreferences({ aiNoticeAccepted: true });
  };

  const handleClearSession = () => {
    setMessages([]);
    setInput('');
    setErrorMsg(null);
    setLatestSafety('none');
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending || !isOnline) return;

    setErrorMsg(null);
    const userMsg: CompanionMessage = {
      id: createMsgId(),
      role: 'user',
      content: trimmed,
      createdAt: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);

    try {
      const reply = await sendCompanionMessage({
        message: trimmed,
        mode: selectedMode,
        sessionContext: messages.slice(-12).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const assistantMsg: CompanionMessage = {
        id: createMsgId(),
        role: 'assistant',
        content: reply.response,
        suggestedMode: reply.suggestedMode,
        safetyLevel: reply.safetyLevel,
        suggestedAction: reply.suggestedAction,
        createdAt: Date.now(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
      if (reply.safetyLevel !== 'none') {
        setLatestSafety(reply.safetyLevel);
      }
    } catch (err: unknown) {
      console.error('[AN TÂM Companion] Lỗi xử lý hội thoại:', err);
      if (err instanceof CompanionClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Không thể gửi tin nhắn lúc này. Xin hãy thử lại sau một nhịp.');
      }
    } finally {
      setIsSending(false);
    }
  };

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="animate-view-enter mx-auto flex max-w-4xl flex-col gap-8">
      <header>
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          {VI_COPY.companion.title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          Các công cụ hỗ trợ trực tiếp trên thiết bị và không gian trò chuyện lắng nghe khi bạn muốn chia sẻ thêm.
        </p>
      </header>

      {/* On-Device Companion Tools (Moved from Vườn Tâm) */}
      <section aria-labelledby="companion-tools-heading" className="space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="companion-tools-heading"
            className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]"
          >
            Hỗ trợ tức thì & Chăm sóc nền tảng
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            Lưu hoàn toàn trên thiết bị · Không gửi AI
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {companionTools.map((tool) => (
            <CareToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      {/* AI Companion Chat Section */}
      <div className="space-y-6 border-t border-[var(--border-hairline)] pt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Trò chuyện cùng AI
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {preferences.aiNoticeAccepted
                ? 'Cuộc trò chuyện chỉ giữ tạm trong phiên này và không lưu vào cơ sở dữ liệu.'
                : VI_COPY.companion.subtitle}
            </p>
          </div>
          {preferences.aiNoticeAccepted && messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearSession}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Làm mới phiên</span>
            </button>
          )}
        </div>

        {!preferences.aiNoticeAccepted ? (
          <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="flex items-center gap-2.5 text-[var(--accent-primary)]">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              <h3 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                {VI_COPY.companion.privacyGateTitle}
              </h3>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
              {VI_COPY.companion.privacyGateBody}
            </p>

            <ul className="mt-4 space-y-2.5 border-t border-[var(--border-hairline)] pt-4 text-sm text-[var(--text-secondary)]">
              {VI_COPY.companion.privacyGateNotes.map((item) => (
                <li key={item} className="leading-relaxed">
                  · {item}
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/privacy"
                className="text-xs font-medium text-[var(--accent-primary)] underline-offset-4 hover:underline"
              >
                Đọc chi tiết về quyền riêng tư
              </Link>
              <button
                type="button"
                onClick={handleAcceptNotice}
                className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                {VI_COPY.companion.privacyGateAccept}
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Mode Switcher */}
            <section aria-label="Chọn chế độ đồng hành" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {VI_COPY.companion.modes.map((m) => {
                const active = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMode(m.id)}
                    className={`min-h-[52px] rounded-2xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                    }`}
                  >
                    <div className="text-sm font-medium">{m.label}</div>
                    <div
                      className={`mt-0.5 line-clamp-2 text-[11px] leading-snug ${
                        active ? 'opacity-85' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {m.description}
                    </div>
                  </button>
                );
              })}
            </section>

      {/* Layered Safety Support Banner */}
      {latestSafety !== 'none' && (
        <aside
          role="alert"
          className="rounded-2xl border border-[#8B3A3A]/40 bg-[#8B3A3A]/10 p-5 text-sm leading-relaxed text-[var(--text-primary)]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B85454]" aria-hidden="true" />
            <div className="space-y-2">
              <p className="font-medium">
                {latestSafety === 'urgent'
                  ? 'Sự an toàn của bạn là điều quan trọng nhất lúc này.'
                  : 'Bạn không cần phải gánh chịu điều này một mình.'}
              </p>
              <p className="text-[var(--text-secondary)]">
                AN TÂM là ứng dụng hỗ trợ tinh thần thường ngày và không thể đảm bảo an toàn khẩn cấp hoặc thay thế chăm sóc y tế. Xin hãy kết nối ngay với một người thân tin cậy, bác sĩ, hoặc dịch vụ cấp cứu / hỗ trợ y tế tại địa phương nơi bạn ở.
              </p>
            </div>
          </div>
        </aside>
      )}

      {/* Offline Unavailable State */}
      {!isOnline && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)]"
        >
          <div className="flex items-start gap-3">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
            <div>
              <p className="font-medium text-[var(--text-primary)]">
                Tính năng Đồng hành AI hiện không khả dụng khi ngoại tuyến
              </p>
              <p className="mt-1">
                AN TÂM không tự động xếp hàng chờ gửi nội dung riêng tư của bạn. Khi có kết nối mạng trở lại, bạn có thể tiếp tục trò chuyện hoặc thử{' '}
                <Link to="/practice" className="text-[var(--accent-primary)] underline">
                  Thực tập chánh niệm
                </Link>{' '}
                ngay bây giờ.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Conversation Area */}
      <section className="flex min-h-[340px] flex-col justify-between rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
        {messages.length === 0 ? (
          <div className="my-auto py-8 text-center">
            <p className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Bạn muốn chia sẻ điều gì lúc này?
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              Bạn có thể viết vài dòng ngắn gọn, kể một nỗi bận tâm, hoặc nói rõ bạn chỉ muốn được lắng nghe, cùng gỡ rối hay tiếp đất.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {[
                'Mình đang thấy đầu óc hơi rối và lo lắng.',
                'Hôm nay mình chỉ thấy mệt, muốn được lắng nghe một chút.',
                'Mình đang căng thẳng và khó thở sâu.',
              ].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setInput(starter)}
                  className="min-h-[40px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 pb-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                    msg.role === 'user'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.role === 'assistant' && msg.suggestedMode && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--text-muted)]">
                      <span>Nhịp gợi ý: {MODE_LABELS[msg.suggestedMode]}</span>
                      {selectedMode !== msg.suggestedMode && (
                        <button
                          type="button"
                          onClick={() => setSelectedMode(msg.suggestedMode!)}
                          className="font-medium text-[var(--accent-primary)] hover:underline"
                        >
                          Chuyển sang {MODE_LABELS[msg.suggestedMode]}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isSending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--text-secondary)]">
                  Đang lắng nghe và phản hồi...
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}

        {/* Helpful Suggested Action Link */}
        {lastAssistant?.suggestedAction &&
          ['suggest_practice', 'suggest_worry_box', 'suggest_grounding'].includes(
            lastAssistant.suggestedAction
          ) && (
            <div className="mb-3 flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
              <span>
                {lastAssistant.suggestedAction === 'suggest_worry_box'
                  ? 'Nếu muốn tạm đặt suy nghĩ sang một bên, bạn có thể thử Hộp lo lắng.'
                  : 'Bạn có thể thử một bài thực tập ngắn 1–3 phút để dịu lại nhịp thở.'}
              </span>
              <Link
                to={
                  lastAssistant.suggestedAction === 'suggest_worry_box'
                    ? '/care/worry-time'
                    : '/practice'
                }
                className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] whitespace-nowrap shrink-0 hover:underline"
              >
                <span>Mở ngay</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-[#B85454]/30 bg-[#B85454]/10 px-4 py-2.5 text-xs text-[#C76C6C]"
          >
            {errorMsg}
          </div>
        )}

        {/* Message Form */}
        <form onSubmit={(e) => void handleSend(e)} className="mt-2 flex items-end gap-2.5">
          <div className="flex-1">
            <label htmlFor="companion-input" className="sr-only">
              Điều bạn muốn chia sẻ
            </label>
            <textarea
              id="companion-input"
              rows={2}
              maxLength={2000}
              disabled={!isOnline || isSending}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend(e);
                }
              }}
              placeholder={
                isOnline
                  ? 'Chia sẻ điều đang ở trong lòng bạn (Enter để gửi)...'
                  : 'Đang ngoại tuyến — cần mạng để trò chuyện'
              }
              className="w-full resize-none rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={!isOnline || isSending || !input.trim()}
            aria-label="Gửi tin nhắn"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl bg-[var(--accent-primary)] px-4 text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </section>
          </>
        )}
      </div>
    </div>
  );
};
