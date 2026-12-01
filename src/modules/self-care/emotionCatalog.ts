import type {
  BodySensationDefinition,
  CheckInMode,
  EmotionCheckInEntry,
  EmotionFamilyDefinition,
  PracticeStateDefinition,
  PracticeStateSelection,
  Step1IntensityLevel,
  Step1SelectionItem,
  UnderneathSelection,
  VedanaDefinition,
  VedanaId,
} from '../../types/selfCare.ts';

export const CHECKIN_MODE_STORAGE_KEY = 'an_tam_checkin_mode_v1';

export const CHECKIN_MODES: ReadonlyArray<{
  id: CheckInMode;
  label: string;
  description: string;
}> = [
  {
    id: 'simple',
    label: 'Giản dị',
    description: '17 thẻ cảm xúc gốc, gọn và nhanh trong 30 giây.',
  },
  {
    id: 'nuanced',
    label: 'Tinh tế',
    description: 'Thêm sắc thái chi tiết, cảm giác nơi thân và lớp cảm xúc bên dưới.',
  },
  {
    id: 'practitioner',
    label: 'Hành giả',
    description: 'Gồm chế độ Tinh tế, thêm trạng thái trong tu tập và cảm thọ chung.',
  },
];

export const UNNAMED_EMOTION = {
  id: 'unnamed',
  label: 'Chưa gọi tên được',
  hint: 'Thử mô tả bằng cơ thể: bạn thấy gì ở ngực, bụng, vai, đầu?',
} as const;

export const EXCLUSIVE_BODY_SENSATION_ID = 'khong-cam-nhan';

export const STEP1_INTENSITY_LEVELS: ReadonlyArray<{
  value: Step1IntensityLevel;
  label: string;
}> = [
  { value: 1, label: 'Thoảng qua' },
  { value: 2, label: 'Nhẹ' },
  { value: 3, label: 'Vừa' },
  { value: 4, label: 'Rõ' },
  { value: 5, label: 'Mạnh' },
];

export function getStep1IntensityLabel(
  level: Step1IntensityLevel | null | undefined
): string | null {
  if (!level) return null;
  return STEP1_INTENSITY_LEVELS.find((l) => l.value === level)?.label ?? null;
}

/**
 * 17 thẻ cảm xúc gốc (giữ nguyên toàn bộ 13 ID cũ để tương thích ngược) kèm sắc thái tầng 2.
 * Chế độ Giản dị và Tinh tế không dùng từ Hán-Việt.
 */
