import React, { useEffect, useRef, useState } from 'react';
import { Check, Heart, Layers, RotateCcw, Undo2, X } from 'lucide-react';
import type { EmotionOption } from '../../types/selfCare.ts';
import { EmotionIcon } from './EmotionIcon.tsx';

export interface DeckCardData {
  id: string;
  loai: 'camxuc' | 'trangthai';
  label: string;
  sub?: string;
  gloss: string;
  iconName: EmotionOption['iconName'];
  positive: boolean;
}

interface SwipeCardDeckProps {
  cards: DeckCardData[];
  remainingCount: number;
  passedCount: number;
  isSimpleMode: boolean;
  canSelectMore: boolean;
  canUndo: boolean;
  disabled?: boolean;
  compact?: boolean;
  deckAriaLabel: string;
  emptyActionLabel?: string;
  onSwipeRight: (cardId: string) => void;
  onSwipeLeft: (cardId: string) => void;
  onLimitBlocked: () => void;
  onTapCard: (cardId: string) => void;
  onLoopDeck: () => void;
  onUndo: () => void;
  prefersReduced: boolean;
  /** Signal counter from parent keyboard shortcut to animate/trigger left or right */
  externalAction?: { id: number; type: 'left' | 'right'; cardId: string } | null;
}

export const SwipeCardDeck: React.FC<SwipeCardDeckProps> = ({
  cards,
  remainingCount,
  passedCount,
  isSimpleMode,
  canSelectMore,
  canUndo,
  disabled = false,
  compact = false,
  deckAriaLabel,
  onSwipeRight,
  onSwipeLeft,
  onLimitBlocked,
  onTapCard,
  onLoopDeck,
  onUndo,
  prefersReduced,
  externalAction,
}) => {
  const activeCard = cards[0] ?? null;
  const nextCard = cards[1] ?? null;
  const thirdCard = cards[2] ?? null;

  const cardRef = useRef<HTMLDivElement | null>(null);
  const chooseStampRef = useRef<HTMLSpanElement | null>(null);
  const passStampRef = useRef<HTMLSpanElement | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const isAnimatingRef = useRef(false);

  const [simpleExpandedCardId, setSimpleExpandedCardId] = useState<string | null>(null);

  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    startTime: number;
    dx: number;
    dy: number;
    axisLocked: 'none' | 'x' | 'y';
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    dx: 0,
    dy: 0,
    axisLocked: 'none',
  });

  useEffect(() => {
    // Reset visual transform whenever active card changes
    const el = cardRef.current;
    if (el) {
      el.style.transition = 'none';
      el.style.transform = 'translate3d(0px, 0px, 0px) rotate(0deg)';
      el.style.opacity = '1';
    }
    if (chooseStampRef.current) chooseStampRef.current.style.opacity = '0';
    if (passStampRef.current) passStampRef.current.style.opacity = '0';
    isAnimatingRef.current = false;
  }, [activeCard?.id]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
      }
    };
  }, []);

  const resetCardSpring = () => {
    const el = cardRef.current;
    if (el) {
      el.style.transition = prefersReduced
        ? 'opacity 160ms ease'
        : 'transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease';
      el.style.transform = 'translate3d(0px, 0px, 0px) rotate(0deg)';
      el.style.opacity = '1';
    }
    if (chooseStampRef.current) {
      chooseStampRef.current.style.transition = 'opacity 180ms ease';
      chooseStampRef.current.style.opacity = '0';
    }
    if (passStampRef.current) {
      passStampRef.current.style.transition = 'opacity 180ms ease';
      passStampRef.current.style.opacity = '0';
    }
  };

  const commitFlyOut = (direction: 'left' | 'right', cardId: string) => {
    if (isAnimatingRef.current) return;
    if (direction === 'right' && !canSelectMore) {
      resetCardSpring();
      onLimitBlocked();
      return;
    }

    isAnimatingRef.current = true;
    const el = cardRef.current;
    const width = el?.offsetWidth || 300;

    if (chooseStampRef.current) {
      chooseStampRef.current.style.opacity = direction === 'right' ? '1' : '0';
    }
    if (passStampRef.current) {
      passStampRef.current.style.opacity = direction === 'left' ? '1' : '0';
    }

    if (el) {
      if (prefersReduced) {
        el.style.transition = 'opacity 150ms ease';
        el.style.opacity = '0';
      } else {
        const targetX = direction === 'right' ? width + 140 : -(width + 140);
        const targetRot = direction === 'right' ? 13 : -13;
        el.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease';
        el.style.transform = `translate3d(${targetX}px, 14px, 0px) rotate(${targetRot}deg)`;
        el.style.opacity = '0';
      }
    }

    const delay = prefersReduced ? 150 : 220;
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
    }
    animTimerRef.current = window.setTimeout(() => {
      isAnimatingRef.current = false;
      if (direction === 'right') {
        onSwipeRight(cardId);
      } else {
        onSwipeLeft(cardId);
      }
    }, delay);
  };

  const lastExternalIdRef = useRef<number>(0);
  useEffect(() => {
    if (
      !externalAction ||
      externalAction.id === lastExternalIdRef.current ||
      !activeCard ||
      externalAction.cardId !== activeCard.id ||
      disabled
    ) {
      return;
    }
    lastExternalIdRef.current = externalAction.id;
    commitFlyOut(externalAction.type, activeCard.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAction]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || isAnimatingRef.current || !activeCard) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: Date.now(),
      dx: 0,
      dy: 0,
      axisLocked: 'none',
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (state.pointerId !== e.pointerId || disabled || isAnimatingRef.current) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    state.dx = dx;
    state.dy = dy;

    if (state.axisLocked === 'none' && Math.hypot(dx, dy) > 7) {
      if (Math.abs(dx) >= Math.abs(dy) * 0.85) {
        state.axisLocked = 'x';
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture failure in synthetic environments
        }
      } else {
        state.axisLocked = 'y';
        return;
      }
    }

    if (state.axisLocked !== 'x') return;

    const el = cardRef.current;
    if (!el) return;
    const width = el.offsetWidth || 300;
    const rotate = prefersReduced ? 0 : Math.max(-12, Math.min(12, (dx / width) * 18));
    const yLift = prefersReduced ? 0 : Math.min(12, Math.abs(dx) * 0.035);

    el.style.transition = 'none';
    el.style.transform = prefersReduced
      ? `translate3d(${dx * 0.35}px, 0px, 0px)`
      : `translate3d(${dx}px, ${yLift}px, 0px) rotate(${rotate}deg)`;

    if (chooseStampRef.current) {
      chooseStampRef.current.style.transition = 'none';
      chooseStampRef.current.style.opacity =
        dx > 18 ? String(Math.min(1, (dx - 18) / 70)) : '0';
    }
    if (passStampRef.current) {
      passStampRef.current.style.transition = 'none';
      passStampRef.current.style.opacity =
        dx < -18 ? String(Math.min(1, (-dx - 18) / 70)) : '0';
    }
  };

  const handlePointerFinish = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const state = dragRef.current;
    if (state.pointerId !== e.pointerId) return;

    const dx = state.dx;
    const dy = state.dy;
    const elapsed = Math.max(16, Date.now() - state.startTime);
    const axisLocked = state.axisLocked;

    dragRef.current.pointerId = null;
    dragRef.current.axisLocked = 'none';

    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    if (!activeCard || cancelled) {
      resetCardSpring();
      return;
    }

    const movedDistance = Math.hypot(dx, dy);
    if (movedDistance < 6) {
      resetCardSpring();
      if (isSimpleMode) {
        setSimpleExpandedCardId((prev) => (prev === activeCard.id ? null : activeCard.id));
      }
      onTapCard(activeCard.id);
      return;
    }

    if (axisLocked !== 'x') {
      resetCardSpring();
      return;
    }

    const width = cardRef.current?.offsetWidth || 300;
    const vx = dx / elapsed; // px/ms
    const passedDistanceThreshold = Math.abs(dx) > width * 0.35;
    const passedVelocityThreshold = Math.abs(vx) > 0.45 && Math.abs(dx) > 28;

    if (passedDistanceThreshold || passedVelocityThreshold) {
      commitFlyOut(dx > 0 ? 'right' : 'left', activeCard.id);
    } else {
      resetCardSpring();
    }
  };

  const renderToneStyles = (positive: boolean) => ({
    badge: positive
      ? 'bg-[#5A8F69] text-white dark:bg-[#699E78] dark:text-[#161B17]'
      : 'bg-[#E5846B] text-white dark:bg-[#DC7D65] dark:text-[#1F1715]',
    title: positive
      ? 'text-[#356B45] dark:text-[#8EC49B]'
      : 'text-[#C25A42] dark:text-[#F09A84]',
    ring: positive
      ? 'border-[#5A8F69]/25 dark:border-[#7BB48A]/25'
      : 'border-[#E5846B]/25 dark:border-[#E58A73]/25',
  });

  const showSimpleGloss = Boolean(activeCard && isSimpleMode && simpleExpandedCardId === activeCard.id);

  return (
    <div
      role="region"
      aria-label={deckAriaLabel}
      className={`flex flex-col ${compact ? 'gap-3' : 'gap-3.5'}`}
    >
      {/* Stack Counter + Left Pile Visual + Active Card Stage */}
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
        {/* Left Pile Indicator ("Chồng bên trái: Còn n thẻ") */}
        <div className="flex items-center justify-between gap-2 sm:w-[92px] sm:shrink-0 sm:flex-col sm:justify-center">
          <div className="relative flex items-center gap-2 sm:flex-col sm:gap-2">
            <div
              aria-hidden="true"
              className="relative flex h-10 w-10 items-center justify-center sm:h-14 sm:w-12"
            >
              {remainingCount > 2 && (
                <span className="absolute inset-0 -translate-x-1 translate-y-1 rounded-xl border border-hairline bg-paper/75 dark:bg-[#25241F]/80" />
              )}
              {remainingCount > 1 && (
                <span className="absolute inset-0 -translate-x-0.5 translate-y-0.5 rounded-xl border border-hairline bg-paper/90 dark:bg-[#2B2923]/90" />
              )}
              <span className="relative flex h-full w-full items-center justify-center rounded-xl border border-hairline bg-surface shadow-xs dark:bg-[#2F2D27]">
                <Layers className="h-4 w-4 text-sage-deep" strokeWidth={1.6} />
              </span>
            </div>
            <span className="font-mono-tabular text-xs font-medium text-ink-soft sm:text-center">
              Còn {remainingCount} thẻ
            </span>
          </div>

          {activeCard && (
            <span className="text-[11px] text-ink-faint sm:hidden">
              Quẹt trái để lại · phải chọn
            </span>
          )}
        </div>

        {/* Center Swipe Card Stage */}
        <div className="relative flex-1">
          {activeCard ? (
            <div
              className={`relative mx-auto w-full select-none ${
                compact
                  ? 'min-h-[196px] sm:min-h-[214px]'
                  : 'min-h-[clamp(210px,38dvh,264px)] sm:min-h-[236px]'
              }`}
            >
              {/* Layered cards behind top card */}
              {thirdCard && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-3 bottom-0 translate-y-2 scale-[0.94] rounded-3xl border border-black/[0.05] bg-paper/80 opacity-60 dark:border-white/[0.06] dark:bg-[#25241F]/75"
                />
              )}
              {nextCard && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-2 top-1.5 bottom-0 translate-y-1 scale-[0.97] rounded-3xl border border-black/[0.06] bg-paper/95 opacity-85 shadow-sm dark:border-white/[0.08] dark:bg-[#292722]/90"
                />
              )}

              {/* Active Draggable Card */}
              {(() => {
                const tones = renderToneStyles(activeCard.positive);
                return (
                  <div
                    ref={cardRef}
                    role="button"
                    tabIndex={disabled ? -1 : 0}
                    aria-label={`${activeCard.label}${activeCard.sub ? `, ${activeCard.sub}` : ''}. Quẹt phải hoặc nhấn mũi tên phải để chọn, quẹt trái để để lại, chạm để xem chi tiết.`}
                    onKeyDown={(e) => {
                      if (disabled) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isSimpleMode) {
                          setSimpleExpandedCardId((prev) =>
                            prev === activeCard.id ? null : activeCard.id
                          );
                        }
                        onTapCard(activeCard.id);
                      }
                    }}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={(e) => handlePointerFinish(e, false)}
                    onPointerCancel={(e) => handlePointerFinish(e, true)}
                    style={{ willChange: 'transform, opacity' }}
                    className={`relative z-10 flex h-full min-h-[inherit] cursor-grab touch-pan-y flex-col justify-between rounded-3xl border bg-white p-5 shadow-[0_16px_36px_-14px_rgba(43,42,38,0.18)] active:cursor-grabbing fresh:bg-white fresh:shadow-[0_16px_36px_-14px_rgba(15,28,46,0.13)] dark:bg-[#2F2D27] dark:shadow-[0_16px_34px_-12px_rgba(0,0,0,0.52)] sm:p-6 ${tones.ring}`}
                  >
                    {/* Translucent Drag Stamps ("Chọn" / "Để lại") */}
                    <span
                      ref={chooseStampRef}
                      aria-hidden="true"
                      style={{ opacity: 0 }}
                      className="pointer-events-none absolute left-4 top-4 z-20 inline-flex items-center gap-1 rounded-full border border-[#5A8F69]/55 bg-[#E6F2EA]/95 px-3 py-1 text-xs font-semibold text-[#2E5E3D] shadow-xs dark:border-[#7BB48A]/55 dark:bg-[#213326]/95 dark:text-[#9FD3AD]"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                      <span>Chọn</span>
                    </span>
                    <span
                      ref={passStampRef}
                      aria-hidden="true"
                      style={{ opacity: 0 }}
                      className="pointer-events-none absolute right-4 top-4 z-20 inline-flex items-center gap-1 rounded-full border border-[#C25A42]/45 bg-[#FCEEE9]/95 px-3 py-1 text-xs font-semibold text-[#B34E37] shadow-xs dark:border-[#E58A73]/45 dark:bg-[#36221D]/95 dark:text-[#F09A84]"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2.2} />
                      <span>Để lại</span>
                    </span>

                    {/* Card Top: Icon & Title */}
                    <div className="flex items-start gap-3.5">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-xs ${tones.badge}`}
                      >
                        <EmotionIcon name={activeCard.iconName} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <h3
                            className={`font-serif-zen text-[clamp(1.35rem,2.4vw,1.625rem)] font-medium leading-snug ${tones.title}`}
                          >
                            {activeCard.label}
                          </h3>
                          {activeCard.sub && (
                            <span className="text-xs text-ink-faint">· {activeCard.sub}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card Middle: Gloss (Always calm & visible in Tinh tế/Hành giả; tap-revealed in Giản dị) */}
                    <div className="my-3">
                      {!isSimpleMode || showSimpleGloss ? (
                        <p className="text-sm leading-relaxed text-ink-soft">
                          {activeCard.gloss}
                        </p>
                      ) : (
                        <p className="text-xs text-ink-faint">
                          Chạm thẻ để đọc mô tả đầy đủ
                        </p>
                      )}
                    </div>

                    {/* Card Bottom: Quiet affordance */}
                    <div className="flex items-center justify-between gap-2 border-t border-hairline/65 pt-3 text-[11px] text-ink-faint">
                      <span>
                        {isSimpleMode
                          ? showSimpleGloss
                            ? 'Chạm lại để thu gọn mô tả'
                            : 'Quẹt phải chọn · Quẹt trái để lại'
                          : activeCard.loai === 'camxuc'
                            ? 'Chạm để chọn sắc thái & cấp độ'
                            : 'Chạm để chọn cấp độ (tùy chọn)'}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* Empty Deck State */
            <div className="flex min-h-[200px] flex-col items-center justify-center rounded-3xl border border-dashed border-hairline bg-paper/70 p-5 text-center sm:min-h-[224px] sm:p-6">
              <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
                Bạn đã xem hết rồi. Có thể xem lại các mục đã chọn, hoặc tiếp tục.
              </p>
              <button
                type="button"
                disabled={disabled}
                onClick={onLoopDeck}
                className="zen-btn-secondary mt-4 min-h-[44px] gap-2 px-4 text-xs font-medium disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {passedCount > 0
                    ? `Xem lại ${passedCount} thẻ chưa chọn`
                    : 'Xem lại từ đầu'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Accessible Action Buttons Below Active Card: Để lại · Chọn · Hoàn tác */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 sm:pl-[108px]">
        <button
          type="button"
          disabled={disabled || !activeCard}
          onClick={() => activeCard && commitFlyOut('left', activeCard.id)}
          aria-label={activeCard ? `Để lại ${activeCard.label}` : 'Để lại'}
          className="zen-btn-secondary min-h-[44px] min-w-[104px] gap-1.5 px-4 text-xs font-medium disabled:opacity-40"
        >
          <X className="h-4 w-4 text-ink-soft" strokeWidth={1.75} aria-hidden="true" />
          <span>Để lại</span>
        </button>

        <button
          type="button"
          disabled={disabled || !activeCard}
          onClick={() => activeCard && commitFlyOut('right', activeCard.id)}
          aria-label={activeCard ? `Chọn ${activeCard.label}` : 'Chọn'}
          className="zen-btn-primary min-h-[44px] min-w-[112px] gap-1.5 px-5 text-xs font-medium disabled:opacity-40"
        >
          <Heart className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          <span>Chọn</span>
        </button>

        <button
          type="button"
          disabled={disabled || !canUndo}
          onClick={onUndo}
          title="Hoàn tác (Backspace hoặc Ctrl/Cmd+Z)"
          aria-label="Hoàn tác thao tác gần nhất"
          className="zen-btn-glass min-h-[44px] gap-1.5 px-3.5 text-xs font-medium text-ink-soft hover:text-ink disabled:opacity-35"
        >
          <Undo2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
          <span>Hoàn tác</span>
        </button>
      </div>
    </div>
  );
};

interface SwipeableTrayChipProps {
  label: string;
  positive: boolean;
  canInspect: boolean;
  onInspect: () => void;
  onRemove: () => void;
  prefersReduced: boolean;
  compact?: boolean;
}

export const SwipeableTrayChip: React.FC<SwipeableTrayChipProps> = ({
  label,
  positive,
  canInspect,
  onInspect,
  onRemove,
  prefersReduced,
  compact = false,
}) => {
  const chipRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    axisLocked: 'none' | 'x' | 'y';
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    dx: 0,
    dy: 0,
    axisLocked: 'none',
  });

  const resetChip = () => {
    const el = chipRef.current;
    if (!el) return;
    el.style.transition = prefersReduced
      ? 'opacity 140ms ease'
      : 'transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease';
    el.style.transform = 'translate3d(0px, 0px, 0px)';
    el.style.opacity = '1';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-chip-remove="true"]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      axisLocked: 'none',
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.dx = dx;
    st.dy = dy;

    if (st.axisLocked === 'none' && Math.hypot(dx, dy) > 6) {
      if (Math.abs(dx) >= Math.abs(dy) * 0.9) {
        st.axisLocked = 'x';
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      } else {
        st.axisLocked = 'y';
        return;
      }
    }

    if (st.axisLocked !== 'x') return;
    const el = chipRef.current;
    if (!el) return;
    el.style.transition = 'none';
    // Right drag resists softly and bounces back; left drag slides freely to remove
    const clampedX = dx > 0 ? Math.min(42, dx * 0.35) : dx;
    el.style.transform = `translate3d(${clampedX}px, 0px, 0px)`;
    if (dx < -16) {
      el.style.opacity = String(Math.max(0.35, 1 + dx / 130));
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const st = dragRef.current;
    if (st.pointerId !== e.pointerId) return;
    const dx = st.dx;
    const dy = st.dy;
    const axisLocked = st.axisLocked;
    dragRef.current.pointerId = null;
    dragRef.current.axisLocked = 'none';

    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    if (cancelled) {
      resetChip();
      return;
    }

    if (Math.hypot(dx, dy) < 6) {
      resetChip();
      if (canInspect) onInspect();
      return;
    }

    if (axisLocked === 'x' && dx < -54) {
      const el = chipRef.current;
      if (el) {
        el.style.transition = 'transform 180ms ease, opacity 160ms ease';
        el.style.transform = prefersReduced ? 'translate3d(0px,0px,0px)' : 'translate3d(-120px, 0px, 0px)';
        el.style.opacity = '0';
      }
      window.setTimeout(onRemove, 150);
      return;
    }

    // Swiped right or didn't meet left threshold -> bounce back
    resetChip();
  };

  const dotClass = positive
    ? 'bg-[#5A8F69] dark:bg-[#7BB48A]'
    : 'bg-[#E5846B] dark:bg-[#E58A73]';

  return (
    <div
      ref={chipRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => handlePointerEnd(e, false)}
      onPointerCancel={(e) => handlePointerEnd(e, true)}
      style={{ willChange: 'transform, opacity' }}
      className={`zen-btn-glass-active inline-flex max-w-full touch-pan-y select-none items-center justify-between gap-1.5 rounded-full pl-3 pr-1.5 text-xs font-medium min-h-[44px] ${
        compact ? 'py-1' : 'py-1.5'
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          // Pointer handler triggers tap; keyboard Enter/Space triggers onClick
          if (e.detail === 0 && canInspect) {
            onInspect();
          }
        }}
        aria-label={
          canInspect
            ? `${label}. Chạm để chỉnh sắc thái hoặc cấp độ, quẹt trái để bỏ.`
            : `${label}. Quẹt trái hoặc bấm nút xóa để bỏ.`
        }
        className={`flex min-w-0 items-center gap-1.5 text-left ${
          canInspect ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
        <span className="truncate">{label}</span>
      </button>

      <button
        type="button"
        data-chip-remove="true"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        aria-label={`Bỏ chọn ${label}`}
        className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-current opacity-75 transition-opacity hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
      >
        <X className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  );
};
