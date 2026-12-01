import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import type {
  CheckInMode,
  EmotionFamilyDefinition,
  EmotionOption,
  PracticeStateDefinition,
} from '../../types/selfCare.ts';
import { EmotionIcon } from './EmotionIcon.tsx';

const WHEEL_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 32,
  mass: 0.55,
};

const PRACTICE_ICON_MAP: Record<string, EmotionOption['iconName']> = {
  'tinh-lang': 'Sun',
  'rong-mo': 'Sunrise',
  'sang-ro': 'Sun',
  xa: 'Feather',
  'hy-lac': 'Smile',
  'gom-tu': 'CircleDashed',
  'kinh-nguong': 'Heart',
  'ham-muon': 'Flame',
  'ue-oai-buon-ngu': 'BatteryLow',
  'bon-chon-chay-rong': 'Waves',
  'hoai-nghi': 'Compass',
};

const HINDRANCE_PRACTICE_IDS = new Set([
  'ham-muon',
  'ue-oai-buon-ngu',
  'bon-chon-chay-rong',
  'hoai-nghi',
]);

export interface StackWheelItem {
  id: string;
  label: string;
  sub?: string;
  subtitle?: string;
  iconName: EmotionOption['iconName'];
  positive: boolean;
  selected: boolean;
  expanded?: boolean;
  disabled: boolean;
}

interface WheelCardProps {
  item: StackWheelItem;
  index: number;
  focusedIndex: number;
  wheelValue: MotionValue<number>;
  showExpandArrow: boolean;
  onSelectCard: (index: number) => void;
}