export const EMOTION_FAMILIES: EmotionFamilyDefinition[] = [
  {
    id: 'binh_yen',
    label: 'Bình yên',
    iconName: 'Sun',
    tone: 'gentle',
    gloss: 'Lòng lắng dịu, êm ả trong khoảnh khắc này.',
    nuances: [
      { id: 'an_on', familyId: 'binh_yen', label: 'An ổn', gloss: 'Thấy yên tâm, không bị xáo động.' },
      { id: 'lang_diu', familyId: 'binh_yen', label: 'Lắng dịu', gloss: 'Những gợn sóng trong lòng đang chậm lại.' },
      { id: 'vung_chai', familyId: 'binh_yen', label: 'Vững chãi', gloss: 'Có điểm tựa bên trong, không dễ lung lay.' },
    ],
  },
  {
    id: 'vui',
    label: 'Vui',
    iconName: 'Smile',
    tone: 'gentle',
    gloss: 'Có nét tươi sáng, phấn chấn nhẹ trong lòng.',
    nuances: [
      { id: 'vui_nhe', familyId: 'vui', label: 'Vui nhẹ', gloss: 'Niềm vui êm ái, không quá ồn ào.' },
      { id: 'hao_hung', familyId: 'vui', label: 'Háo hức', gloss: 'Có hứng khởi và muốn bước vào điều sắp tới.' },
      { id: 'hai_long', familyId: 'vui', label: 'Hài lòng', gloss: 'Thấy vừa ý với điều đang diễn ra.' },
    ],
  },
  {
    id: 'biet_on',
    label: 'Biết ơn',
    iconName: 'Heart',
    tone: 'gentle',
    gloss: 'Thấy trân trọng một điều nhỏ hay một người nào đó.',
    nuances: [
      { id: 'tran_trong', familyId: 'biet_on', label: 'Trân trọng', gloss: 'Nhìn thấy giá trị của điều mình đang có.' },
      { id: 'am_ap', familyId: 'biet_on', label: 'Ấm áp', gloss: 'Lòng mềm lại vì nhận được sự tử tế.' },
      { id: 'cam_kich', familyId: 'biet_on', label: 'Cảm kích', gloss: 'Muốn nói lời cảm ơn với ai đó hoặc cuộc sống.' },
    ],
  },
  {
    id: 'hy_vong',
    label: 'Hy vọng',
    iconName: 'Sunrise',
    tone: 'gentle',
    gloss: 'Cảm thấy có một tia sáng nhỏ cho điều phía trước.',
    nuances: [
      { id: 'tin_tuong', familyId: 'hy_vong', label: 'Tin tưởng', gloss: 'Có niềm tin rằng mọi chuyện sẽ dần sáng rõ.' },
      { id: 'mong_doi', familyId: 'hy_vong', label: 'Mong đợi', gloss: 'Chờ đón một điều tốt lành phía trước.' },
      { id: 'co_huong_mo', familyId: 'hy_vong', label: 'Thấy hướng mở', gloss: 'Nhận ra vẫn còn lối đi khác.' },
    ],
  },
  {
    id: 'nhe_nhom',
    label: 'Nhẹ nhõm',
    iconName: 'Feather',
    tone: 'gentle',
    gloss: 'Một gánh nặng vừa được đặt xuống bớt.',
    nuances: [
      { id: 'tho_phao', familyId: 'nhe_nhom', label: 'Thở phào', gloss: 'Vừa đi qua một điều từng khiến mình lo.' },
      { id: 'tha_long', familyId: 'nhe_nhom', label: 'Thả lỏng', gloss: 'Cơ thể và đầu óc bớt phải gồng giữ.' },
      { id: 'bot_nang', familyId: 'nhe_nhom', label: 'Bớt nặng', gloss: 'Cảm giác nhẹ hơn trước dù mọi việc chưa hết hẳn.' },
    ],
  },
  {
    id: 'thuong_cam',
    label: 'Thương cảm',
    iconName: 'Heart',
    tone: 'gentle',
    gloss: 'Lòng mềm lại, có sự dịu dàng với mình hoặc người khác.',
    nuances: [
      { id: 'diu_dang', familyId: 'thuong_cam', label: 'Dịu dàng', gloss: 'Biết đối xử nhẹ tay với chính mình lúc này.' },
      { id: 'xot_xa', familyId: 'thuong_cam', label: 'Xót xa', gloss: 'Thấy thương khi chứng kiến nỗi khổ của mình hay người.' },
      { id: 'dong_cam', familyId: 'thuong_cam', label: 'Đồng cảm', gloss: 'Hiểu và chạm được vào nỗi niềm của người khác.' },
    ],
  },
  {
    id: 'lo_lang',
    label: 'Lo lắng',
    iconName: 'Wind',
    tone: 'activated',
    gloss: 'Tâm trí hay nghĩ tới điều chưa tới hoặc sợ trục trặc.',
    nuances: [
      { id: 'bat_an', familyId: 'lo_lang', label: 'Bất an', gloss: 'Thấy chưa yên lòng dù chưa rõ chuyện gì.' },
      { id: 'hoi_hop', familyId: 'lo_lang', label: 'Hồi hộp', gloss: 'Tim đập nhanh trước một việc sắp diễn ra.' },
      { id: 'lo_xa', familyId: 'lo_lang', label: 'Lo xa', gloss: 'Suy nghĩ cứ chạy về các khả năng xấu.' },
    ],
  },
  {
    id: 'cang_thang',
    label: 'Căng thẳng',
    iconName: 'Waves',
    tone: 'activated',
    gloss: 'Đầu óc hoặc cơ thể đang gồng lên vì áp lực.',
    nuances: [
      { id: 'ap_luc', familyId: 'cang_thang', label: 'Áp lực', gloss: 'Cảm thấy có nhiều việc đè lên cùng lúc.' },
      { id: 'qua_tai', familyId: 'cang_thang', label: 'Quá tải', gloss: 'Thấy sức mình sắp chạm giới hạn chịu đựng.' },
      { id: 'cang_cung', familyId: 'cang_thang', label: 'Căng cứng', gloss: 'Thân thể gồng lên, khó thả lỏng.' },
    ],
  },
  {
    id: 'so_hai',
    label: 'Sợ hãi',
    iconName: 'Wind',
    tone: 'activated',
    gloss: 'Cảm giác dè chừng mạnh, muốn co mình lại hoặc né tránh.',
    nuances: [
      { id: 'e_ngai', familyId: 'so_hai', label: 'E ngại', gloss: 'Chùn bước vì sợ gặp tổn thương hoặc thất bại.' },
      { id: 'hoang_hot', familyId: 'so_hai', label: 'Hoảng hốt', gloss: 'Giật mình, tim thắt lại trước điều bất ngờ.' },
      { id: 'bat_luc', familyId: 'so_hai', label: 'Bất lực', gloss: 'Thấy mình nhỏ bé trước tình huống đang có.' },
    ],
  },
  {
    id: 'buon',
    label: 'Buồn',
    iconName: 'CloudRain',
    tone: 'heavy',
    gloss: 'Lòng chùng xuống, có cảm giác mất mát hoặc thiếu vắng.',
    nuances: [
      { id: 'chua_xot', familyId: 'buon', label: 'Chua xót', gloss: 'Nghẹn nhẹ ở ngực khi nhớ tới một điều đã qua.' },
      { id: 'nho_nhung', familyId: 'buon', label: 'Nhớ nhung', gloss: 'Thiếu vắng một người, một nơi hay một thời gian.' },
      { id: 'tram_lang', familyId: 'buon', label: 'Trầm lắng', gloss: 'Ít muốn nói, chỉ muốn ngồi yên một chút.' },
    ],
  },
  {
    id: 'co_don',
    label: 'Cô đơn',
    iconName: 'Moon',
    tone: 'heavy',
    gloss: 'Cảm giác lạc lõng, thiếu sự kết nối hoặc khó được hiểu.',
    nuances: [
      { id: 'lac_long', familyId: 'co_don', label: 'Lạc lõng', gloss: 'Thấy mình đứng ngoài nhịp xung quanh.' },
      { id: 'xa_cach', familyId: 'co_don', label: 'Xa cách', gloss: 'Có khoảng trống giữa mình và người bên cạnh.' },
      { id: 'kho_duoc_hieu', familyId: 'co_don', label: 'Khó được hiểu', gloss: 'Muốn chia sẻ nhưng ngại chẳng ai thấu.' },
    ],
  },
  {
    id: 'gian',
    label: 'Giận',
    iconName: 'Flame',
    tone: 'activated',
    gloss: 'Lòng nóng lên hoặc khó chịu vì điều trái ý, vượt giới hạn.',
    nuances: [
      { id: 'buc_boi', familyId: 'gian', label: 'Bực bội', gloss: 'Cảm giác cấn, khó chịu âm ỉ trước việc nhỏ.' },
      { id: 'tuc_gian', familyId: 'gian', label: 'Tức giận', gloss: 'Nóng bừng lên và muốn phản ứng lại ngay.' },
      { id: 'am_uc', familyId: 'gian', label: 'Ấm ức', gloss: 'Thấy không công bằng nhưng chưa nói ra được.' },
    ],
  },
  {
    id: 'xau_ho',
    label: 'Áy náy / Xấu hổ',
    iconName: 'Moon',
    tone: 'heavy',
    gloss: 'Cảm thấy không ổn về mình hoặc ngại khi đối diện.',
    nuances: [
      { id: 'ay_nay', familyId: 'xau_ho', label: 'Áy náy', gloss: 'Day dứt vì sợ mình đã làm phiền hay làm sai.' },
      { id: 'tu_trach', familyId: 'xau_ho', label: 'Tự trách', gloss: 'Khắt khe, chê trách bản thân nhiều.' },
      { id: 'ngai_ngung', familyId: 'xau_ho', label: 'Ngại ngùng', gloss: 'Muốn thu mình lại trước ánh nhìn người khác.' },
    ],
  },
  {
    id: 'met_moi',
    label: 'Mệt mỏi',
    iconName: 'BatteryLow',
    tone: 'heavy',
    gloss: 'Thân hoặc tâm cạn năng lượng, chỉ muốn nghỉ.',
    nuances: [
      { id: 'kiet_suc', familyId: 'met_moi', label: 'Kiệt sức', gloss: 'Cơ thể rã rời, không còn muốn gượng thêm.' },
      { id: 'u_ru', familyId: 'met_moi', label: 'Ủ rũ', gloss: 'Thiếu sức sống, làm gì cũng thấy chậm.' },
      { id: 'can_nghi', familyId: 'met_moi', label: 'Cần nghỉ', gloss: 'Cơ thể đang xin được tạm dừng.' },
    ],
  },
  {
    id: 'chan_nan',
    label: 'Chán nản',
    iconName: 'CloudRain',
    tone: 'heavy',
    gloss: 'Mất hứng thú, thấy mọi việc nặng nề hoặc bế tắc tạm thời.',
    nuances: [
      { id: 'nan_long', familyId: 'chan_nan', label: 'Nản lòng', gloss: 'Cố gắng mãi chưa thấy kết quả nên muốn buông.' },
      { id: 'mat_hung_thu', familyId: 'chan_nan', label: 'Mất hứng thú', gloss: 'Những việc thường thích giờ cũng thấy nhạt.' },
      { id: 'be_tac', familyId: 'chan_nan', label: 'Bế tắc', gloss: 'Chưa nhìn ra cách xoay xở lúc này.' },
    ],
  },
  {
    id: 'trong_rong',
    label: 'Trống rỗng',
    iconName: 'CircleDashed',
    tone: 'heavy',
    gloss: 'Bên trong lặng ngắt hoặc tê đi, khó thấy cảm xúc rõ rệt.',
    nuances: [
      { id: 'te_lang', familyId: 'trong_rong', label: 'Tê lặng', gloss: 'Không vui không buồn, mọi thứ như cách một lớp kính.' },
      { id: 'ho_hung', familyId: 'trong_rong', label: 'Hờ hững', gloss: 'Khó rung động trước điều đang diễn ra.' },
      { id: 'trong_vang', familyId: 'trong_rong', label: 'Trống vắng', gloss: 'Thấy hẫng một khoảng bên trong.' },
    ],
  },
  {
    id: 'boi_roi',
    label: 'Bối rối',
    iconName: 'Compass',
    tone: 'activated',
    gloss: 'Nhiều luồng suy nghĩ đan xen, chưa rõ mình đang thấy gì.',
    nuances: [
      { id: 'ngon_ngang', familyId: 'boi_roi', label: 'Ngổn ngang', gloss: 'Nhiều cảm xúc cùng lúc, khó sắp xếp.' },
      { id: 'do_du', familyId: 'boi_roi', label: 'Do dự', gloss: 'Phân vân qua lại, chưa chọn được hướng.' },
      { id: 'choang_ngop', familyId: 'boi_roi', label: 'Choáng ngợp', gloss: 'Quá nhiều thông tin khiến đầu óc quay cuồng.' },
    ],
  },
];

