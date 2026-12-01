import {
  getEmotionFamilyById,
  getEmotionFamilyId,
  getEmotionLabel,
  getPracticeStateInfo,
  getStep1IntensityLabel,
  isPracticeStateId,
  UNNAMED_EMOTION,
} from '../../modules/self-care/emotionCatalog.ts';
import type {
  EmotionCheckInEntry,
  Step1IntensityLevel,
  Step1SelectionKind,
} from '../../types/selfCare.ts';

export type MoodFaceVariant =
  | 'radiant'
  | 'gentle_smile'
  | 'calm'
  | 'worried'
  | 'tense'
  | 'tired'
  | 'sad'
  | 'crying'
  | 'neutral';

export interface MoodVisualStyle {
  faceVariant: MoodFaceVariant;
  bgLight: string;
  bgDark: string;
  inkColor: string;
  tearColor?: string;
}

export interface ResolvedDayEmotion {
  dateKey: string;
  id: string;
  familyId: string;
  label: string;
  nuanceLabel: string | null;
  kind: Step1SelectionKind | 'unnamed';
  intensity5: Step1IntensityLevel;
  intensityLabel: string;
  entryCount: number;
  selectionCount: number;
  visual: MoodVisualStyle;
}

export interface CalendarWeekDay {
  date: Date;
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
}

export type CalendarMonthCell = {
  date: Date;
  dateKey: string;
  dayNumber: number;
} | null;

const VIETNAMESE_SHORT_WEEKDAYS = [
  'Chủ nhật',
  'Thứ hai',
  'Thứ ba',
  'Thứ tư',
  'Thứ năm',
  'Thứ sáu',
  'Thứ bảy',
] as const;

