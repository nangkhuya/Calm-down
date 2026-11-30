import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Eye, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.tsx';
import { SafetyNotice } from '../../components/safety/SafetyNotice.tsx';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import {
  deleteEmotionCheckIn,
  updateEmotionCheckIn,
} from '../../services/storage/therapyStorage.ts';
import type {
  EmotionCheckInEntry,
  PracticeStateSelection,
  VedanaId,
} from '../../types/selfCare.ts';
import {
  DEFAULT_CONTEXT_TAGS,
  SLEEP_QUALITY_LABELS,
} from './careToolsData.ts';
import { EmotionIcon } from './EmotionIcon.tsx';
import {
  BODY_SENSATIONS,
  EMOTION_FAMILIES,
  formatEntryPrimarySummary,
  getBodySensationLabel,
  getEmotionLabel,
  getPracticeStateInfo,
  getVedanaInfo,
  PRACTICE_STATES,
  UNNAMED_EMOTION,
  VEDANA_OPTIONS,
} from './emotionCatalog.ts';
import {
  buildDailySeries,
  buildMonthlyHeatmap,
  computeDescriptiveStats,
  filterEntriesByRange,
  toLocalDateKey,
  type TrendRange,
} from './trendsUtils.ts';

interface CheckInTrendsViewProps {
  entries: EmotionCheckInEntry[];
  customContexts: string[];
  onEntriesChange: (next: EmotionCheckInEntry[]) => void;
  onStartNewCheckIn: () => void;
}