/**
 * 11 trạng thái trong tu tập (Chế độ Hành giả)
 */
export const PRACTICE_STATES: PracticeStateDefinition[] = [
  {
    id: 'tinh-lang',
    label: 'Tĩnh lặng',
    sub: 'an trú',
    gloss: 'Tâm yên, ở lại với điều đang có.',
  },
  {
    id: 'rong-mo',
    label: 'Rộng mở',
    sub: 'thênh thang',
    gloss: 'Tâm rộng, không bị chật hay bị nắm giữ.',
  },
  {
    id: 'sang-ro',
    label: 'Sáng rõ',
    sub: 'tỉnh giác',
    gloss: 'Biết rõ điều đang diễn ra trong thân và tâm.',
  },
  {
    id: 'xa',
    label: 'Xả',
    sub: 'bình đẳng',
    gloss: 'Không nghiêng về thích hay ghét.',
  },
  {
    id: 'hy-lac',
    label: 'Hỷ lạc',
    sub: 'hỷ – lạc',
    gloss: 'Tươi mát, nhẹ trong thân tâm khi thực tập.',
  },
  {
    id: 'gom-tu',
    label: 'Gom tụ',
    sub: 'định',
    gloss: 'Tâm quy về một điểm, ít bị chạy đi.',
  },
  {
    id: 'kinh-nguong',
    label: 'Kính ngưỡng',
    sub: 'trang nghiêm',
    gloss: 'Lòng trang trọng trước điều thiêng liêng hoặc đáng kính.',
  },
  {
    id: 'ham-muon',
    label: 'Ham muốn',
    sub: 'dính mắc (tham dục)',
    gloss: 'Tâm muốn có, muốn giữ, khó buông.',
  },
  {
    id: 'ue-oai-buon-ngu',
    label: 'Uể oải, buồn ngủ',
    sub: 'hôn trầm – thùy miên',
    gloss: 'Tâm lờ đờ, nặng, dễ chìm.',
  },
  {
    id: 'bon-chon-chay-rong',
    label: 'Bồn chồn, tâm chạy rong',
    sub: 'trạo cử – hối quá',
    gloss: 'Tâm xao động, khó ở yên; có thể kèm hối tiếc.',
  },
  {
    id: 'hoai-nghi',
    label: 'Hoài nghi',
    sub: 'nghi',
    gloss: 'Tâm phân vân, nghi ngờ phương pháp hoặc chính mình.',
  },
];