export const CALENDAR_WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export function getLocalDateKey(input: number | Date): string {
  const d = input instanceof Date ? input : new Date(input);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function mapIntensity10To5(intensity10: number): Step1IntensityLevel {
  const clamped = Math.max(0, Math.min(10, Math.round(intensity10)));
  if (clamped <= 2) return 1;
  if (clamped <= 4) return 2;
  if (clamped <= 6) return 3;
  if (clamped <= 8) return 4;
  return 5;
}

export function resolveMoodVisual(
  familyId: string,
  intensity5: Step1IntensityLevel
): MoodVisualStyle {
  switch (familyId) {
    case 'vui':
    case 'hy-lac':
      if (intensity5 >= 3) {
        return {
          faceVariant: 'radiant',
          bgLight: '#F2D672',
          bgDark: '#DFC159',
          inkColor: '#231E14',
        };
      }
      return {
        faceVariant: 'gentle_smile',
        bgLight: '#B8D882',
        bgDark: '#94B861',
        inkColor: '#1B2517',
      };

    case 'biet_on':
    case 'hy_vong':
      if (intensity5 >= 4) {
        return {
          faceVariant: 'radiant',
          bgLight: '#F2D672',
          bgDark: '#DFC159',
          inkColor: '#231E14',
        };
      }
      return {
        faceVariant: 'gentle_smile',
        bgLight: '#B8D882',
        bgDark: '#94B861',
        inkColor: '#1B2517',
      };

    case 'binh_yen':
      if (intensity5 <= 1) {
        return {
          faceVariant: 'calm',
          bgLight: '#64B177',
          bgDark: '#4F9460',
          inkColor: '#122116',
        };
      }
      return {
        faceVariant: 'gentle_smile',
        bgLight: '#B8D882',
        bgDark: '#94B861',
        inkColor: '#1B2517',
      };

    case 'nhe_nhom':
    case 'thuong_cam':
    case 'tinh-lang':
    case 'rong-mo':
      return {
        faceVariant: 'gentle_smile',
        bgLight: '#B8D882',
        bgDark: '#94B861',
        inkColor: '#1B2517',
      };

    case 'xa':
    case 'gom-tu':
    case 'sang-ro':
    case 'kinh-nguong':
      return {
        faceVariant: 'calm',
        bgLight: '#64B177',
        bgDark: '#4F9460',
        inkColor: '#122116',
      };

    case 'lo_lang':
    case 'so_hai':
    case 'boi_roi':
    case 'bon-chon-chay-rong':
    case 'hoai-nghi':
      return {
        faceVariant: 'worried',
        bgLight: '#E4B779',
        bgDark: '#C6975B',
        inkColor: '#241D13',
      };

    case 'gian':
    case 'cang_thang':
    case 'ham-muon':
      return {
        faceVariant: 'tense',
        bgLight: '#DD866D',
        bgDark: '#C16E57',
        inkColor: '#251511',
      };

    case 'met_moi':
    case 'ue-oai-buon-ngu':
      return {
        faceVariant: 'tired',
        bgLight: '#97A4AE',
        bgDark: '#73808A',
        inkColor: '#181F25',
      };

    case 'buon':
    case 'co_don':
    case 'xau_ho':
      if (intensity5 >= 4) {
        return {
          faceVariant: 'crying',
          bgLight: '#527890',
          bgDark: '#44667B',
          inkColor: '#121B22',
          tearColor: '#CBE8FF',
        };
      }
      return {
        faceVariant: 'sad',
        bgLight: '#4A825D',
        bgDark: '#3E704F',
        inkColor: '#121D15',
      };

    case 'chan_nan':
      return {
        faceVariant: 'sad',
        bgLight: '#4A825D',
        bgDark: '#3E704F',
        inkColor: '#121D15',
      };

    case 'trong_rong':
    case 'unnamed':
    default:
      return {
        faceVariant: 'neutral',
        bgLight: '#C4C6BF',
        bgDark: '#72756F',
        inkColor: '#21221F',
      };
  }
}

interface CandidateEmotion {
  id: string;
  familyId: string;
  label: string;
  nuanceLabel: string | null;
  kind: Step1SelectionKind | 'unnamed';
  intensity5: Step1IntensityLevel;
  hasExplicitCapDo: boolean;
  rawIntensity10: number;
  timestamp: number;
  orderIndex: number;
}

function buildCandidatesFromEntry(entry: EmotionCheckInEntry): CandidateEmotion[] {
  const rawIntensity10 =
    typeof entry.intensity === 'number' && Number.isFinite(entry.intensity)
      ? Math.max(0, Math.min(10, Math.round(entry.intensity)))
      : 5;
  const fallback5 = mapIntensity10To5(rawIntensity10);
  const candidates: CandidateEmotion[] = [];

  if (Array.isArray(entry.step1Selections) && entry.step1Selections.length > 0) {
    entry.step1Selections.forEach((sel, index) => {
      const cleanId = sel.id.trim();
      if (!cleanId) return;
      const isPractice = sel.loai === 'trangthai' || isPracticeStateId(cleanId);
      const isUnnamed = cleanId === UNNAMED_EMOTION.id;
      const familyId = isUnnamed
        ? UNNAMED_EMOTION.id
        : isPractice
          ? cleanId
          : getEmotionFamilyId(cleanId) ?? cleanId;
      const familyLabel = isUnnamed
        ? 'Chưa gọi tên'
        : isPractice
          ? getPracticeStateInfo(cleanId)?.label ?? sel.ten
          : getEmotionFamilyById(familyId)?.label ?? sel.ten;

      const hasExplicitCapDo = sel.capDo !== null && sel.capDo !== undefined;
      const intensity5: Step1IntensityLevel = hasExplicitCapDo ? sel.capDo! : fallback5;

      candidates.push({
        id: cleanId,
        familyId,
        label: familyLabel,
        nuanceLabel: sel.sacThai && sel.sacThai !== familyLabel ? sel.sacThai : null,
        kind: isUnnamed ? 'unnamed' : isPractice ? 'trangthai' : 'camxuc',
        intensity5,
        hasExplicitCapDo,
        rawIntensity10,
        timestamp: entry.timestamp,
        orderIndex: index,
      });
    });

    if (candidates.length > 0) {
      return candidates;
    }
  }

  // Legacy format fallback (`emotions` + `practice`)
  const mainIds = Array.isArray(entry.emotions) ? entry.emotions : [];
  mainIds.forEach((rawId, index) => {
    const cleanId = rawId.trim();
    if (!cleanId) return;
    const isUnnamed = cleanId === UNNAMED_EMOTION.id;
    const isPractice = isPracticeStateId(cleanId);
    const familyId = isUnnamed
      ? UNNAMED_EMOTION.id
      : isPractice
        ? cleanId
        : getEmotionFamilyId(cleanId) ?? cleanId;
    const familyLabel = isUnnamed
      ? 'Chưa gọi tên'
      : isPractice
        ? getPracticeStateInfo(cleanId)?.label ?? getEmotionLabel(cleanId)
        : getEmotionFamilyById(familyId)?.label ?? getEmotionLabel(cleanId);
    const specificLabel = !isUnnamed && !isPractice ? getEmotionLabel(cleanId) : null;

    candidates.push({
      id: cleanId,
      familyId,
      label: familyLabel,
      nuanceLabel: specificLabel && specificLabel !== familyLabel ? specificLabel : null,
      kind: isUnnamed ? 'unnamed' : isPractice ? 'trangthai' : 'camxuc',
      intensity5: fallback5,
      hasExplicitCapDo: false,
      rawIntensity10,
      timestamp: entry.timestamp,
      orderIndex: index,
    });
  });

  if (Array.isArray(entry.practice)) {
    entry.practice.forEach((p, idx) => {
      const cleanId = p.id?.trim();
      if (!cleanId) return;
      const hasExplicitCapDo = p.capDo !== null && p.capDo !== undefined;
      const intensity5: Step1IntensityLevel = hasExplicitCapDo ? p.capDo! : fallback5;
      candidates.push({
        id: cleanId,
        familyId: cleanId,
        label: getPracticeStateInfo(cleanId)?.label ?? cleanId,
        nuanceLabel: null,
        kind: 'trangthai',
        intensity5,
        hasExplicitCapDo,
        rawIntensity10,
        timestamp: entry.timestamp,
        orderIndex: mainIds.length + idx,
      });
    });
  }

  if (candidates.length === 0 && entry.chuaGoiTen) {
    candidates.push({
      id: UNNAMED_EMOTION.id,
      familyId: UNNAMED_EMOTION.id,
      label: 'Chưa gọi tên',
      nuanceLabel: null,
      kind: 'unnamed',
      intensity5: fallback5,
      hasExplicitCapDo: false,
      rawIntensity10,
      timestamp: entry.timestamp,
      orderIndex: 0,
    });
  }

  return candidates;
}

function compareCandidates(a: CandidateEmotion, b: CandidateEmotion): number {
  // 1. Highest 1-5 intensity wins
  if (a.intensity5 !== b.intensity5) return b.intensity5 - a.intensity5;
  // 2. Highest overall 0-10 check-in intensity breaks ties
  if (a.rawIntensity10 !== b.rawIntensity10) return b.rawIntensity10 - a.rawIntensity10;
  // 3. Explicit per-emotion intensity beats inferred
  if (a.hasExplicitCapDo !== b.hasExplicitCapDo) return a.hasExplicitCapDo ? -1 : 1;
  // 4. Named emotion/state beats 'unnamed'
  const aNamed = a.kind !== 'unnamed' ? 1 : 0;
  const bNamed = b.kind !== 'unnamed' ? 1 : 0;
  if (aNamed !== bNamed) return bNamed - aNamed;
  // 5. Emotion family beats practice state on exact tie
  const aKindRank = a.kind === 'camxuc' ? 2 : a.kind === 'trangthai' ? 1 : 0;
  const bKindRank = b.kind === 'camxuc' ? 2 : b.kind === 'trangthai' ? 1 : 0;
  if (aKindRank !== bKindRank) return bKindRank - aKindRank;
  // 6. Newer check-in beats older check-in
  if (a.timestamp !== b.timestamp) return b.timestamp - a.timestamp;
  // 7. Earlier selection order in the same entry
  return a.orderIndex - b.orderIndex;
}

export function resolveDominantEmotionForEntries(
  entries: EmotionCheckInEntry[]
): Omit<ResolvedDayEmotion, 'dateKey'> | null {
  if (entries.length === 0) return null;

  const allCandidates = entries.flatMap(buildCandidatesFromEntry);
  if (allCandidates.length === 0) return null;

  const sorted = [...allCandidates].sort(compareCandidates);
  const top = sorted[0];

  return {
    id: top.id,
    familyId: top.familyId,
    label: top.label,
    nuanceLabel: top.nuanceLabel,
    kind: top.kind,
    intensity5: top.intensity5,
    intensityLabel: getStep1IntensityLabel(top.intensity5) ?? 'Vừa',
    entryCount: entries.length,
    selectionCount: allCandidates.length,
    visual: resolveMoodVisual(top.familyId, top.intensity5),
  };
}

export function groupCheckInsByDay(
  entries: EmotionCheckInEntry[]
): Map<string, ResolvedDayEmotion> {
  const byDate = new Map<string, EmotionCheckInEntry[]>();
  for (const entry of entries) {
    const key = getLocalDateKey(entry.timestamp);
    const list = byDate.get(key);
    if (list) {
      list.push(entry);
    } else {
      byDate.set(key, [entry]);
    }
  }

  const resolved = new Map<string, ResolvedDayEmotion>();
  for (const [dateKey, dayEntries] of byDate.entries()) {
    const dominant = resolveDominantEmotionForEntries(dayEntries);
    if (dominant) {
      resolved.set(dateKey, {
        dateKey,
        ...dominant,
      });
    }
  }
  return resolved;
}

/**
 * Thứ tự Monday-first (0 = T2 ... 6 = CN)
 */
export function getMondayFirstWeekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function getWeekDays(anchorDate: Date): CalendarWeekDay[] {
  const start = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate() - getMondayFirstWeekdayIndex(anchorDate)
  );
  const anchorMonth = anchorDate.getMonth();
  const days: CalendarWeekDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    days.push({
      date: d,
      dateKey: getLocalDateKey(d),
      dayNumber: d.getDate(),
      isCurrentMonth: d.getMonth() === anchorMonth,
    });
  }
  return days;
}

