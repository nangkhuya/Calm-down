import type {
  CheckInMode,
  PracticeStateSelection,
  Step1IntensityLevel,
  Step1ResultPayload,
  Step1SelectionItem,
} from '../../types/selfCare.ts';
import {
  EMOTION_FAMILIES,
  EXCLUSIVE_BODY_SENSATION_ID,
  getBodySensationLabel,
  getEmotionFamilyById,
  getEmotionFamilyId,
  getEmotionLabel,
  getPracticeStateInfo,
  getStep1IntensityLabel,
  PRACTICE_STATES,
  UNNAMED_EMOTION,
} from './emotionCatalog.ts';

export const STEP1_MAX_SELECTIONS = 3;
export const STEP1_MAX_BODY_SENSATIONS = 3;
export const STEP1_DRAFT_STORAGE_KEY = 'an_tam_checkin_step1_draft_v1';

export interface DeckQueueState {
  remainingIds: string[];
  passedIds: string[];
}

export interface Step1DraftState {
  chuaGoiTen: boolean;
  danhSach: Step1SelectionItem[];
  bodySensationIds: string[];
  cachedBodySensationIds: string[];
  emotionQueue: DeckQueueState;
  practiceQueue: DeckQueueState;
  practitionerTab: 'camxuc' | 'trangthai';
}

export const ALL_EMOTION_IDS: readonly string[] = EMOTION_FAMILIES.map((f) => f.id);
export const ALL_PRACTICE_IDS: readonly string[] = PRACTICE_STATES.map((p) => p.id);

export function buildInitialQueue(
  allIds: readonly string[],
  selectedIds: readonly string[] = []
): DeckQueueState {
  const selectedSet = new Set(selectedIds);
  return {
    remainingIds: allIds.filter((id) => !selectedSet.has(id)),
    passedIds: [],
  };
}

export function createInitialStep1Draft(
  prefillEmotions: readonly string[] = [],
  prefillPracticeIds: readonly string[] = [],
  prefillBodySensations: readonly string[] = []
): Step1DraftState {
  const hasUnnamed = prefillEmotions.includes(UNNAMED_EMOTION.id);
  const danhSach: Step1SelectionItem[] = [];

  if (!hasUnnamed) {
    for (const rawId of prefillEmotions) {
      if (danhSach.length >= STEP1_MAX_SELECTIONS) break;
      const familyId = getEmotionFamilyId(rawId);
      if (!familyId) continue;
      if (danhSach.some((item) => item.loai === 'camxuc' && item.id === familyId)) continue;
      const family = getEmotionFamilyById(familyId);
      if (!family) continue;
      const isNuance = familyId !== rawId;
      const nuance = isNuance ? family.nuances.find((n) => n.id === rawId) : undefined;
      danhSach.push({
        loai: 'camxuc',
        id: family.id,
        ten: family.label,
        sacThai: nuance ? nuance.label : null,
        sacThaiId: nuance ? nuance.id : null,
        capDo: null,
      });
    }

    for (const pId of prefillPracticeIds) {
      if (danhSach.length >= STEP1_MAX_SELECTIONS) break;
      if (danhSach.some((item) => item.loai === 'trangthai' && item.id === pId)) continue;
      const info = getPracticeStateInfo(pId);
      if (!info) continue;
      danhSach.push({
        loai: 'trangthai',
        id: info.id,
        ten: info.label,
        sacThai: null,
        sacThaiId: null,
        capDo: null,
      });
    }
  }

  const selectedEmotionIds = danhSach.filter((d) => d.loai === 'camxuc').map((d) => d.id);
  const selectedPracticeIds = danhSach.filter((d) => d.loai === 'trangthai').map((d) => d.id);
  const cleanBody = Array.from(new Set(prefillBodySensations)).slice(0, STEP1_MAX_BODY_SENSATIONS);

  return {
    chuaGoiTen: hasUnnamed,
    danhSach,
    bodySensationIds: hasUnnamed ? cleanBody : [],
    cachedBodySensationIds: cleanBody,
    emotionQueue: buildInitialQueue(ALL_EMOTION_IDS, selectedEmotionIds),
    practiceQueue: buildInitialQueue(ALL_PRACTICE_IDS, selectedPracticeIds),
    practitionerTab: 'camxuc',
  };
}

