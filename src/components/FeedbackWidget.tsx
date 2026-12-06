import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, Loader2, MessageSquareHeart, Send, X } from 'lucide-react';
import { useFloatingEdgeDock } from '../hooks/useFloatingEdgeDock.tsx';
import { useMindfulnessBellDeferral } from '../hooks/useMindfulnessBell.tsx';
import { resolveAssetSrc } from '../utils/standaloneAssets.ts';

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const WEB3FORMS_ACCESS_KEY = 'd03c16ce-6121-40d2-91b3-1242b74ab625';

const FEEDBACK_GROUPS = [
  'Giao diện',
  'Tính năng',
  'Nội dung',
  'Đề xuất mới',
] as const;

const OBSTACLE_SELECTOR = 'button, nav, [role="tablist"], [role="toolbar"]';
const COLLISION_CLEARANCE_PX = 12;
const TOP_SAFE_MARGIN_PX = 76;

type FeedbackGroup = (typeof FEEDBACK_GROUPS)[number];
type SubmitStatus = 'idle' | 'submitting' | 'success' | 'error';

export type FeedbackWidgetPositionMode = 'default' | 'above-bottom-bar';

export interface FeedbackWidgetProps {
  visible?: boolean;
  positionMode?: FeedbackWidgetPositionMode;
  routeKey?: string;
}

function getBaseBottomPx(mode: FeedbackWidgetPositionMode): number {
  if (mode === 'above-bottom-bar') {
    return window.innerWidth >= 768 ? 80 : 96;
  }
  return 16;
}