const WheelCard: React.FC<WheelCardProps> = ({
  item,
  index,
  focusedIndex,
  wheelValue,
  showExpandArrow,
  onSelectCard,
}) => {
  const isFocused = index === focusedIndex;
  const isVisible = Math.abs(index - focusedIndex) <= 3;

  const y = useTransform(wheelValue, (curr) => {
    const d = index - curr;
    const ad = Math.min(Math.abs(d), 3.6);
    return d * 48 - Math.sign(d) * ad * ad * 3.1;
  });

  const scale = useTransform(wheelValue, (curr) => {
    const ad = Math.abs(index - curr);
    return Math.max(0.72, 1 - ad * 0.078);
  });

  const opacity = useTransform(wheelValue, (curr) => {
    const ad = Math.abs(index - curr);
    if (ad > 3.45) return 0;
    if (ad <= 0.45) return 1;
    return Math.max(0, 1 - (ad - 0.45) * 0.27);
  });

  const zIndex = useTransform(wheelValue, (curr) =>
    Math.max(1, Math.round(40 - Math.abs(index - curr) * 10))
  );

  // Positive = xanh lá; Negative = cam đỏ nhạt
  const badgeColorClass = item.positive
    ? 'bg-[#5A8F69] text-white dark:bg-[#699E78] dark:text-[#161B17]'
    : 'bg-[#E5846B] text-white dark:bg-[#DC7D65] dark:text-[#1F1715]';

  const labelColorClass = item.positive
    ? 'text-[#356B45] dark:text-[#8EC49B]'
    : 'text-[#C25A42] dark:text-[#F09A84]';

  const activeBorderClass = item.positive
    ? 'border-[#5A8F69]/55 dark:border-[#7BB48A]/55'
    : 'border-[#E5846B]/60 dark:border-[#E58A73]/55';

  const activeCheckBgClass = item.positive
    ? 'bg-[#5A8F69] text-white dark:bg-[#7BB48A] dark:text-[#161B17]'
    : 'bg-[#E5846B] text-white dark:bg-[#E58A73] dark:text-[#1F1715]';

  return (
    <motion.div
      style={{
        y,
        scale,
        opacity,
        zIndex,
        willChange: 'transform, opacity',
      }}
      aria-hidden={!isVisible}
      className={`absolute inset-x-0 top-1/2 -translate-y-1/2 ${
        isVisible ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <button
        type="button"
        tabIndex={isFocused ? 0 : -1}
        aria-pressed={item.selected}
        aria-expanded={showExpandArrow ? item.expanded : undefined}
        disabled={item.disabled && !isFocused}
        onClick={() => onSelectCard(index)}
        className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-shadow duration-200 ${
          isFocused
            ? 'min-h-[60px] bg-white shadow-[0_14px_32px_-12px_rgba(43,42,38,0.18)] fresh:bg-white fresh:shadow-[0_14px_32px_-12px_rgba(15,28,46,0.14)] dark:bg-[#2F2D27] dark:shadow-[0_14px_30px_-10px_rgba(0,0,0,0.52)]'
            : 'min-h-[56px] bg-[#FAF8F4]/95 shadow-[0_4px_14px_-6px_rgba(43,42,38,0.08)] fresh:bg-[#F3F8FB]/95 fresh:shadow-[0_4px_14px_-6px_rgba(15,28,46,0.07)] dark:bg-[#25241F]/95'
        } ${
          item.selected
            ? activeBorderClass
            : isFocused
              ? 'border-black/[0.08] dark:border-white/[0.12]'
              : 'border-black/[0.05] dark:border-white/[0.07]'
        } ${item.disabled && isFocused ? 'opacity-65' : ''}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] shadow-xs ${badgeColorClass}`}
          >
            <EmotionIcon name={item.iconName} className="h-[18px] w-[18px]" />
          </span>

          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-1.5 truncate">
              <span
                className={`truncate text-[15px] font-medium leading-tight tracking-[-0.01em] ${labelColorClass}`}
              >
                {item.label}
              </span>
              {item.sub && (
                <span className="shrink-0 text-[11px] text-ink-faint">
                  · {item.sub}
                </span>
              )}
            </span>
            {item.subtitle && (
              <span className="mt-0.5 block truncate text-[11px] leading-snug text-ink-soft/85">
                {item.subtitle}
              </span>
            )}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-1.5">
          {item.selected && (
            <span
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${activeCheckBgClass}`}
              aria-hidden="true"
            >
              <Check className="h-3 w-3" strokeWidth={2.4} />
            </span>
          )}
          {showExpandArrow && (
            <span className="text-ink-faint" aria-hidden="true">
              {item.expanded ? (
                <ChevronUp className="h-4 w-4" strokeWidth={1.6} />
              ) : (
                <ChevronDown className="h-4 w-4" strokeWidth={1.6} />
              )}
            </span>
          )}
        </span>
      </button>
    </motion.div>
  );
};

interface StackedWheelProps {
  items: StackWheelItem[];
  ariaLabel: string;
  prevAriaLabel: string;
  nextAriaLabel: string;
  showExpandArrow: boolean;
  hintActionLabel: string;
  reducedMotion?: boolean;
  onActivateItem: (id: string) => void;
}

const StackedWheel: React.FC<StackedWheelProps> = ({
  items,
  ariaLabel,
  prevAriaLabel,
  nextAriaLabel,
  showExpandArrow,
  hintActionLabel,
  reducedMotion = false,
  onActivateItem,
}) => {
  const initialIndex = Math.min(3, Math.max(0, items.length - 1));
  const [focusedIndex, setFocusedIndex] = useState<number>(initialIndex);
  const wheelValue = useMotionValue<number>(initialIndex);
  const containerRef = useRef<HTMLDivElement>(null);
  const wheelAccumRef = useRef(0);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartIndexRef = useRef<number>(initialIndex);
  const didDragRef = useRef(false);

  const clampIndex = useCallback(
    (next: number) => Math.max(0, Math.min(items.length - 1, next)),
    [items.length]
  );

  useEffect(() => {
    if (reducedMotion) {
      wheelValue.jump(focusedIndex);
      return;
    }
    const controls = animate(wheelValue, focusedIndex, WHEEL_SPRING);
    return () => controls.stop();
  }, [focusedIndex, reducedMotion, wheelValue]);

  const stepIndex = useCallback(
    (delta: number) => {
      setFocusedIndex((prev) => clampIndex(prev + delta));
    },
    [clampIndex]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 1) return;

      const atTop = focusedIndex === 0 && e.deltaY < 0;
      const atBottom = focusedIndex === items.length - 1 && e.deltaY > 0;
      if (atTop || atBottom) {
        wheelAccumRef.current = 0;
        return;
      }

      e.preventDefault();
      wheelAccumRef.current += e.deltaY;
      const threshold = 38;
      if (Math.abs(wheelAccumRef.current) >= threshold) {
        const dir = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        stepIndex(dir);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [items.length, focusedIndex, stepIndex]);

  const handleCardAction = (index: number) => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    const item = items[index];
    if (!item) return;

    setFocusedIndex(index);
    if (item.disabled) return;
    onActivateItem(item.id);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStartYRef.current = e.clientY;
    dragStartIndexRef.current = focusedIndex;
    didDragRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    if (Math.abs(dy) > 8) {
      didDragRef.current = true;
      const nextFloat = clampIndex(dragStartIndexRef.current - dy / 46);
      wheelValue.set(nextFloat);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    if (didDragRef.current) {
      const snapped = clampIndex(Math.round(dragStartIndexRef.current - dy / 46));
      setFocusedIndex(snapped);
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 40);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepIndex(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepIndex(-1);
    }
  };

  const currentItem = items[focusedIndex];

  return (
    <div className="space-y-2.5">
      <div className="relative mx-auto flex max-w-[460px] items-center gap-2.5 sm:gap-3">
        <div
          ref={containerRef}
          role="group"
          aria-label={ariaLabel}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative h-[296px] flex-1 touch-pan-x select-none overflow-hidden"
        >
          {items.map((item, index) => (
            <WheelCard
              key={item.id}
              item={item}
              index={index}
              focusedIndex={focusedIndex}
              wheelValue={wheelValue}
              showExpandArrow={showExpandArrow}
              onSelectCard={handleCardAction}
            />
          ))}
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1.5">
          <button
            type="button"
            disabled={focusedIndex === 0}
            onClick={() => stepIndex(-1)}
            aria-label={prevAriaLabel}
            className="zen-btn-glass flex h-9 w-9 items-center justify-center rounded-full text-ink-soft disabled:opacity-30"
          >
            <ChevronUp className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          </button>
          <span className="font-mono-tabular text-[10px] text-ink-faint">
            {focusedIndex + 1}/{items.length}
          </span>
          <button
            type="button"
            disabled={focusedIndex === items.length - 1}
            onClick={() => stepIndex(1)}
            aria-label={nextAriaLabel}
            className="zen-btn-glass flex h-9 w-9 items-center justify-center rounded-full text-ink-soft disabled:opacity-30"
          >
            <ChevronDown className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="text-center text-[11px] text-ink-faint">
        Cuộn hoặc vuốt để lướt qua {items.length} mục · {hintActionLabel} ({currentItem?.label ?? ''})
      </p>
    </div>
  );
};

interface EmotionStackWheelProps {
  families: readonly EmotionFamilyDefinition[];
  mode: CheckInMode;
  selectedIds: string[];
  expandedFamilyId: string | null;
  totalSelectedCount: number;
  getFamilyIdForEmotion: (id: string) => string | undefined;
  onToggleSimple: (familyId: string) => void;
  onExpandFamily: (familyId: string) => void;
  reducedMotion?: boolean;
}

export const EmotionStackWheel: React.FC<EmotionStackWheelProps> = ({
  families,
  mode,
  selectedIds,
  expandedFamilyId,
  totalSelectedCount,
  getFamilyIdForEmotion,
  onToggleSimple,
  onExpandFamily,
  reducedMotion = false,
}) => {
  const items: StackWheelItem[] = families.map((family) => {
    const selected =
      mode === 'simple'
        ? selectedIds.includes(family.id)
        : selectedIds.some(
            (id) => id === family.id || getFamilyIdForEmotion(id) === family.id
          );

    return {
      id: family.id,
      label: family.label,
      subtitle: mode !== 'simple' ? family.gloss : undefined,
      iconName: family.iconName,
      positive: family.tone === 'gentle',
      selected,
      expanded: expandedFamilyId === family.id,
      disabled: mode === 'simple' && !selected && totalSelectedCount >= 3,
    };
  });

  return (
    <StackedWheel
      items={items}
      ariaLabel="Danh sách 17 nhóm cảm xúc"
      prevAriaLabel="Cảm xúc phía trên"
      nextAriaLabel="Cảm xúc phía dưới"
      showExpandArrow={mode !== 'simple'}
      hintActionLabel={mode === 'simple' ? 'Chạm để chọn' : 'Chạm để xem sắc thái'}
      reducedMotion={reducedMotion}
      onActivateItem={(id) => {
        if (mode === 'simple') {
          onToggleSimple(id);
        } else {
          onExpandFamily(id);
        }
      }}
    />
  );
};

interface PracticeStackWheelProps {
  states: readonly PracticeStateDefinition[];
  selectedIds: string[];
  totalSelectedCount: number;
  onToggle: (id: string) => void;
  reducedMotion?: boolean;
}

export const PracticeStackWheel: React.FC<PracticeStackWheelProps> = ({
  states,
  selectedIds,
  totalSelectedCount,
  onToggle,
  reducedMotion = false,
}) => {
  const items: StackWheelItem[] = states.map((state) => {
    const selected = selectedIds.includes(state.id);
    return {
      id: state.id,
      label: state.label,
      sub: state.sub,
      subtitle: state.gloss,
      iconName: PRACTICE_ICON_MAP[state.id] ?? 'CircleDashed',
      positive: !HINDRANCE_PRACTICE_IDS.has(state.id),
      selected,
      disabled: !selected && totalSelectedCount >= 3,
    };
  });

  return (
    <StackedWheel
      items={items}
      ariaLabel="Danh sách 11 trạng thái trong tu tập"
      prevAriaLabel="Trạng thái phía trên"
      nextAriaLabel="Trạng thái phía dưới"
      showExpandArrow={false}
      hintActionLabel="Chạm để chọn"
      reducedMotion={reducedMotion}
      onActivateItem={onToggle}
    />
  );
};
