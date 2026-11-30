import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import type { CheckInMode, VedanaId } from '../../types/selfCare.ts';
import { EmotionIcon } from './EmotionIcon.tsx';
import {
  BODY_SENSATIONS,
  CHECKIN_MODES,
  EMOTION_FAMILIES,
  getBodySensationLabel,
  getEmotionFamilyById,
  getEmotionFamilyId,
  getEmotionLabel,
  getPracticeStateInfo,
  getVedanaInfo,
  PRACTICE_STATES,
  UNNAMED_EMOTION,
  VEDANA_OPTIONS,
} from './emotionCatalog.ts';

export interface EmotionSelectorPanelProps {
  mode: CheckInMode;
  onModeChange: (nextMode: CheckInMode) => void;
  emotions: string[];
  onEmotionsChange: React.Dispatch<React.SetStateAction<string[]>>;
  practiceIds: string[];
  onPracticeIdsChange: React.Dispatch<React.SetStateAction<string[]>>;
  bodySensations: string[];
  onBodySensationsChange: React.Dispatch<React.SetStateAction<string[]>>;
  vedana: VedanaId | undefined;
  onVedanaChange: React.Dispatch<React.SetStateAction<VedanaId | undefined>>;
  underneathFamilyId: string | undefined;
  onUnderneathFamilyIdChange: React.Dispatch<React.SetStateAction<string | undefined>>;
  title: string;
  subtitle: string;
  headingAs?: 'h2' | 'h3';
  headerLinks?: React.ReactNode;
  resetSignal?: number;
}