export function swipeLeftInDeck(queue: DeckQueueState, cardId?: string): DeckQueueState {
  if (queue.remainingIds.length === 0) return queue;
  const targetId = cardId ?? queue.remainingIds[0];
  if (!queue.remainingIds.includes(targetId)) return queue;
  return {
    remainingIds: queue.remainingIds.filter((id) => id !== targetId),
    passedIds: [...queue.passedIds.filter((id) => id !== targetId), targetId],
  };
}

export function loopPassedBackToDeck(
  queue: DeckQueueState,
  allIds: readonly string[],
  selectedIds: readonly string[]
): DeckQueueState {
  if (queue.passedIds.length > 0) {
    const selectedSet = new Set(selectedIds);
    return {
      remainingIds: queue.passedIds.filter((id) => !selectedSet.has(id)),
      passedIds: [],
    };
  }
  return buildInitialQueue(allIds, selectedIds);
}

function removeFromQueue(queue: DeckQueueState, cardId: string): DeckQueueState {
  return {
    remainingIds: queue.remainingIds.filter((id) => id !== cardId),
    passedIds: queue.passedIds.filter((id) => id !== cardId),
  };
}

function returnToQueue(queue: DeckQueueState, cardId: string): DeckQueueState {
  if (queue.remainingIds.includes(cardId)) return queue;
  return {
    remainingIds: [...queue.remainingIds, cardId],
    passedIds: queue.passedIds.filter((id) => id !== cardId),
  };
}

export function upsertSelectionItem(
  danhSach: readonly Step1SelectionItem[],
  emotionQueue: DeckQueueState,
  practiceQueue: DeckQueueState,
  item: Step1SelectionItem
): {
  ok: boolean;
  reason?: 'limit';
  nextDanhSach: Step1SelectionItem[];
  nextEmotionQueue: DeckQueueState;
  nextPracticeQueue: DeckQueueState;
} {
  const existingIndex = danhSach.findIndex(
    (entry) => entry.loai === item.loai && entry.id === item.id
  );

  if (existingIndex >= 0) {
    const nextDanhSach = danhSach.map((entry, idx) => (idx === existingIndex ? item : entry));
    return {
      ok: true,
      nextDanhSach,
      nextEmotionQueue: emotionQueue,
      nextPracticeQueue: practiceQueue,
    };
  }

  if (danhSach.length >= STEP1_MAX_SELECTIONS) {
    return {
      ok: false,
      reason: 'limit',
      nextDanhSach: [...danhSach],
      nextEmotionQueue: emotionQueue,
      nextPracticeQueue: practiceQueue,
    };
  }

  return {
    ok: true,
    nextDanhSach: [...danhSach, item],
    nextEmotionQueue:
      item.loai === 'camxuc' ? removeFromQueue(emotionQueue, item.id) : emotionQueue,
    nextPracticeQueue:
      item.loai === 'trangthai' ? removeFromQueue(practiceQueue, item.id) : practiceQueue,
  };
}

export function removeSelectionFromTray(
  danhSach: readonly Step1SelectionItem[],
  emotionQueue: DeckQueueState,
  practiceQueue: DeckQueueState,
  target: Pick<Step1SelectionItem, 'loai' | 'id'>
): {
  nextDanhSach: Step1SelectionItem[];
  nextEmotionQueue: DeckQueueState;
  nextPracticeQueue: DeckQueueState;
} {
  const nextDanhSach = danhSach.filter(
    (entry) => !(entry.loai === target.loai && entry.id === target.id)
  );
  return {
    nextDanhSach,
    nextEmotionQueue:
      target.loai === 'camxuc' ? returnToQueue(emotionQueue, target.id) : emotionQueue,
    nextPracticeQueue:
      target.loai === 'trangthai' ? returnToQueue(practiceQueue, target.id) : practiceQueue,
  };
}

