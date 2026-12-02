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
import { CompanionIcon } from '../../components/artwork/index.ts';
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
import { HorizontalCardCarousel } from '../../components/layout/HorizontalCardCarousel.tsx';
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
    bottomRef.current?.scrollIntoView({ behavior: preferences.reducedOtherMotion ? 'auto' : 'smooth' });
  }, [messages, isSending, preferences.reducedOtherMotion]);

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
    <div className="animate-view-enter mx-auto flex max-w-4xl flex-col gap-6 overflow-x-clip sm:gap-8">
      <header>
        <h1 className="font-serif-zen inline-flex items-center gap-2.5 text-[2rem] font-medium text-ink sm:text-[2.65rem]">
          <CompanionIcon className="h-7 w-7 shrink-0 text-sage-deep sm:h-8 sm:w-8" />
          <span>{VI_COPY.companion.title}</span>
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
          Các công cụ hỗ trợ trực tiếp trên thiết bị và không gian trò chuyện lắng nghe khi bạn muốn chia sẻ thêm.
        </p>
      </header>

      {/* On-Device Companion Tools (Horizontal Swipe Carousel) */}
      <section aria-labelledby="companion-tools-heading" className="space-y-3.5">
        <div className="flex flex-col items-center text-center">
          <h2
            id="companion-tools-heading"
            className="font-serif-zen text-2xl font-medium text-ink"
          >
            Hỗ trợ tức thì &amp; Chăm sóc nền tảng
          </h2>
        </div>

        <HorizontalCardCarousel
          items={companionTools.map((tool) => ({ ...tool, label: tool.title }))}
          ariaLabel="Danh sách công cụ hỗ trợ đồng hành — vuốt ngang để chuyển"
          dotsAriaLabel="Chọn công cụ đồng hành"
          renderItem={(tool) => <CareToolCard tool={tool} />}
        />
      </section>

      {/* AI Companion Chat Section */}
      <div className="space-y-6 border-t border-hairline pt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif-zen text-2xl font-medium text-ink">
              Trò chuyện cùng AI
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              {preferences.aiNoticeAccepted
                ? 'Cuộc trò chuyện chỉ giữ tạm trong phiên này và không lưu vào cơ sở dữ liệu.'
                : VI_COPY.companion.subtitle}
            </p>
          </div>
          {preferences.aiNoticeAccepted && messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearSession}
              className="zen-btn-secondary min-h-[44px] px-4 py-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Làm mới phiên</span>
            </button>
          )}
        </div>

        {!preferences.aiNoticeAccepted ? (
          <section className="zen-card p-6 sm:p-8">
            <div className="flex items-center gap-2.5 text-sage-deep">
              <ShieldAlert className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              <h3 className="font-serif-zen text-2xl font-medium text-ink">
                {VI_COPY.companion.privacyGateTitle}
              </h3>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-ink-soft">
              {VI_COPY.companion.privacyGateBody}
            </p>

            <ul className="mt-4 space-y-2.5 border-t border-hairline pt-4 text-sm text-ink-soft">
              {VI_COPY.companion.privacyGateNotes.map((item) => (
                <li key={item} className="leading-relaxed">
                  · {item}
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/privacy"
                className="zen-btn-link text-xs"
              >
                Đọc chi tiết về quyền riêng tư
              </Link>
              <button
                type="button"
                onClick={handleAcceptNotice}
                className="zen-btn-primary text-sm"
              >
                {VI_COPY.companion.privacyGateAccept}
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Mode Switcher */}
            <section aria-label="Chọn chế độ đồng hành" className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
              {VI_COPY.companion.modes.map((m) => {
                const active = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMode(m.id)}
                    className={`zen-card-sm min-h-[56px] border p-3 text-left transition-colors sm:p-3.5 ${
                      active
                        ? 'border-sage/50 bg-mist text-ink'
                        : 'border-hairline bg-surface text-ink hover:bg-mist/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 text-sm font-medium">
                      <span>{m.label}</span>
                      {active && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-leaf" aria-hidden="true" />
                      )}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-soft">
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
                className="rounded-2xl border border-[var(--seal-border)] bg-[var(--seal-tint)] p-5 text-sm leading-relaxed text-ink"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-seal-text" strokeWidth={1.5} aria-hidden="true" />
                  <div className="space-y-2">
                    <p className="font-medium">
                      {latestSafety === 'urgent'
                        ? 'Sự an toàn của bạn là điều quan trọng nhất lúc này.'
                        : 'Bạn không cần phải gánh chịu điều này một mình.'}
                    </p>
                    <p className="text-ink-soft">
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
                className="zen-card-sm p-5 text-sm text-ink-soft"
              >
                <div className="flex items-start gap-3">
                  <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
                  <div>
                    <p className="font-medium text-ink">
                      Tính năng Đồng hành AI hiện không khả dụng khi ngoại tuyến
                    </p>
                    <p className="mt-1">
                      AN TÂM không tự động xếp hàng chờ gửi nội dung riêng tư của bạn. Khi có kết nối mạng trở lại, bạn có thể tiếp tục trò chuyện hoặc thử{' '}
                      <Link to="/practice" className="text-sage-deep underline underline-offset-4">
                        Thực tập chánh niệm
                      </Link>{' '}
                      ngay bây giờ.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Conversation Area */}
            <section className="zen-card flex min-h-[300px] flex-col justify-between p-4 sm:min-h-[340px] sm:p-6">
              {messages.length === 0 ? (
                <div className="my-auto py-6 text-center sm:py-8">
                  <p className="font-serif-zen text-2xl font-medium text-ink">
                    Bạn muốn chia sẻ điều gì lúc này?
                  </p>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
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
                        className="zen-btn-glass min-h-[44px] w-full justify-start px-4 py-2 text-left text-xs text-ink-soft hover:text-ink sm:w-auto sm:justify-center sm:text-center"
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
                            ? 'bg-btn-primary text-btn-primary-text'
                            : 'border border-hairline bg-paper text-ink'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        {msg.role === 'assistant' && msg.suggestedMode && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-hairline pt-2 text-[11px] text-ink-faint">
                            <span>Nhịp gợi ý: {MODE_LABELS[msg.suggestedMode]}</span>
                            {selectedMode !== msg.suggestedMode && (
                              <button
                                type="button"
                                onClick={() => setSelectedMode(msg.suggestedMode!)}
                                className="font-medium text-sage-deep hover:underline"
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
                      <div className="rounded-2xl border border-hairline bg-paper px-4 py-3 text-sm text-ink-soft">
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
                  <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-paper px-4 py-2.5 text-xs text-ink-soft">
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
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-sage-deep hover:underline"
                    >
                      <span>Mở ngay</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </div>
                )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-3 rounded-2xl border border-[var(--seal-border)] bg-[var(--seal-tint)] px-4 py-2.5 text-xs text-seal-text"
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
                    className="zen-textarea w-full resize-none bg-paper px-4 py-3 text-sm disabled:opacity-60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!isOnline || isSending || !input.trim()}
                  aria-label="Gửi tin nhắn"
                  className="zen-btn-primary min-h-[48px] min-w-[48px] px-4 disabled:opacity-45"
                >
                  <Send className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </form>
            </section>
          </>
        )}
      </div>
    </div>
  );
};