/**
 * Cảm thọ chung (Chế độ Hành giả - chọn tối đa 1)
 */
export const VEDANA_OPTIONS: VedanaDefinition[] = [
  { id: 'lac-tho', label: 'Dễ chịu', sub: 'lạc thọ' },
  { id: 'kho-tho', label: 'Khó chịu', sub: 'khổ thọ' },
  { id: 'xa-tho', label: 'Không dễ chịu cũng không khó chịu', sub: 'xả thọ' },
];

/**
 * Cảm giác nơi thân (chọn tối đa 3)
 */
export const BODY_SENSATIONS: BodySensationDefinition[] = [
  { id: 'nang-nguc', label: 'Nặng ngực' },
  { id: 'that-co-hong', label: 'Thắt cổ họng' },
  { id: 'bung-that', label: 'Bụng thắt' },
  { id: 'vai-gay-cung', label: 'Vai gáy cứng' },
  { id: 'dau-nang', label: 'Đầu nặng' },
  { id: 'tim-dap-nhanh', label: 'Tim đập nhanh' },
  { id: 'nong-bung', label: 'Nóng bừng' },
  { id: 'lanh', label: 'Lạnh' },
  { id: 'am-trong-nguc', label: 'Ấm trong ngực' },
  { id: 'nhe-nhang', label: 'Nhẹ nhàng' },
  { id: 'rong-rai', label: 'Rộng rãi' },
  { id: 'khong-cam-nhan', label: 'Không cảm nhận được gì' },
];