export const EmotionSelectorPanel: React.FC<EmotionSelectorPanelProps> = ({
  mode,
  onModeChange,
  emotions,
  onEmotionsChange,
  practiceIds,
  onPracticeIdsChange,
  bodySensations,
  onBodySensationsChange,
  vedana,
  onVedanaChange,
  underneathFamilyId,
  onUnderneathFamilyIdChange,
  title,
  subtitle,
  headingAs = 'h2',
  headerLinks,
  resetSignal = 0,
}) => {
  const [expandedFamilyId, setExpandedFamilyId] = useState<string | null>(null);
  const [bodySectionOpen, setBodySectionOpen] = useState(false);
  const [vedanaSectionOpen, setVedanaSectionOpen] = useState(false);
  const [underneathSectionOpen, setUnderneathSectionOpen] = useState(false);

  useEffect(() => {
    if (mode === 'simple') {
      setExpandedFamilyId(null);
    }
  }, [mode]);

  useEffect(() => {
    if (resetSignal > 0) {
      setExpandedFamilyId(null);
      setBodySectionOpen(false);
      setVedanaSectionOpen(false);
      setUnderneathSectionOpen(false);
    }
  }, [resetSignal]);

  const totalSelectedCount = emotions.length + practiceIds.length;
  const hasUnnamed = emotions.includes(UNNAMED_EMOTION.id);

  const handleToggleMainSelection = (id: string) => {
    onEmotionsChange((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length + practiceIds.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleToggleUnnamed = () => {
    if (hasUnnamed) {
      onEmotionsChange((prev) => prev.filter((item) => item !== UNNAMED_EMOTION.id));
      return;
    }
    if (totalSelectedCount >= 3) return;
    onEmotionsChange((prev) => [...prev, UNNAMED_EMOTION.id]);
    setBodySectionOpen(true);
  };

  const handleTogglePracticeState = (id: string) => {
    onPracticeIdsChange((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (emotions.length + prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleRemoveFromTray = (kind: 'emotion' | 'practice', id: string) => {
    if (kind === 'practice') {
      onPracticeIdsChange((prev) => prev.filter((item) => item !== id));
    } else {
      onEmotionsChange((prev) => prev.filter((item) => item !== id));
    }
  };

  const handleToggleBodySensation = (id: string) => {
    onBodySensationsChange((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const expandedFamily = useMemo(
    () => (expandedFamilyId ? getEmotionFamilyById(expandedFamilyId) : undefined),
    [expandedFamilyId]
  );

  const showBodySensationsBlock =
    mode === 'nuanced' || mode === 'practitioner' || hasUnnamed;
  const showVedanaBlock = mode === 'practitioner' && totalSelectedCount >= 1;
  const showUnderneathBlock =
    (mode === 'nuanced' || mode === 'practitioner') && totalSelectedCount >= 1;

  const HeadingTag = headingAs;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <HeadingTag className="font-serif-zen text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
            {title}
          </HeadingTag>
          <p className="text-sm text-[var(--text-secondary)]">
            {subtitle} ({totalSelectedCount}/3)
          </p>
          {headerLinks && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {headerLinks}
            </div>
          )}
        </div>

        {/* 3-mode selector: Giản dị · Tinh tế · Hành giả */}
        <div
          role="group"
          aria-label="Chế độ chọn cảm xúc"
          className="inline-flex shrink-0 self-start rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
        >
          {CHECKIN_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                title={m.description}
                onClick={() => onModeChange(m.id)}
                className={`min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected tray ("Đã chọn") */}
      {totalSelectedCount > 0 && (
        <div
          aria-live="polite"
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
        >
          <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Đã chọn ({totalSelectedCount}/3)
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {emotions.map((id) => (
              <button
                key={`tray-em-${id}`}
                type="button"
                onClick={() => handleRemoveFromTray('emotion', id)}
                aria-label={`Bỏ chọn ${getEmotionLabel(id)}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-primary)]/20"
              >
                <span>{getEmotionLabel(id)}</span>
                <X className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            ))}
            {practiceIds.map((id) => {
              const info = getPracticeStateInfo(id);
              return (
                <button
                  key={`tray-pr-${id}`}
                  type="button"
                  onClick={() => handleRemoveFromTray('practice', id)}
                  aria-label={`Bỏ chọn ${info?.label ?? id}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-primary)]/20"
                >
                  <span>{info?.label ?? id}</span>
                  {mode === 'practitioner' && info?.sub && (
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      · {info.sub}
                    </span>
                  )}
                  <X className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Grid: 17 Emotion Families */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {EMOTION_FAMILIES.map((family) => {
          if (mode === 'simple') {
            const active = emotions.includes(family.id);
            const disabled = !active && totalSelectedCount >= 3;
            return (
              <button
                key={family.id}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => handleToggleMainSelection(family.id)}
                className={`flex min-h-[48px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                }`}
              >
                <EmotionIcon name={family.iconName} className="h-4 w-4 shrink-0" />
                <span className="truncate">{family.label}</span>
              </button>
            );
          }

          // Nuanced & Practitioner modes: Tier 1 + expandable Tier 2 nuances + 1-line gloss
          const isExpanded = expandedFamilyId === family.id;
          const hasSelectedInFamily = emotions.some(
            (id) => id === family.id || getEmotionFamilyId(id) === family.id
          );

          return (
            <button
              key={family.id}
              type="button"
              aria-expanded={isExpanded}
              aria-pressed={hasSelectedInFamily}
              onClick={() =>
                setExpandedFamilyId((prev) => (prev === family.id ? null : family.id))
              }
              className={`flex min-h-[68px] flex-col justify-between rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                hasSelectedInFamily
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                  : isExpanded
                    ? 'border-[var(--accent-primary)]/60 bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <EmotionIcon name={family.iconName} className="h-4 w-4 shrink-0" />
                  <span>{family.label}</span>
                </span>
                {isExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)]">
                {family.gloss}
              </p>
            </button>
          );
        })}
      </div>

      {/* Tier-2 Nuances Drawer (Tinh tế & Hành giả) */}
      {mode !== 'simple' && expandedFamily && (
        <div
          aria-live="polite"
          className="space-y-3 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Sắc thái của “{expandedFamily.label}”
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {expandedFamily.gloss}
              </p>
            </div>
            <button
              type="button"
              aria-pressed={emotions.includes(expandedFamily.id)}
              disabled={!emotions.includes(expandedFamily.id) && totalSelectedCount >= 3}
              onClick={() => handleToggleMainSelection(expandedFamily.id)}
              className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                emotions.includes(expandedFamily.id)
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
              }`}
            >
              {emotions.includes(expandedFamily.id)
                ? `Đã chọn: ${expandedFamily.label}`
                : `Chọn chung: ${expandedFamily.label}`}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {expandedFamily.nuances.map((nuance) => {
              const active = emotions.includes(nuance.id);
              const disabled = !active && totalSelectedCount >= 3;
              return (
                <button
                  key={nuance.id}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => handleToggleMainSelection(nuance.id)}
                  className={`flex min-h-[56px] flex-col justify-center rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                  }`}
                >
                  <span className="text-xs font-medium">{nuance.label}</span>
                  <span
                    className={`mt-0.5 text-[11px] leading-snug ${
                      active ? 'opacity-90' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {nuance.gloss}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Practice States Sub-grid (Hành giả mode only) */}
      {mode === 'practitioner' && (
        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
          <div>
            <h3 className="text-sm font-medium text-[var(--text-primary)]">
              Trạng thái trong tu tập
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Dùng chung giới hạn tối đa 3 mục với lưới cảm xúc ở trên ({totalSelectedCount}/3).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {PRACTICE_STATES.map((item) => {
              const active = practiceIds.includes(item.id);
              const disabled = !active && totalSelectedCount >= 3;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => handleTogglePracticeState(item.id)}
                  className={`flex min-h-[68px] flex-col justify-between rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                    <span className="text-sm font-medium">{item.label}</span>
                    {item.sub && (
                      <span
                        className={`text-[11px] ${
                          active ? 'opacity-90' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {item.sub}
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-1 text-[11px] leading-snug ${
                      active ? 'opacity-90' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {item.gloss}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Link: "Chưa gọi tên được" (available in ALL modes) */}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          aria-pressed={hasUnnamed}
          disabled={!hasUnnamed && totalSelectedCount >= 3}
          onClick={handleToggleUnnamed}
          className={`inline-flex min-h-[44px] items-center rounded-xl px-3 py-2 text-xs font-medium underline-offset-4 transition-colors ${
            hasUnnamed
              ? 'border border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
              : 'text-[var(--accent-primary)] hover:underline disabled:opacity-45'
          }`}
        >
          {UNNAMED_EMOTION.label}
        </button>

        {hasUnnamed && (
          <p
            aria-live="polite"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]"
          >
            {UNNAMED_EMOTION.hint}
          </p>
        )}
      </div>

      {/* Collapsible: Cảm giác nơi thân */}
      {showBodySensationsBlock && (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <button
            type="button"
            aria-expanded={bodySectionOpen}
            onClick={() => setBodySectionOpen((open) => !open)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-[var(--text-primary)]"
          >
            <span>
              Cơ thể đang cảm thấy gì? (không bắt buộc)
              {bodySensations.length > 0 && ` · ${bodySensations.length}/3`}
            </span>
            {bodySectionOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            )}
          </button>

          {bodySectionOpen && (
            <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-4 py-3.5">
              <p className="text-[11px] text-[var(--text-secondary)]">
                Chọn tối đa 3 cảm giác bạn nhận ra trên cơ thể ({bodySensations.length}/3).
              </p>
              <div className="flex flex-wrap gap-2">
                {BODY_SENSATIONS.map((s) => {
                  const active = bodySensations.includes(s.id);
                  const disabled = !active && bodySensations.length >= 3;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={active}
                      disabled={disabled}
                      onClick={() => handleToggleBodySensation(s.id)}
                      className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs transition-colors ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-45'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Collapsible: Cảm thọ chung (Hành giả only, after >= 1 selection) */}
      {showVedanaBlock && (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <button
            type="button"
            aria-expanded={vedanaSectionOpen}
            onClick={() => setVedanaSectionOpen((open) => !open)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-[var(--text-primary)]"
          >
            <span>
              Cảm thọ chung (tùy chọn)
              {vedana ? ` · ${getVedanaInfo(vedana)?.label}` : ''}
            </span>
            {vedanaSectionOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            )}
          </button>

          {vedanaSectionOpen && (
            <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-4 py-3.5">
              <p className="text-[11px] text-[var(--text-secondary)]">
                Chọn 1 cảm thọ chung nếu bạn muốn ghi nhận thêm.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {VEDANA_OPTIONS.map((v) => {
                  const active = vedana === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onVedanaChange((prev) => (prev === v.id ? undefined : v.id))}
                      className={`flex min-h-[48px] flex-col justify-center rounded-xl border px-3.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                      }`}
                    >
                      <span className="text-xs font-medium">{v.label}</span>
                      <span
                        className={`mt-0.5 text-[11px] ${
                          active ? 'opacity-90' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {v.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Collapsible: Bên dưới đó còn gì không? (Tinh tế & Hành giả, after >= 1 selection) */}
      {showUnderneathBlock && (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <button
            type="button"
            aria-expanded={underneathSectionOpen}
            onClick={() => setUnderneathSectionOpen((open) => !open)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-[var(--text-primary)]"
          >
            <span>
              Bên dưới những điều vừa chọn, có thể còn điều gì khác không? (không bắt buộc)
              {underneathFamilyId ? ` · ${getEmotionLabel(underneathFamilyId)}` : ''}
            </span>
            {underneathSectionOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            )}
          </button>

          {underneathSectionOpen && (
            <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-4 py-3.5">
              <p className="text-[11px] text-[var(--text-secondary)]">
                Chọn tối đa 1 thẻ gốc nếu bạn tự nhận thấy có lớp cảm xúc nằm bên dưới (không tính vào giới hạn 3 mục).
              </p>
              <div className="flex flex-wrap gap-2">
                {EMOTION_FAMILIES.map((family) => {
                  const active = underneathFamilyId === family.id;
                  return (
                    <button
                      key={`underneath-${family.id}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUnderneathFamilyIdChange((prev) =>
                          prev === family.id ? undefined : family.id
                        )
                      }
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs transition-colors ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                      }`}
                    >
                      <EmotionIcon name={family.iconName} className="h-3.5 w-3.5 shrink-0" />
                      <span>{family.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