export function getMonthCalendarGrid(year: number, monthIndex: number): CalendarMonthCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const leadingBlanks = getMondayFirstWeekdayIndex(firstDay);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: CalendarMonthCell[] = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, monthIndex, day);
    cells.push({
      date,
      dateKey: getLocalDateKey(date),
      dayNumber: day,
    });
  }
  return cells;
}

export function formatMonthYearVi(date: Date): string {
  return `Tháng ${date.getMonth() + 1}, ${date.getFullYear()}`;
}

export function formatWeekRangeVi(days: CalendarWeekDay[]): string {
  if (days.length === 0) return '';
  const first = days[0].date;
  const last = days[days.length - 1].date;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (first.getFullYear() === last.getFullYear()) {
    return `${pad(first.getDate())}.${pad(first.getMonth() + 1)} – ${pad(last.getDate())}.${pad(last.getMonth() + 1)}.${last.getFullYear()}`;
  }
  return `${pad(first.getDate())}.${pad(first.getMonth() + 1)}.${first.getFullYear()} – ${pad(last.getDate())}.${pad(last.getMonth() + 1)}.${last.getFullYear()}`;
}

export function formatFullDateVi(date: Date): string {
  const weekday = VIETNAMESE_SHORT_WEEKDAYS[date.getDay()] ?? '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${weekday}, ${day}/${month}`;
}