const FAMILY_BY_ID = new Map(EMOTION_FAMILIES.map((f) => [f.id, f]));
const NUANCE_BY_ID = new Map(
  EMOTION_FAMILIES.flatMap((f) => f.nuances.map((n) => [n.id, n] as const))
);
const PRACTICE_BY_ID = new Map(PRACTICE_STATES.map((p) => [p.id, p]));
const VEDANA_BY_ID = new Map(VEDANA_OPTIONS.map((v) => [v.id, v]));
const BODY_SENSATION_BY_ID = new Map(BODY_SENSATIONS.map((b) => [b.id, b]));

export function isPracticeStateId(id: string): boolean {
  return PRACTICE_BY_ID.has(id);
}

export function isValidVedanaId(value: unknown): value is VedanaId {
  return typeof value === 'string' && VEDANA_BY_ID.has(value as VedanaId);
}

export function getEmotionFamilyById(familyId: string): EmotionFamilyDefinition | undefined {
  return FAMILY_BY_ID.get(familyId);
}

export function getPracticeStateInfo(id: string): PracticeStateDefinition | undefined {
  return PRACTICE_BY_ID.get(id);
}

export function getVedanaInfo(id: string): VedanaDefinition | undefined {
  return VEDANA_BY_ID.get(id as VedanaId);
}

export function getBodySensationLabel(id: string): string {
  return BODY_SENSATION_BY_ID.get(id)?.label ?? id;
}