function isPinnedElement(el: HTMLElement): boolean {
  let current: HTMLElement | null = el;
  while (current && current !== document.body) {
    const pos = window.getComputedStyle(current).position;
    if (pos === 'fixed' || pos === 'sticky') {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

export const FeedbackWidget: React.FC<FeedbackWidgetProps> = ({
  visible = true,
  positionMode = 'default',
  routeKey = '',
}) => {
  const {
    showFloatingCorners,
    readingNavDimmed,
    readingNavHidden,
    feedbackTucked,
    setFeedbackTucked,
    setFeedbackModalOpen,
    baseBottomPx: dockBaseBottomPx,
    isDesktop,
  } = useFloatingEdgeDock();

  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<FeedbackGroup>('Giao diện');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [collisionBottomPx, setCollisionBottomPx] = useState<number | null>(null);

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const effectiveVisible = visible && showFloatingCorners && (!readingNavHidden || open);

  useMindfulnessBellDeferral('feedback-modal', open);

  useEffect(() => {
    setFeedbackModalOpen(open);
  }, [open, setFeedbackModalOpen]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!effectiveVisible && open) {
      setOpen(false);
    }
  }, [effectiveVisible, open]);

  const checkCollision = useCallback(() => {
    const buttonEl = buttonRef.current;
    if (!buttonEl || typeof window === 'undefined') return;

    const btnRect = buttonEl.getBoundingClientRect();
    if (btnRect.width <= 0 || btnRect.height <= 0) return;

    const viewportHeight = window.innerHeight;
    const baseBottomPx = Math.max(dockBaseBottomPx, getBaseBottomPx(positionMode));
    const maxBottomPx = Math.max(
      baseBottomPx,
      viewportHeight - btnRect.height - TOP_SAFE_MARGIN_PX
    );

    const candLeft = btnRect.left;
    const candRight = btnRect.left + btnRect.width;

    const obstacleRects: DOMRect[] = [];
    const candidates = document.querySelectorAll<HTMLElement>(OBSTACLE_SELECTOR);
    for (const el of candidates) {
      if (el === buttonEl || buttonEl.contains(el)) continue;
      if (el.closest('[data-feedback-widget-root="true"]')) continue;
      if (el.closest('[role="dialog"], [aria-modal="true"]')) continue;
      if (!isPinnedElement(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.bottom <= 0 || rect.top >= viewportHeight) continue;
      // Chỉ xét các thanh/nút ghim ở nửa dưới màn hình, tránh ảnh hưởng bởi thanh trên hoặc container lớn
      if (rect.top < viewportHeight * 0.4) continue;
      const style = window.getComputedStyle(el);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.opacity === '0'
      ) {
        continue;
      }
      obstacleRects.push(rect);
    }

    let targetBottomPx = baseBottomPx;
    for (let pass = 0; pass < 10; pass++) {
      const candBottom = viewportHeight - targetBottomPx;
      const candTop = candBottom - btnRect.height;
      let nextBottomPx = targetBottomPx;

      for (const rect of obstacleRects) {
        const overlapsHorizontally =
          rect.left < candRight + 4 && rect.right > candLeft - 4;
        const overlapsVertically =
          rect.top < candBottom + 4 && rect.bottom > candTop - 4;
        if (overlapsHorizontally && overlapsVertically) {
          const clearedBottom = Math.ceil(
            viewportHeight - rect.top + COLLISION_CLEARANCE_PX
          );
          if (clearedBottom > nextBottomPx) {
            nextBottomPx = Math.min(clearedBottom, maxBottomPx);
          }
        }
      }

      if (nextBottomPx <= targetBottomPx) break;
      targetBottomPx = nextBottomPx;
    }

    const nextOverride = targetBottomPx > baseBottomPx ? targetBottomPx : null;
    setCollisionBottomPx((prev) => (prev === nextOverride ? prev : nextOverride));
  }, [dockBaseBottomPx, positionMode]);

  useEffect(() => {
    if (!effectiveVisible) {
      setCollisionBottomPx(null);
      return;
    }

    let rafId = 0;
    const scheduleCheck = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        checkCollision();
      });
    };

    scheduleCheck();
    const settleTimer1 = window.setTimeout(scheduleCheck, 120);
    const settleTimer2 = window.setTimeout(scheduleCheck, 400);

    window.addEventListener('resize', scheduleCheck);
    window.visualViewport?.addEventListener('resize', scheduleCheck);

    const observer = new MutationObserver((mutations) => {
      const buttonEl = buttonRef.current;
      const shouldCheck = mutations.some((m) => {
        if (buttonEl && (m.target === buttonEl || buttonEl.contains(m.target))) {
          return false;
        }
        const targetEl =
          m.target instanceof HTMLElement ? m.target : m.target.parentElement;
        if (targetEl?.closest('main')) {
          return false;
        }
        return true;
      });
      if (shouldCheck) {
        scheduleCheck();
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer1);
      window.clearTimeout(settleTimer2);
      window.removeEventListener('resize', scheduleCheck);
      window.visualViewport?.removeEventListener('resize', scheduleCheck);
      observer.disconnect();
    };
  }, [effectiveVisible, feedbackTucked, positionMode, routeKey, checkCollision]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 60);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && status !== 'submitting') {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, status]);

  if (!effectiveVisible) {
    return null;
  }

  const handleOpen = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setStatus('idle');
    setErrorMessage(null);
    setOpen(true);
  };

  const handleClose = () => {
    if (status === 'submitting') return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpen(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status === 'submitting' || status === 'success') return;

    const cleanMessage = message.trim();
    if (!cleanMessage) {
      setStatus('error');
      setErrorMessage('Bạn hãy viết vài dòng góp ý trước khi gửi nhé.');
      textareaRef.current?.focus();
      return;
    }

    const cleanEmail = email.trim();
    setStatus('submitting');
    setErrorMessage(null);

    try {
      const payload: Record<string, string> = {
        access_key: WEB3FORMS_ACCESS_KEY,
        subject: `[An Tâm - Góp ý] ${group}`,
        from_name: 'AN TÂM · Góp ý người dùng',
        category: group,
        message: cleanMessage,
      };
      if (cleanEmail) {
        payload.email = cleanEmail;
      }

      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as
        | { success?: boolean; message?: string }
        | null;

      if (!response.ok || (data && data.success === false)) {
        throw new Error(data?.message || 'Không thể gửi góp ý lúc này.');
      }

      setStatus('success');
      setMessage('');
      setEmail('');

      closeTimerRef.current = window.setTimeout(() => {
        setOpen(false);
        setStatus('idle');
        closeTimerRef.current = null;
      }, 1700);
    } catch {
      setStatus('error');
      setErrorMessage(
        'Chưa gửi được góp ý lúc này. Bạn hãy kiểm tra kết nối mạng rồi thử lại nhẹ nhàng nhé.'
      );
    }
  };

  const resolvedBottomPx =
    collisionBottomPx !== null ? Math.max(dockBaseBottomPx, collisionBottomPx) : dockBaseBottomPx;
  const bottomCss = isDesktop
    ? `${resolvedBottomPx}px`
    : `calc(${resolvedBottomPx}px + env(safe-area-inset-bottom, 0px))`;

  return (
    <>
      {feedbackTucked ? (
        <button
          ref={buttonRef}
          type="button"
          data-feedback-widget-root="true"
          onClick={() => setFeedbackTucked(false)}
          style={{ bottom: bottomCss }}
          aria-label="Mở rộng nút góp ý cho An Tâm"
          title="Góp ý"
          className={`fixed left-0 z-40 inline-flex h-11 cursor-pointer items-center gap-1 rounded-r-full border border-l-0 border-[#2B2A26]/12 bg-[#FDFBF7]/94 pl-2 pr-2.5 text-[#2B2A26] shadow-[0_10px_26px_-8px_rgba(43,42,38,0.22)] backdrop-blur-xl transition-[transform,opacity] duration-300 hover:translate-x-0.5 hover:opacity-100 focus-within:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sage-deep)] fresh:border-[#0F1C2E]/10 fresh:bg-[#F7FAFC]/94 fresh:text-[#111927] dark:border-white/15 dark:bg-[#2A2823]/94 dark:text-[#EDE6D8] dark:shadow-[0_12px_28px_-8px_rgba(0,0,0,0.65)] ${
            readingNavDimmed && !open ? 'opacity-25' : 'opacity-100'
          }`}
        >
          {!imgFailed ? (
            <img
              src={resolveAssetSrc('/customer.webp')}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-5 w-5 shrink-0 rounded-full object-cover"
            />
          ) : (
            <MessageSquareHeart
              className="h-4 w-4 shrink-0 text-sage-deep"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          )}
          <ChevronRight className="h-3.5 w-3.5 text-ink-soft" strokeWidth={1.8} aria-hidden="true" />
        </button>
      ) : (
        <div
          data-feedback-widget-root="true"
          style={{ bottom: bottomCss }}
          className="fixed left-3 z-40 inline-flex max-w-[calc(100vw-1.5rem)] items-center gap-1 rounded-full border border-[#2B2A26]/12 bg-[#FDFBF7]/94 p-1 text-xs font-medium text-[#2B2A26] shadow-[0_10px_24px_-8px_rgba(43,42,38,0.22),0_2px_6px_-1px_rgba(43,42,38,0.08)] backdrop-blur-md fresh:border-[#0F1C2E]/10 fresh:bg-[#F7FAFC]/94 fresh:text-[#111927] fresh:shadow-[0_10px_24px_-8px_rgba(15,28,46,0.16),0_2px_6px_-1px_rgba(15,28,46,0.06)] dark:border-white/15 dark:bg-[#2A2823]/94 dark:text-[#EDE6D8] sm:left-4"
        >
          <button
            ref={buttonRef}
            type="button"
            onClick={handleOpen}
            aria-label="Mở hộp góp ý cho An Tâm"
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
          >
            {!imgFailed ? (
              <img
                src={resolveAssetSrc('/customer.webp')}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-4 w-4 shrink-0 rounded-full object-cover"
              />
            ) : (
              <MessageSquareHeart
                className="h-4 w-4 shrink-0 text-sage-deep"
                strokeWidth={1.6}
                aria-hidden="true"
              />
            )}
            <span className="whitespace-nowrap">Góp ý</span>
          </button>
          <button
            type="button"
            onClick={() => setFeedbackTucked(true)}
            aria-label="Thu gọn nút góp ý vào mép trái"
            title="Thu gọn vào mép"
            className="inline-flex min-h-[38px] min-w-[32px] cursor-pointer items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Modal góp ý */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-scrim)] p-3 backdrop-blur-sm sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-modal-title"
            onClick={(event) => {
              if (event.target === event.currentTarget) handleClose();
            }}
          >
            <div className="animate-view-enter relative max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-[24px] border border-hairline bg-surface p-5 text-ink shadow-2xl zen-scrollbar sm:max-h-[calc(100dvh-2.5rem)] sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  {!imgFailed ? (
                    <img
                      src={resolveAssetSrc('/customer.webp')}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="h-7 w-7 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <MessageSquareHeart
                      className="h-5 w-5 shrink-0 text-sage-deep"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <h2
                      id="feedback-modal-title"
                      className="font-serif-zen text-2xl font-medium leading-tight"
                    >
                      Gửi góp ý cho An Tâm
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      Mọi chia sẻ nhẹ nhàng của bạn đều giúp không gian này tốt hơn.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  disabled={status === 'submitting'}
                  aria-label="Đóng hộp góp ý"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-black/5 hover:text-ink disabled:opacity-40 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>

              {status === 'success' ? (
                <div
                  role="status"
                  className="mt-6 flex flex-col items-center space-y-2.5 rounded-2xl border border-sage/25 bg-mist/45 px-5 py-7 text-center"
                >
                  <CheckCircle2
                    className="h-8 w-8 text-sage-deep"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <p className="font-serif-zen text-lg font-medium text-ink">
                    Cảm ơn bạn thật nhiều
                  </p>
                  <p className="text-xs leading-relaxed text-ink-soft">
                    Góp ý của bạn đã được gửi đi nhẹ nhàng. Hộp thoại sẽ tự khép lại ngay.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  {/* Chọn nhóm góp ý */}
                  <div>
                    <span className="block text-xs font-medium text-ink-soft">
                      Nhóm góp ý
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="Chọn nhóm góp ý"
                      className="mt-2 flex flex-wrap gap-2"
                    >
                      {FEEDBACK_GROUPS.map((item) => {
                        const selected = group === item;
                        return (
                          <button
                            key={item}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={status === 'submitting'}
                            onClick={() => setGroup(item)}
                            className={`min-h-[36px] whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                              selected
                                ? 'border-sage-deep bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-xs dark:border-sage dark:bg-sage dark:text-[#1C1B18]'
                                : 'border-hairline bg-white/75 text-ink-soft hover:border-sage/40 hover:text-ink dark:bg-white/[0.04]'
                            }`}
                          >
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Nội dung chi tiết (bắt buộc) */}
                  <div>
                    <label
                      htmlFor="feedback-message-input"
                      className="block text-xs font-medium text-ink-soft"
                    >
                      Nội dung chi tiết <span className="text-seal-text">*</span>
                    </label>
                    <textarea
                      ref={textareaRef}
                      id="feedback-message-input"
                      required
                      rows={4}
                      disabled={status === 'submitting'}
                      value={message}
                      onChange={(event) => {
                        setMessage(event.target.value);
                        if (status === 'error') {
                          setStatus('idle');
                          setErrorMessage(null);
                        }
                      }}
                      placeholder="Bạn thấy điều gì chưa thuận tiện, hoặc muốn An Tâm thêm tính năng / nội dung nào?"
                      className="mt-1.5 w-full resize-y rounded-2xl border border-hairline bg-white/85 px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus:border-sage focus:outline-none disabled:opacity-60 dark:bg-[#1E1D19]"
                    />
                  </div>

                  {/* Email (tùy chọn) */}
                  <div>
                    <label
                      htmlFor="feedback-email-input"
                      className="block text-xs font-medium text-ink-soft"
                    >
                      Email liên hệ <span className="font-normal text-ink-faint">(tùy chọn)</span>
                    </label>
                    <input
                      id="feedback-email-input"
                      type="email"
                      disabled={status === 'submitting'}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="tenban@example.com — nếu muốn nhận phản hồi"
                      className="mt-1.5 w-full rounded-xl border border-hairline bg-white/85 px-3.5 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-sage focus:outline-none disabled:opacity-60 dark:bg-[#1E1D19]"
                    />
                  </div>

                  {status === 'error' && errorMessage && (
                    <p
                      role="alert"
                      className="rounded-xl border border-[var(--seal-border)] bg-[var(--seal-tint)] px-3.5 py-2 text-xs leading-relaxed text-seal-text"
                    >
                      {errorMessage}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleClose}
                      disabled={status === 'submitting'}
                      className="zen-btn-secondary min-h-[42px] px-4 py-2 text-xs"
                    >
                      Đóng
                    </button>
                    <button
                      type="submit"
                      disabled={status === 'submitting'}
                      className="zen-btn-primary min-h-[42px] px-4 py-2 text-xs"
                    >
                      {status === 'submitting' ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} aria-hidden="true" />
                          <span>Đang gửi...</span>
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                          <span>Gửi góp ý</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