export function toggleBodySensationExclusive(
  currentIds: readonly string[],
  toggledId: string
): {
  ok: boolean;
  reason?: 'limit';
  nextIds: string[];
} {
  if (currentIds.includes(toggledId)) {
    return {
      ok: true,
      nextIds: currentIds.filter((id) => id !== toggledId),
    };
  }

  if (toggledId === EXCLUSIVE_BODY_SENSATION_ID) {
    return {
      ok: true,
      nextIds: [EXCLUSIVE_BODY_SENSATION_ID],
    };
  }

  const withoutExclusive = currentIds.filter((id) => id !== EXCLUSIVE_BODY_SENSATION_ID);
  if (withoutExclusive.length >= STEP1_MAX_BODY_SENSATIONS) {
    return {
      ok: false,
      reason: 'limit',
      nextIds: [...currentIds],
    };
  }

  return {
    ok: true,
    nextIds: [...withoutExclusive, toggledId],
  };
}

export function getHiddenSelectionsForMode(
  danhSach: readonly Step1SelectionItem[],
  mode: CheckInMode
): Step1SelectionItem[] {
  if (mode === 'practitioner') return [];
  return danhSach.filter((item) => item.loai === 'trangthai');
}

export function formatStep1ChipText(item: Step1SelectionItem): string {
  const parts: string[] = [item.ten];
  if (item.sacThai) parts.push(item.sacThai);
  const levelLabel = getStep1IntensityLabel(item.capDo);
  if (levelLabel) parts.push(levelLabel);
  return parts.join(' · ');
}

export function formatSelectionAnnouncement(item: Step1SelectionItem, count: number): string {
  const parts = [`Đã chọn ${item.ten}`];
  if (item.sacThai) parts.push(`sắc thái ${item.sacThai}`);
  const levelLabel = getStep1IntensityLabel(item.capDo);
  if (levelLabel) parts.push(`cấp độ ${levelLabel}`);
  return `${parts.join(', ')} (${count}/${STEP1_MAX_SELECTIONS})`;
}

export function buildStep1ResultPayload(
  chuaGoiTen: boolean,
  danhSach: readonly Step1SelectionItem[],
  bodySensationIds: readonly string[]
): Step1ResultPayload {
  if (chuaGoiTen) {
    return {
      chuaGoiTen: true,
      danhSach: [],
      camGiacCoThe: bodySensationIds
        .slice(0, STEP1_MAX_BODY_SENSATIONS)
        .map(getBodySensationLabel),
    };
  }

  return {
    chuaGoiTen: false,
    danhSach: danhSach.slice(0, STEP1_MAX_SELECTIONS),
    camGiacCoThe: [],
  };
}

export function buildLegacyArraysFromStep1(
  chuaGoiTen: boolean,
  danhSach: readonly Step1SelectionItem[],
  bodySensationIds: readonly string[]
): {
  emotions: string[];
  practice: PracticeStateSelection[];
  bodySensations: string[];
} {
  if (chuaGoiTen) {
    return {
      emotions: [UNNAMED_EMOTION.id],
      practice: [],
      bodySensations: bodySensationIds.slice(0, STEP1_MAX_BODY_SENSATIONS),
    };
  }

  const emotions = danhSach
    .filter((item) => item.loai === 'camxuc')
    .map((item) => item.sacThaiId || item.id);

  const practice: PracticeStateSelection[] = danhSach
    .filter((item) => item.loai === 'trangthai')
    .map((item) => ({
      id: item.id,
      group: 'practice',
      capDo: item.capDo ?? undefined,
    }));

  return {
    emotions,
    practice,
    bodySensations: [],
  };
}

export function createSelectionItemFromDeck(
  kind: 'camxuc' | 'trangthai',
  id: string,
  mode: CheckInMode,
  sacThaiId: string | null = null,
  capDo?: Step1IntensityLevel | null
): Step1SelectionItem | null {
  const defaultCapDo: Step1IntensityLevel | null =
    mode === 'simple' ? null : capDo !== undefined ? capDo : 3;

  if (kind === 'camxuc') {
    const family = getEmotionFamilyById(id);
    if (!family) return null;
    const nuance =
      mode !== 'simple' && sacThaiId
        ? family.nuances.find((n) => n.id === sacThaiId)
        : undefined;
    return {
      loai: 'camxuc',
      id: family.id,
      ten: family.label,
      sacThai: nuance ? nuance.label : null,
      sacThaiId: nuance ? nuance.id : null,
      capDo: defaultCapDo,
    };
  }

  const state = getPracticeStateInfo(id);
  if (!state) return null;
  return {
    loai: 'trangthai',
    id: state.id,
    ten: state.label,
    sacThai: null,
    sacThaiId: null,
    capDo: defaultCapDo,
  };
}