export function getEmotionLabel(id: string): string {
  if (id === UNNAMED_EMOTION.id) return UNNAMED_EMOTION.label;
  const family = FAMILY_BY_ID.get(id);
  if (family) return family.label;
  const nuance = NUANCE_BY_ID.get(id);
  if (nuance) return nuance.label;
  const practice = PRACTICE_BY_ID.get(id);
  if (practice) return practice.label;
  return id;
}

export function getEmotionFamilyId(emotionOrNuanceId: string): string | undefined {
  if (FAMILY_BY_ID.has(emotionOrNuanceId)) return emotionOrNuanceId;
  return NUANCE_BY_ID.get(emotionOrNuanceId)?.familyId;
}

export function getPracticeStateLabel(id: string, includeSub = false): string {
  const item = PRACTICE_BY_ID.get(id);
  if (!item) return id;
  return includeSub ? `${item.label} (${item.sub})` : item.label;
}

export function formatEntryPrimaryLabels(entry: EmotionCheckInEntry): string[] {
  const mainLabels = entry.emotions.map(getEmotionLabel);
  const practiceLabels = (entry.practice ?? []).map((p) => getPracticeStateLabel(p.id, false));
  return [...mainLabels, ...practiceLabels];
}

export function formatEntryPrimarySummary(entry: EmotionCheckInEntry, separator = ' · '): string {
  const labels = formatEntryPrimaryLabels(entry);
  return labels.length > 0 ? labels.join(separator) : 'Ghi nhận cảm xúc';
}

export function isValidCheckInMode(value: unknown): value is CheckInMode {
  return value === 'simple' || value === 'nuanced' || value === 'practitioner';
}

export function loadCheckInMode(): CheckInMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(CHECKIN_MODE_STORAGE_KEY);
      if (isValidCheckInMode(raw)) return raw;
    }
  } catch {
    // Ignore storage read error
  }
  return 'simple';
}

export function saveCheckInMode(mode: CheckInMode): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CHECKIN_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage write error
  }
}

/**
 * Chuẩn hóa bản ghi check-in (tương thích ngược với các entry cũ trước Phần A/B).
 */
