import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import type { CheckInMode, VedanaId } from '../../types/selfCare.ts';
import { EmotionIcon } from './EmotionIcon.tsx';
import {
  BODY_SENSATIONS,
  CHECKIN_MODES,
  EMOTION_FAMILIES,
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
          <HeadingTag className="font-serif-zen text-2xl font-medium text-ink sm:text-3xl">
            {title}
          </HeadingTag>
          <p className="text-sm text-ink-soft">
            {subtitle} ({totalSelectedCount}/3)
          </p>
          {headerLinks && (
            <div className="flex flex-wrap items-center gap-4 pt-1">{headerLinks}</div>
          )}
        </div>

        {/* 3-mode selector: Giản dị · Tinh tế · Hành giả */}
        <div
          role="group"
          aria-label="Chế độ chọn cảm xúc"
          className="inline-flex shrink-0 self-start rounded-full border border-hairline bg-paper p-1"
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
                className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                    : 'text-ink-soft hover:text-ink'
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
          className="rounded-2xl border border-hairline bg-paper p-4"
        >
          <div className="zen-label">Đã chọn ({totalSelectedCount}/3)</div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {emotions.map((id) => (
              <button
                key={`tray-em-${id}`}
                type="button"
                onClick={() => handleRemoveFromTray('emotion', id)}
                aria-label={`Bỏ chọn ${getEmotionLabel(id)}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-sage/50 bg-mist px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-sage"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                <span>{getEmotionLabel(id)}</span>
                <X className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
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
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-sage/50 bg-mist px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-sage"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                  <span>{info?.label ?? id}</span>
                  {mode === 'practitioner' && info?.sub && (
                    <span className="text-[11px] text-ink-soft">· {info.sub}</span>
                  )}
                  <X className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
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
                className={`flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                  active
                    ? 'border-sage/50 bg-mist font-medium text-ink'
                    : 'border-hairline bg-paper text-ink hover:border-sage/35 disabled:opacity-45'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <EmotionIcon
                    name={family.iconName}
                    className={`h-4 w-4 shrink-0 ${active ? 'text-sage-deep' : 'text-ink-soft'}`}
                  />
                  <span className="truncate">{family.label}</span>
                </span>
                {active && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-leaf" aria-hidden="true" />
                )}
              </button>
            );
          }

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
              className={`flex min-h-[70px] flex-col justify-between rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                hasSelectedInFamily
                  ? 'border-sage/50 bg-mist text-ink'
                  : isExpanded
                    ? 'border-sage/45 bg-surface text-ink'
                    : 'border-hairline bg-paper text-ink hover:border-sage/35'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <EmotionIcon
                    name={family.iconName}
                    className={`h-4 w-4 shrink-0 ${
                      hasSelectedInFamily ? 'text-sage-deep' : 'text-ink-soft'
                    }`}
                  />
                  <span>{family.label}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  {hasSelectedInFamily && (
                    <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                  )}
                  {isExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
                  )}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-ink-soft">
                {family.gloss}
              </p>
            </button>
          );
        })}
      </div>

      {/* Tier-2 Nuances Drawer */}
      {mode !== 'simple' && expandedFamily && (
        <div
          aria-live="polite"
          className="space-y-3 rounded-2xl border border-sage/35 bg-paper p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium text-ink">
                Sắc thái của “{expandedFamily.label}”
              </div>
              <p className="text-xs text-ink-soft">{expandedFamily.gloss}</p>
            </div>
            <button
              type="button"
              aria-pressed={emotions.includes(expandedFamily.id)}
              disabled={!emotions.includes(expandedFamily.id) && totalSelectedCount >= 3}
              onClick={() => handleToggleMainSelection(expandedFamily.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                emotions.includes(expandedFamily.id)
                  ? 'border-sage/50 bg-mist text-ink'
                  : 'border-hairline bg-surface text-ink hover:border-sage/35 disabled:opacity-45'
              }`}
            >
              {emotions.includes(expandedFamily.id) && (
                <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
              )}
              <span>
                {emotions.includes(expandedFamily.id)
                  ? `Đã chọn: ${expandedFamily.label}`
                  : `Chọn chung: ${expandedFamily.label}`}
              </span>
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
                  className={`flex min-h-[58px] flex-col justify-center rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-sage/50 bg-mist text-ink'
                      : 'border-hairline bg-surface text-ink hover:border-sage/35 disabled:opacity-45'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2 text-xs font-medium">
                    <span>{nuance.label}</span>
                    {active && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-leaf" aria-hidden="true" />
                    )}
                  </span>
                  <span className="mt-0.5 text-[11px] leading-snug text-ink-soft">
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
        <div className="space-y-3 border-t border-hairline pt-5">
          <div>
            <h3 className="text-sm font-medium text-ink">Trạng thái trong tu tập</h3>
            <p className="mt-0.5 text-xs text-ink-soft">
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
                      ? 'border-sage/50 bg-mist text-ink'
                      : 'border-hairline bg-paper text-ink hover:border-sage/35 disabled:opacity-45'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                      )}
                      <span>{item.label}</span>
                    </span>
                    {item.sub && <span className="text-[11px] text-ink-faint">{item.sub}</span>}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-ink-soft">{item.gloss}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Link: "Chưa gọi tên được" */}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          aria-pressed={hasUnnamed}
          disabled={!hasUnnamed && totalSelectedCount >= 3}
          onClick={handleToggleUnnamed}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors ${
            hasUnnamed
              ? 'border border-sage/50 bg-mist text-ink'
              : 'text-tea-deep underline-offset-4 hover:underline disabled:opacity-45'
          }`}
        >
          {hasUnnamed && <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />}
          <span>{UNNAMED_EMOTION.label}</span>
        </button>

        {hasUnnamed && (
          <p
            aria-live="polite"
            className="rounded-2xl border border-hairline bg-paper px-4 py-3 text-xs text-ink-soft"
          >
            {UNNAMED_EMOTION.hint}
          </p>
        )}
      </div>

      {/* Collapsible: Cảm giác nơi thân */}
      {showBodySensationsBlock && (
        <div className="rounded-2xl border border-hairline bg-paper">
          <button
            type="button"
            aria-expanded={bodySectionOpen}
            onClick={() => setBodySectionOpen((open) => !open)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-ink"
          >
            <span>
              Cơ thể đang cảm thấy gì? (không bắt buộc)
              {bodySensations.length > 0 && ` · ${bodySensations.length}/3`}
            </span>
            {bodySectionOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>

          {bodySectionOpen && (
            <div className="space-y-2.5 border-t border-hairline px-4 py-3.5">
              <p className="text-[11px] text-ink-soft">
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
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs transition-colors ${
                        active
                          ? 'border-sage/50 bg-mist font-medium text-ink'
                          : 'border-hairline bg-surface text-ink hover:border-sage/35 disabled:opacity-45'
                      }`}
                    >
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                      )}
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Collapsible: Cảm thọ chung */}
      {showVedanaBlock && (
        <div className="rounded-2xl border border-hairline bg-paper">
          <button
            type="button"
            aria-expanded={vedanaSectionOpen}
            onClick={() => setVedanaSectionOpen((open) => !open)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-ink"
          >
            <span>
              Cảm thọ chung (tùy chọn)
              {vedana ? ` · ${getVedanaInfo(vedana)?.label}` : ''}
            </span>
            {vedanaSectionOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>

          {vedanaSectionOpen && (
            <div className="space-y-2.5 border-t border-hairline px-4 py-3.5">
              <p className="text-[11px] text-ink-soft">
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
                      className={`flex min-h-[50px] flex-col justify-center rounded-2xl border px-3.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-sage/50 bg-mist text-ink'
                          : 'border-hairline bg-surface text-ink hover:border-sage/35'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                        {active && (
                          <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                        )}
                        <span>{v.label}</span>
                      </span>
                      <span className="mt-0.5 text-[11px] text-ink-faint">{v.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Collapsible: Bên dưới đó còn gì không? */}
      {showUnderneathBlock && (
        <div className="rounded-2xl border border-hairline bg-paper">
          <button
            type="button"
            aria-expanded={underneathSectionOpen}
            onClick={() => setUnderneathSectionOpen((open) => !open)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-ink"
          >
            <span>
              Bên dưới những điều vừa chọn, có thể còn điều gì khác không? (không bắt buộc)
              {underneathFamilyId ? ` · ${getEmotionLabel(underneathFamilyId)}` : ''}
            </span>
            {underneathSectionOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>

          {underneathSectionOpen && (
            <div className="space-y-2.5 border-t border-hairline px-4 py-3.5">
              <p className="text-[11px] text-ink-soft">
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
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs transition-colors ${
                        active
                          ? 'border-sage/50 bg-mist font-medium text-ink'
                          : 'border-hairline bg-surface text-ink hover:border-sage/35'
                      }`}
                    >
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                      )}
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