function sanitizeQueue(raw: unknown, allIds: readonly string[], selectedIds: readonly string[]): DeckQueueState {
  const validSet = new Set(allIds);
  const selectedSet = new Set(selectedIds);
  if (!raw || typeof raw !== 'object') {
    return buildInitialQueue(allIds, selectedIds);
  }
  const obj = raw as Partial<DeckQueueState>;
  const remaining = Array.isArray(obj.remainingIds)
    ? Array.from(
        new Set(
          obj.remainingIds.filter(
            (id): id is string =>
              typeof id === 'string' && validSet.has(id) && !selectedSet.has(id)
          )
        )
      )
    : [];
  const passed = Array.isArray(obj.passedIds)
    ? Array.from(
        new Set(
          obj.passedIds.filter(
            (id): id is string =>
              typeof id === 'string' &&
              validSet.has(id) &&
              !selectedSet.has(id) &&
              !remaining.includes(id)
          )
        )
      )
    : [];

  // Ensure any new/missing IDs not in remaining, passed, or selected are included
  const seen = new Set([...remaining, ...passed, ...selectedIds]);
  for (const id of allIds) {
    if (!seen.has(id)) {
      remaining.push(id);
    }
  }

  return { remainingIds: remaining, passedIds: passed };
}

export function loadStep1Draft(): Step1DraftState | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(STEP1_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Step1DraftState>;
    if (!parsed || typeof parsed !== 'object') return null;

    const chuaGoiTen = Boolean(parsed.chuaGoiTen);
    const danhSach: Step1SelectionItem[] = [];
    if (!chuaGoiTen && Array.isArray(parsed.danhSach)) {
      for (const item of parsed.danhSach) {
        if (!item || typeof item !== 'object') continue;
        if (
          (item.loai === 'camxuc' || item.loai === 'trangthai') &&
          typeof item.id === 'string' &&
          typeof item.ten === 'string'
        ) {
          const validCapDo =
            item.capDo === 1 ||
            item.capDo === 2 ||
            item.capDo === 3 ||
            item.capDo === 4 ||
            item.capDo === 5
              ? item.capDo
              : null;
          danhSach.push({
            loai: item.loai,
            id: item.id,
            ten: getEmotionLabel(item.id) || item.ten,
            sacThai: typeof item.sacThai === 'string' ? item.sacThai : null,
            sacThaiId: typeof item.sacThaiId === 'string' ? item.sacThaiId : null,
            capDo: validCapDo,
          });
        }
        if (danhSach.length >= STEP1_MAX_SELECTIONS) break;
      }
    }

    const bodySensationIds = Array.isArray(parsed.bodySensationIds)
      ? Array.from(
          new Set(
            parsed.bodySensationIds.filter((id): id is string => typeof id === 'string')
          )
        ).slice(0, STEP1_MAX_BODY_SENSATIONS)
      : [];

    const cachedBodySensationIds = Array.isArray(parsed.cachedBodySensationIds)
      ? Array.from(
          new Set(
            parsed.cachedBodySensationIds.filter((id): id is string => typeof id === 'string')
          )
        ).slice(0, STEP1_MAX_BODY_SENSATIONS)
      : bodySensationIds;

    const selectedEmotionIds = danhSach.filter((d) => d.loai === 'camxuc').map((d) => d.id);
    const selectedPracticeIds = danhSach.filter((d) => d.loai === 'trangthai').map((d) => d.id);

    return {
      chuaGoiTen,
      danhSach,
      bodySensationIds: chuaGoiTen ? bodySensationIds : [],
      cachedBodySensationIds,
      emotionQueue: sanitizeQueue(parsed.emotionQueue, ALL_EMOTION_IDS, selectedEmotionIds),
      practiceQueue: sanitizeQueue(parsed.practiceQueue, ALL_PRACTICE_IDS, selectedPracticeIds),
      practitionerTab: parsed.practitionerTab === 'trangthai' ? 'trangthai' : 'camxuc',
    };
  } catch {
    return null;
  }
}

export function saveStep1Draft(draft: Step1DraftState): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(STEP1_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage write errors
  }
}

export function clearStep1Draft(): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.removeItem(STEP1_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage delete errors
  }
}