export function normalizeEntry(
  raw: Partial<EmotionCheckInEntry> & Record<string, unknown>
): EmotionCheckInEntry {
  const rawEmotions = Array.isArray(raw.emotions)
    ? raw.emotions.filter((e): e is string => typeof e === 'string' && e.trim().length > 0)
    : [];

  const extractedPracticeIds: string[] = [];
  const mainEmotionIds: string[] = [];

  for (const id of rawEmotions) {
    const clean = id.trim();
    if (isPracticeStateId(clean)) {
      if (!extractedPracticeIds.includes(clean)) extractedPracticeIds.push(clean);
    } else if (!mainEmotionIds.includes(clean)) {
      mainEmotionIds.push(clean);
    }
  }

  const rawPractice: unknown[] = Array.isArray(raw.practice) ? (raw.practice as unknown[]) : [];
  for (const item of rawPractice) {
    if (typeof item === 'string' && item.trim()) {
      const clean = item.trim();
      if (!extractedPracticeIds.includes(clean)) extractedPracticeIds.push(clean);
    } else if (
      item &&
      typeof item === 'object' &&
      typeof (item as { id?: unknown }).id === 'string'
    ) {
      const clean = ((item as { id: string }).id).trim();
      if (clean && !extractedPracticeIds.includes(clean)) {
        extractedPracticeIds.push(clean);
      }
    }
  }

  // Enforce shared cap of 3 selections across main emotions (+ unnamed) and practice states
  const cappedEmotions = mainEmotionIds.slice(0, 3);
  const remainingSlots = Math.max(0, 3 - cappedEmotions.length);
  const practiceSelections: PracticeStateSelection[] = extractedPracticeIds
    .slice(0, remainingSlots)
    .map((id) => ({ id, group: 'practice' }));

  const contexts = Array.isArray(raw.contexts)
    ? Array.from(
        new Set(
          raw.contexts
            .filter((c): c is string => typeof c === 'string')
            .map((c) => c.trim())
            .filter(Boolean)
        )
      )
    : [];

  const rawIntensity = typeof raw.intensity === 'number' && Number.isFinite(raw.intensity) ? raw.intensity : 5;
  const rawSleepHours =
    typeof raw.sleepHours === 'number' && Number.isFinite(raw.sleepHours) ? raw.sleepHours : 7;
  const rawSleepQuality =
    typeof raw.sleepQuality === 'number' && Number.isFinite(raw.sleepQuality) ? raw.sleepQuality : 3;

  const rawBodySensations = Array.isArray(raw.bodySensations)
    ? Array.from(
        new Set(
          raw.bodySensations
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      ).slice(0, 3)
    : [];

  const rawUnderneath = raw.underneath as UnderneathSelection | string | undefined;
  let normalizedUnderneath: UnderneathSelection | undefined;
  if (
    rawUnderneath &&
    typeof rawUnderneath === 'object' &&
    typeof rawUnderneath.familyId === 'string' &&
    rawUnderneath.familyId.trim()
  ) {
    normalizedUnderneath = { familyId: rawUnderneath.familyId.trim() };
  } else if (typeof rawUnderneath === 'string' && rawUnderneath.trim()) {
    normalizedUnderneath = { familyId: rawUnderneath.trim() };
  }

  const normalizedNote =
    typeof raw.note === 'string' && raw.note.trim().length > 0 ? raw.note.trim() : undefined;

  const result: EmotionCheckInEntry = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : 'legacy-entry',
    timestamp:
      typeof raw.timestamp === 'number' && Number.isFinite(raw.timestamp)
        ? raw.timestamp
        : Date.now(),
    emotions: cappedEmotions,
    intensity: Math.max(0, Math.min(10, Math.round(rawIntensity))),
    contexts,
    sleepHours: Math.max(0, Math.min(24, Math.round(rawSleepHours * 2) / 2)),
    sleepQuality: Math.max(1, Math.min(5, Math.round(rawSleepQuality))),
  };

  if (normalizedNote !== undefined) {
    result.note = normalizedNote;
  }
  if (isValidCheckInMode(raw.mode)) {
    result.mode = raw.mode;
  }
  if (practiceSelections.length > 0) {
    result.practice = practiceSelections;
  }
  if (isValidVedanaId(raw.vedana)) {
    result.vedana = raw.vedana;
  }
  if (rawBodySensations.length > 0) {
    result.bodySensations = rawBodySensations;
  }
  if (normalizedUnderneath) {
    result.underneath = normalizedUnderneath;
  }

  if (typeof raw.chuaGoiTen === 'boolean') {
    result.chuaGoiTen = raw.chuaGoiTen;
  }

  if (Array.isArray(raw.camGiacCoThe)) {
    const cleanLabels = Array.from(
      new Set(
        raw.camGiacCoThe
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
      )
    ).slice(0, 3);
    if (cleanLabels.length > 0) {
      result.camGiacCoThe = cleanLabels;
    }
  }

  if (Array.isArray(raw.step1Selections)) {
    const cleanSelections: Step1SelectionItem[] = [];
    for (const item of raw.step1Selections) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<Step1SelectionItem>;
      if (
        (obj.loai === 'camxuc' || obj.loai === 'trangthai') &&
        typeof obj.id === 'string' &&
        obj.id.trim() &&
        typeof obj.ten === 'string' &&
        obj.ten.trim()
      ) {
        const validCapDo =
          obj.capDo === 1 ||
          obj.capDo === 2 ||
          obj.capDo === 3 ||
          obj.capDo === 4 ||
          obj.capDo === 5
            ? obj.capDo
            : null;
        cleanSelections.push({
          loai: obj.loai,
          id: obj.id.trim(),
          ten: obj.ten.trim(),
          sacThai: typeof obj.sacThai === 'string' && obj.sacThai.trim() ? obj.sacThai.trim() : null,
          sacThaiId:
            typeof obj.sacThaiId === 'string' && obj.sacThaiId.trim()
              ? obj.sacThaiId.trim()
              : null,
          capDo: validCapDo,
        });
      }
      if (cleanSelections.length >= 3) break;
    }
    if (cleanSelections.length > 0) {
      result.step1Selections = cleanSelections;
    }
  }

  return result;
}