export const CheckInTrendsView: React.FC<CheckInTrendsViewProps> = ({
  entries,
  customContexts,
  onEntriesChange,
  onStartNewCheckIn,
}) => {
  const { preferences } = usePreferences();
  const isDark = preferences.theme === 'dark';

  const [range, setRange] = useState<TrendRange>('week');
  const [selectedPointKey, setSelectedPointKey] = useState<string | null>(null);

  const now = useMemo(() => new Date(), []);
  const [heatmapYear, setHeatmapYear] = useState(now.getFullYear());
  const [heatmapMonth, setHeatmapMonth] = useState(now.getMonth());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const [viewingEntry, setViewingEntry] = useState<EmotionCheckInEntry | null>(null);
  const [editingEntry, setEditingEntry] = useState<EmotionCheckInEntry | null>(null);
  const [editEmotions, setEditEmotions] = useState<string[]>([]);
  const [editPracticeIds, setEditPracticeIds] = useState<string[]>([]);
  const [editBodySensations, setEditBodySensations] = useState<string[]>([]);
  const [editVedana, setEditVedana] = useState<VedanaId | undefined>(undefined);
  const [editUnderneathFamilyId, setEditUnderneathFamilyId] = useState<string | undefined>(undefined);
  const [editIntensity, setEditIntensity] = useState(5);
  const [editContexts, setEditContexts] = useState<string[]>([]);
  const [editSleepHours, setEditSleepHours] = useState(7);
  const [editSleepQuality, setEditSleepQuality] = useState(3);
  const [editNote, setEditNote] = useState('');
  const [entryToDelete, setEntryToDelete] = useState<EmotionCheckInEntry | null>(null);

  const filteredEntries = useMemo(
    () => filterEntriesByRange(entries, range),
    [entries, range]
  );

  const series = useMemo(() => buildDailySeries(entries, range), [entries, range]);
  const stats = useMemo(() => computeDescriptiveStats(filteredEntries), [filteredEntries]);

  const heatmapCells = useMemo(
    () => buildMonthlyHeatmap(entries, heatmapYear, heatmapMonth),
    [entries, heatmapYear, heatmapMonth]
  );

  const allAvailableContexts = useMemo(
    () => Array.from(new Set([...DEFAULT_CONTEXT_TAGS, ...customContexts])),
    [customContexts]
  );

  const selectedDayEntries = useMemo(() => {
    if (!selectedDayKey) return [];
    return entries.filter((e) => toLocalDateKey(e.timestamp) === selectedDayKey);
  }, [entries, selectedDayKey]);

  const activeChartPoint = useMemo(() => {
    if (selectedPointKey) {
      return series.find((p) => p.dateKey === selectedPointKey) ?? null;
    }
    return [...series].reverse().find((p) => p.avgIntensity !== null) ?? null;
  }, [selectedPointKey, series]);

  // SVG chart coordinate calculations
  const chartWidth = 640;
  const chartHeight = 220;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  const chartCoords = useMemo(() => {
    return series.map((point, idx) => {
      const x =
        series.length <= 1
          ? padLeft + plotWidth / 2
          : padLeft + (idx / (series.length - 1)) * plotWidth;
      const y =
        point.avgIntensity !== null
          ? padTop + ((10 - point.avgIntensity) / 10) * plotHeight
          : null;
      return { ...point, x, y };
    });
  }, [series, plotWidth, plotHeight]);

  const linePath = useMemo(() => {
    const valid = chartCoords.filter((c) => c.y !== null);
    if (valid.length === 0) return '';
    return valid
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${(c.y as number).toFixed(1)}`)
      .join(' ');
  }, [chartCoords]);

  const handleShiftMonth = (delta: number) => {
    const d = new Date(heatmapYear, heatmapMonth + delta, 1);
    setHeatmapYear(d.getFullYear());
    setHeatmapMonth(d.getMonth());
    setSelectedDayKey(null);
  };

  const openEdit = (entry: EmotionCheckInEntry) => {
    setViewingEntry(null);
    setEditingEntry(entry);
    setEditEmotions(entry.emotions);
    setEditPracticeIds((entry.practice ?? []).map((p) => p.id));
    setEditBodySensations(entry.bodySensations ?? []);
    setEditVedana(entry.vedana);
    setEditUnderneathFamilyId(entry.underneath?.familyId);
    setEditIntensity(entry.intensity);
    setEditContexts(entry.contexts);
    setEditSleepHours(entry.sleepHours);
    setEditSleepQuality(entry.sleepQuality);
    setEditNote(entry.note ?? '');
  };

  const handleToggleEditEmotion = (id: string) => {
    setEditEmotions((prev) => {
      if (prev.includes(id)) {
        return prev.filter((e) => e !== id);
      }
      if (prev.length + editPracticeIds.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleToggleEditPractice = (id: string) => {
    setEditPracticeIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((p) => p !== id);
      }
      if (editEmotions.length + prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleToggleEditBodySensation = (id: string) => {
    setEditBodySensations((prev) => {
      if (prev.includes(id)) {
        return prev.filter((b) => b !== id);
      }
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleToggleEditContext = (ctx: string) => {
    setEditContexts((prev) =>
      prev.includes(ctx) ? prev.filter((c) => c !== ctx) : [...prev, ctx]
    );
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry || editEmotions.length + editPracticeIds.length === 0) return;

    const practiceSelections: PracticeStateSelection[] = editPracticeIds.map((id) => ({
      id,
      group: 'practice',
    }));

    const updated = await updateEmotionCheckIn(editingEntry.id, {
      emotions: editEmotions,
      intensity: editIntensity,
      contexts: editContexts,
      sleepHours: editSleepHours,
      sleepQuality: editSleepQuality,
      note: editNote,
      mode: editingEntry.mode,
      practice: practiceSelections.length > 0 ? practiceSelections : undefined,
      vedana: editVedana,
      bodySensations: editBodySensations.length > 0 ? editBodySensations : undefined,
      underneath: editUnderneathFamilyId ? { familyId: editUnderneathFamilyId } : undefined,
    });
    if (updated) {
      onEntriesChange(entries.map((item) => (item.id === updated.id ? updated : item)));
    }
    setEditingEntry(null);
  };

  const handleConfirmDelete = async () => {
    if (!entryToDelete) return;
    await deleteEmotionCheckIn(entryToDelete.id);
    onEntriesChange(entries.filter((item) => item.id !== entryToDelete.id));
    if (viewingEntry?.id === entryToDelete.id) setViewingEntry(null);
    if (editingEntry?.id === entryToDelete.id) setEditingEntry(null);
    setEntryToDelete(null);
  };

  const formatDateTime = (ts: number) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));

  const monthTitle = new Intl.DateTimeFormat('vi-VN', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(heatmapYear, heatmapMonth, 1));

  if (entries.length === 0) {
    return (
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
          Chưa có dữ liệu check-in nào trên thiết bị
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
          Bạn chỉ cần thực hiện một lượt check-in 30 giây bất cứ khi nào thuận tiện. Biểu đồ đường, lịch nhiệt và các mô tả nhẹ nhàng sẽ dần hiện ra tại đây.
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={onStartNewCheckIn}
            className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Bắt đầu check-in 30 giây
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Range Toggle + Line Chart */}
      <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Cường độ trung bình theo ngày
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Thang đo 0–10 dựa trên các lượt bạn đã ghi nhận trong {range === 'week' ? '7 ngày qua' : '30 ngày qua'}.
            </p>
          </div>

          <div
            role="group"
            aria-label="Chọn khoảng thời gian"
            className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
          >
            <button
              type="button"
              aria-pressed={range === 'week'}
              onClick={() => {
                setRange('week');
                setSelectedPointKey(null);
              }}
              className={`min-h-[44px] rounded-lg px-4 text-xs font-medium transition-colors ${
                range === 'week'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tuần (7 ngày)
            </button>
            <button
              type="button"
              aria-pressed={range === 'month'}
              onClick={() => {
                setRange('month');
                setSelectedPointKey(null);
              }}
              className={`min-h-[44px] rounded-lg px-4 text-xs font-medium transition-colors ${
                range === 'month'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tháng (30 ngày)
            </button>
          </div>
        </div>

        {/* SVG Line Chart */}
        <div className="mt-5">
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-6 text-center text-sm text-[var(--text-secondary)]">
              Chưa có lượt check-in nào trong {range === 'week' ? '7 ngày gần đây' : '30 ngày gần đây'}.
            </div>
          ) : (
            <>
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="h-52 w-full min-w-[340px]"
                  role="img"
                  aria-label="Biểu đồ đường cường độ cảm xúc trung bình theo ngày"
                >
                  {[0, 2, 4, 6, 8, 10].map((tick) => {
                    const y = padTop + ((10 - tick) / 10) * plotHeight;
                    return (
                      <g key={tick}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={chartWidth - padRight}
                          y2={y}
                          stroke={isDark ? 'rgba(231, 223, 209, 0.12)' : '#DED6C6'}
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                        <text
                          x={padLeft - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill={isDark ? '#988E7D' : '#6C655B'}
                        >
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke={isDark ? '#9C8060' : '#4E6352'}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {chartCoords.map((coord, idx) => {
                    const showLabel =
                      range === 'week' || idx === 0 || idx === chartCoords.length - 1 || idx % 5 === 0;
                    const isActive = activeChartPoint?.dateKey === coord.dateKey;
                    return (
                      <g key={coord.dateKey}>
                        {showLabel && (
                          <text
                            x={coord.x}
                            y={chartHeight - 10}
                            textAnchor="middle"
                            fontSize="10"
                            fill={isDark ? '#988E7D' : '#6C655B'}
                          >
                            {coord.shortLabel}
                          </text>
                        )}
                        {coord.y !== null && (
                          <g
                            className="cursor-pointer"
                            onClick={() => setSelectedPointKey(coord.dateKey)}
                          >
                            <circle
                              cx={coord.x}
                              cy={coord.y}
                              r={14}
                              fill="transparent"
                            />
                            <circle
                              cx={coord.x}
                              cy={coord.y}
                              r={isActive ? 6 : 4.2}
                              fill={isDark ? '#9C8060' : '#4E6352'}
                              stroke={isDark ? '#2B2D25' : '#FDFBF7'}
                              strokeWidth="2"
                            />
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {activeChartPoint && activeChartPoint.avgIntensity !== null && (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Ngày <span className="font-medium text-[var(--text-primary)]">{activeChartPoint.label}</span>: cường độ trung bình{' '}
                  <span className="font-mono-tabular font-semibold text-[var(--accent-primary)]">
                    {activeChartPoint.avgIntensity}/10
                  </span>{' '}
                  ({activeChartPoint.count} lượt check-in).
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {/* Monthly Heatmap + Descriptive Summary */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Monthly Heatmap */}
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              Lịch nhiệt theo tháng
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleShiftMonth(-1)}
                aria-label="Tháng trước"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[120px] text-center text-xs font-medium capitalize text-[var(--text-primary)]">
                {monthTitle}
              </span>
              <button
                type="button"
                onClick={() => handleShiftMonth(1)}
                aria-label="Tháng sau"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] text-[var(--text-muted)]">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((dow) => (
              <div key={dow} className="py-1 font-medium">
                {dow}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {heatmapCells.map((cell, idx) => {
              if (!cell.dateKey || !cell.dayNumber) {
                return <div key={`empty-${idx}`} className="min-h-[44px]" />;
              }

              const levelClasses: Record<0 | 1 | 2 | 3, string> = {
                0: 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]',
                1: 'border-[#4E6352]/30 bg-[#4E6352]/15 text-[var(--text-primary)] dark:border-[#9C8060]/35 dark:bg-[#9C8060]/20',
                2: 'border-[#4E6352]/50 bg-[#4E6352]/35 text-[var(--text-primary)] dark:border-[#9C8060]/55 dark:bg-[#9C8060]/40',
                3: 'border-[#4E6352] bg-[#4E6352] text-[#FDFBF7] dark:border-[#9C8060] dark:bg-[#9C8060] dark:text-[#1B1B17]',
              };

              const isSelected = selectedDayKey === cell.dateKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() =>
                    setSelectedDayKey(isSelected ? null : cell.dateKey)
                  }
                  aria-label={`Ngày ${cell.dayNumber}, ${
                    cell.count > 0
                      ? `${cell.count} lượt check-in, trung bình ${cell.avgIntensity}/10`
                      : 'chưa có check-in'
                  }`}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border text-xs transition-colors ${
                    levelClasses[cell.level]
                  } ${isSelected ? 'ring-2 ring-[var(--accent-primary)] ring-offset-1' : ''}`}
                >
                  <span className="font-mono-tabular font-medium">{cell.dayNumber}</span>
                  {cell.count > 0 && (
                    <span className="text-[10px] opacity-85">{cell.avgIntensity}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span>Mức cường độ trung bình ngày:</span>
            <div className="flex items-center gap-1.5">
              <span>Trống</span>
              <span className="h-3 w-3 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)]" />
              <span className="h-3 w-3 rounded bg-[#4E6352]/20 dark:bg-[#9C8060]/25" />
              <span className="h-3 w-3 rounded bg-[#4E6352]/45 dark:bg-[#9C8060]/50" />
              <span className="h-3 w-3 rounded bg-[#4E6352] dark:bg-[#9C8060]" />
              <span>Cao</span>
            </div>
          </div>

          {selectedDayKey && (
            <div className="mt-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--text-secondary)]">
              <div className="font-medium text-[var(--text-primary)]">
                Ngày {selectedDayKey.split('-').reverse().join('/')}
              </div>
              {selectedDayEntries.length === 0 ? (
                <p className="mt-1">Không có ghi nhận nào vào ngày này.</p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {selectedDayEntries.map((item) => (
                    <li key={item.id}>
                      · {formatEntryPrimarySummary(item, ', ')} ({item.intensity}/10) · Ngủ{' '}
                      {item.sleepHours}h
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Descriptive Statistics (Non-causal) */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7">
          <div className="space-y-5">
            <div>
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Thống kê mô tả ({range === 'week' ? '7 ngày qua' : '30 ngày qua'})
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Chỉ phản ánh lại số liệu bạn đã ghi, không diễn giải nguyên nhân hay chẩn đoán.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Số lượt check-in</div>
                <div className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
                  {stats.totalEntries}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Cường độ trung bình</div>
                <div className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--accent-primary)]">
                  {stats.avgIntensity !== null ? `${stats.avgIntensity}/10` : '—'}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-medium text-[var(--text-primary)]">
                Cảm xúc xuất hiện nhiều nhất
              </h3>
              {stats.topEmotions.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--text-muted)]">Chưa có dữ liệu.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {stats.topEmotions.map((item) => (
                    <span
                      key={item.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                    >
                      {item.label}{' '}
                      <span className="font-mono-tabular text-[var(--text-muted)]">
                        ({item.count})
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {stats.topPracticeStates.length > 0 && (
              <div>
                <h3 className="text-xs font-medium text-[var(--text-primary)]">
                  Trạng thái trong tu tập thường gặp
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {stats.topPracticeStates.map((item) => (
                    <span
                      key={`stat-pr-${item.id}`}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                    >
                      {item.label}{' '}
                      <span className="font-mono-tabular text-[var(--text-muted)]">
                        ({item.count})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-medium text-[var(--text-primary)]">
                Bối cảnh thường đi cùng
              </h3>
              {stats.topContexts.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--text-muted)]">Chưa có thẻ bối cảnh nào.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {stats.topContexts.map((item) => (
                    <span
                      key={item.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                    >
                      {item.label}{' '}
                      <span className="font-mono-tabular text-[var(--text-muted)]">
                        ({item.count})
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">
              Nhận xét nhẹ về giấc ngủ & tâm trạng:{' '}
            </span>
            {stats.sleepObservation}
          </div>
        </div>
      </section>

      {/* Check-in History List (View, Edit, Delete) */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
            Lịch sử check-in trên thiết bị
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {entries.length} mục
          </span>
        </div>

        <div className="divide-y divide-[var(--border-hairline)] rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {entries.map((entry) => {
            const isEditing = editingEntry?.id === entry.id;
            const isViewing = viewingEntry?.id === entry.id;

            return (
              <article key={entry.id} className="p-5 sm:p-6">
                {isEditing ? (
                  <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-5">
                    <div>
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        Cảm xúc (tối đa 3 chung với trạng thái tu tập) — đã chọn{' '}
                        {editEmotions.length + editPracticeIds.length}/3
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {EMOTION_FAMILIES.map((em) => {
                          const active = editEmotions.includes(em.id);
                          return (
                            <button
                              key={em.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleToggleEditEmotion(em.id)}
                              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                                active
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                              }`}
                            >
                              <EmotionIcon name={em.iconName} className="h-3.5 w-3.5" />
                              <span>{em.label}</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          aria-pressed={editEmotions.includes(UNNAMED_EMOTION.id)}
                          onClick={() => handleToggleEditEmotion(UNNAMED_EMOTION.id)}
                          className={`inline-flex min-h-[44px] items-center rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                            editEmotions.includes(UNNAMED_EMOTION.id)
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                          }`}
                        >
                          {UNNAMED_EMOTION.label}
                        </button>
                      </div>

                      {editEmotions
                        .filter(
                          (id) =>
                            id !== UNNAMED_EMOTION.id &&
                            !EMOTION_FAMILIES.some((f) => f.id === id)
                        )
                        .map((nuanceId) => (
                          <button
                            key={`edit-nuance-${nuanceId}`}
                            type="button"
                            aria-pressed={true}
                            onClick={() => handleToggleEditEmotion(nuanceId)}
                            className="mr-2 mt-2 inline-flex min-h-[44px] items-center rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
                          >
                            {getEmotionLabel(nuanceId)} ×
                          </button>
                        ))}
                    </div>

                    {(editPracticeIds.length > 0 || entry.mode === 'practitioner') && (
                      <div>
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          Trạng thái trong tu tập
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {PRACTICE_STATES.map((p) => {
                            const active = editPracticeIds.includes(p.id);
                            return (
                              <button
                                key={`edit-pr-${p.id}`}
                                type="button"
                                aria-pressed={active}
                                onClick={() => handleToggleEditPractice(p.id)}
                                className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                                  active
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-text)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                                }`}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor={`edit-intensity-${entry.id}`} className="font-medium text-[var(--text-primary)]">
                          Cường độ (0–10)
                        </label>
                        <span className="font-mono-tabular font-semibold text-[var(--accent-primary)]">
                          {editIntensity}/10
                        </span>
                      </div>
                      <input
                        id={`edit-intensity-${entry.id}`}
                        type="range"
                        min={0}
                        max={10}
                        step={1}
                        value={editIntensity}
                        onChange={(e) => setEditIntensity(Number(e.target.value))}
                        className="mt-2 h-11 w-full accent-[var(--accent-primary)]"
                      />
                    </div>

                    <div>
                      <div className="text-xs font-medium text-[var(--text-primary)]">Bối cảnh</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {allAvailableContexts.map((ctx) => {
                          const active = editContexts.includes(ctx);
                          return (
                            <button
                              key={ctx}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleToggleEditContext(ctx)}
                              className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                                active
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 font-medium text-[var(--text-primary)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {ctx}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor={`edit-sleep-hours-${entry.id}`} className="block text-xs font-medium text-[var(--text-primary)]">
                          Số giờ ngủ đêm qua: <span className="font-mono-tabular">{editSleepHours}h</span>
                        </label>
                        <input
                          id={`edit-sleep-hours-${entry.id}`}
                          type="range"
                          min={0}
                          max={14}
                          step={0.5}
                          value={editSleepHours}
                          onChange={(e) => setEditSleepHours(Number(e.target.value))}
                          className="mt-2 h-11 w-full accent-[var(--accent-primary)]"
                        />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          Chất lượng giấc ngủ (1–5)
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          {[1, 2, 3, 4, 5].map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => setEditSleepQuality(q)}
                              className={`min-h-[44px] flex-1 rounded-xl border font-mono-tabular text-xs font-medium ${
                                editSleepQuality === q
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                              }`}
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor={`edit-note-${entry.id}`} className="block text-xs font-medium text-[var(--text-primary)]">
                        Ghi chú tùy chọn
                      </label>
                      <textarea
                        id={`edit-note-${entry.id}`}
                        rows={2}
                        maxLength={500}
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        className="mt-2 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)]"
                      />
                    </div>

                    <SafetyNotice text={editNote} />

                    {(editBodySensations.length > 0 || entry.bodySensations?.length) && (
                      <div>
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          Cảm giác nơi thân (tối đa 3) — đã chọn {editBodySensations.length}/3
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {BODY_SENSATIONS.map((b) => {
                            const active = editBodySensations.includes(b.id);
                            return (
                              <button
                                key={`edit-body-${b.id}`}
                                type="button"
                                aria-pressed={active}
                                onClick={() => handleToggleEditBodySensation(b.id)}
                                className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                                  active
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 font-medium text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {b.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {(editVedana || entry.vedana) && (
                      <div>
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          Cảm thọ chung
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {VEDANA_OPTIONS.map((v) => {
                            const active = editVedana === v.id;
                            return (
                              <button
                                key={`edit-vedana-${v.id}`}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setEditVedana((prev) => (prev === v.id ? undefined : v.id))
                                }
                                className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                                  active
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 font-medium text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {v.label} ({v.sub})
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {(editUnderneathFamilyId || entry.underneath?.familyId) && (
                      <div>
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          Bên dưới (tùy chọn)
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {EMOTION_FAMILIES.map((f) => {
                            const active = editUnderneathFamilyId === f.id;
                            return (
                              <button
                                key={`edit-under-${f.id}`}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setEditUnderneathFamilyId((prev) =>
                                    prev === f.id ? undefined : f.id
                                  )
                                }
                                className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                                  active
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 font-medium text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {f.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingEntry(null)}
                        className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs text-[var(--text-secondary)]"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={editEmotions.length + editPracticeIds.length === 0}
                        className="min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-medium text-[var(--accent-text)] disabled:opacity-45"
                      >
                        Lưu thay đổi
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[var(--text-primary)]">
                            {formatEntryPrimarySummary(entry, ' · ')}
                          </span>
                          <span className="font-mono-tabular rounded-lg bg-[var(--accent-primary)]/12 px-2 py-0.5 text-xs font-semibold text-[var(--accent-primary)]">
                            {entry.intensity}/10
                          </span>
                          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                            {formatDateTime(entry.timestamp)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <span>
                            Ngủ {entry.sleepHours}h (chất lượng {entry.sleepQuality}/5 ·{' '}
                            {SLEEP_QUALITY_LABELS[entry.sleepQuality] ?? ''})
                          </span>
                          {entry.contexts.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{entry.contexts.join(', ')}</span>
                            </>
                          )}
                        </div>

                        {entry.note && (
                          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                            {entry.note}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingEntry(isViewing ? null : entry)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isViewing ? 'Thu gọn' : 'Xem'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(entry)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEntryToDelete(entry)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs text-[#B85454] hover:bg-[#B85454]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>

                    {isViewing && (
                      <div className="space-y-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {entry.emotions.length > 0 && (
                          <div>
                            <span className="font-medium text-[var(--text-primary)]">Cảm xúc: </span>
                            {entry.emotions.map(getEmotionLabel).join(', ')}
                          </div>
                        )}
                        {entry.practice && entry.practice.length > 0 && (
                          <div>
                            <span className="font-medium text-[var(--text-primary)]">
                              Trạng thái trong tu tập:{' '}
                            </span>
                            {entry.practice
                              .map((p) => {
                                const info = getPracticeStateInfo(p.id);
                                return info ? `${info.label} (${info.sub})` : p.id;
                              })
                              .join(', ')}
                          </div>
                        )}
                        {entry.vedana && (
                          <div>
                            <span className="font-medium text-[var(--text-primary)]">
                              Cảm thọ chung:{' '}
                            </span>
                            {(() => {
                              const info = getVedanaInfo(entry.vedana);
                              return info ? `${info.label} (${info.sub})` : entry.vedana;
                            })()}
                          </div>
                        )}
                        {entry.bodySensations && entry.bodySensations.length > 0 && (
                          <div>
                            <span className="font-medium text-[var(--text-primary)]">
                              Cảm giác nơi thân:{' '}
                            </span>
                            {entry.bodySensations.map(getBodySensationLabel).join(', ')}
                          </div>
                        )}
                        {entry.underneath?.familyId && (
                          <div>
                            <span className="font-medium text-[var(--text-primary)]">
                              Bên dưới:{' '}
                            </span>
                            {getEmotionLabel(entry.underneath.familyId)}
                          </div>
                        )}
                        <div>
                          <span className="font-medium text-[var(--text-primary)]">Cường độ: </span>
                          {entry.intensity}/10
                        </div>
                        <div>
                          <span className="font-medium text-[var(--text-primary)]">Bối cảnh: </span>
                          {entry.contexts.length > 0 ? entry.contexts.join(', ') : 'Không chọn'}
                        </div>
                        <div>
                          <span className="font-medium text-[var(--text-primary)]">Giấc ngủ: </span>
                          {entry.sleepHours} giờ · Chất lượng {entry.sleepQuality}/5 (
                          {SLEEP_QUALITY_LABELS[entry.sleepQuality] ?? ''})
                        </div>
                        <div>
                          <span className="font-medium text-[var(--text-primary)]">Ghi chú: </span>
                          {entry.note || 'Không có ghi chú'}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        title="Xóa lượt check-in này?"
        description="Bản ghi sẽ được xóa khỏi thiết bị của bạn."
        confirmLabel="Xóa"
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setEntryToDelete(null)}
      />
    </div>
  );
};
