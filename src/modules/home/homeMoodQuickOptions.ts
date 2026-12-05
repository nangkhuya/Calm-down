import type { EmotionCheckInEntry } from '../../types/selfCare.ts';
import { getEmotionFamilyId } from '../self-care/emotionCatalog.ts';
import { getHomeLocalDateKey } from './homeHelpers.ts';

export type QuickMoodId = 'heavy' | 'low' | 'neutral' | 'calm' | 'bright';

export interface QuickMoodOption {
  id: QuickMoodId;
  label: string;
  emotionId: string;
  intensity: number;
  feedback: string;
}

export const QUICK_MOOD_OPTIONS: readonly QuickMoodOption[] = [
  {
    id: 'heavy',
    label: 'Nặng lòng',
    emotionId: 'buon',
    intensity: 7,
    feedback: 'Đang hơi nặng lòng — nhẹ nhàng với mình nhé.',
  },
  {
    id: 'low',
    label: 'Mệt mỏi',
    emotionId: 'met_moi',
    intensity: 6,
    feedback: 'Thân hoặc tâm đang xin một nhịp nghỉ chậm lại.',
  },
  {
    id: 'neutral',
    label: 'Lưng chừng',
    emotionId: 'boi_roi',
    intensity: 4,
    feedback: 'Mọi thứ đang ở mức lưng chừng, tạm ổn.',
  },
  {
    id: 'calm',
    label: 'Bình ổn',
    emotionId: 'binh_yen',
    intensity: 7,
    feedback: 'Lòng đang lắng dịu và có điểm tựa bình ổn.',
  },
  {
    id: 'bright',
    label: 'An lành',
    emotionId: 'vui',
    intensity: 9,
    feedback: 'Thật nhẹ nhõm, tươi sáng và an lành.',
  },
] as const;

const FAMILY_TO_QUICK_MOOD: Record<string, QuickMoodId> = {
  buon: 'heavy',
  co_don: 'heavy',
  chan_nan: 'heavy',
  trong_rong: 'heavy',
  so_hai: 'heavy',
  gian: 'heavy',
  xau_ho: 'heavy',
  met_moi: 'low',
  lo_lang: 'low',
  cang_thang: 'low',
  boi_roi: 'neutral',
  binh_yen: 'calm',
  nhe_nhom: 'calm',
  thuong_cam: 'calm',
  vui: 'bright',
  biet_on: 'bright',
  hy_vong: 'bright',
};

export function getQuickMoodById(id: QuickMoodId): QuickMoodOption {
  return QUICK_MOOD_OPTIONS.find((item) => item.id === id) ?? QUICK_MOOD_OPTIONS[3];
}

/**
 * Suy ra mức tâm trạng tương ứng với lần check-in gần nhất trong hôm nay.
 * Nếu chưa có check-in nào trong ngày hôm nay thì trả về null.
 */
export function inferTodayQuickMood(
  latestEntry: EmotionCheckInEntry | null | undefined,
  now: Date = new Date()
): QuickMoodId | null {
  if (!latestEntry) return null;
  const entryDateKey = getHomeLocalDateKey(new Date(latestEntry.timestamp));
  if (entryDateKey !== getHomeLocalDateKey(now)) {
    return null;
  }

  for (const rawId of latestEntry.emotions) {
    const familyId = getEmotionFamilyId(rawId) ?? rawId;
    const mapped = FAMILY_TO_QUICK_MOOD[familyId];
    if (mapped) {
      return mapped;
    }
  }

  if (latestEntry.intensity >= 8) return 'bright';
  if (latestEntry.intensity >= 6) return 'calm';
  if (latestEntry.intensity >= 4) return 'neutral';
  return 'low';
}
