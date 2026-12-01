import type {
  AppToolSuggestion,
  CareToolDefinition,
  EmotionOption,
} from '../../types/selfCare.ts';
import { getEmotionFamilyId } from './emotionCatalog.ts';

/**
 * Danh sách các công cụ trong không gian "Vườn Tâm".
 * Công cụ nào chưa triển khai đặt enabled: false để ẩn khỏi giao diện trung tâm.
 */
export const CARE_TOOLS: CareToolDefinition[] = [
  {
    id: 'quick-checkin',
    title: 'Check-in cảm xúc 30 giây & Xu hướng',
    subtitle:
      'Gọi tên cảm xúc, mức độ, bối cảnh và giấc ngủ chỉ trong vài chạm; theo dõi xu hướng tuần/tháng ngay trên thiết bị.',
    approach: 'Check-in',
    durationHint: '30 giây',
    to: '/care/check-in',
    enabled: true,
    hub: 'care',
    secondaryLink: { to: '/care/check-in?tab=trends', label: 'Xem xu hướng' },
  },
  {
    id: 'cbt-worry-time',
    title: 'Hộp lo lắng & Giờ lo âu',
    subtitle:
      'Viết, gấp gọn hoặc gửi điều bận tâm vào hộp cá nhân và hẹn một khung giờ cố định để xem xét bình tĩnh.',
    approach: 'CBT',
    durationHint: '10–20 phút',
    to: '/care/worry-time',
    enabled: true,
    hub: 'care',
    secondaryLink: { to: '/care/worry-time?tab=history', label: 'Lịch sử đóng hộp' },
  },
  {
    id: 'cbt-thought-record',
    title: 'Gỡ rối suy nghĩ (CBT)',
    subtitle:
      'Ghi chép từng bước (lưu nháp được), tự nhận diện bẫy tư duy và thử tìm một góc nhìn cân bằng hơn.',
    approach: 'CBT',
    durationHint: '3–7 phút',
    to: '/care/cbt',
    enabled: true,
    hub: 'care',
    secondaryLink: { to: '/care/cbt?tab=history', label: 'Lịch sử & nháp' },
  },
  {
    id: 'cbt-cognitive-traps',
    title: 'Tra cứu 10 bẫy tư duy',
    subtitle:
      'Từ điển nhỏ gọn với mô tả 1 câu, ví dụ đời thường và câu hỏi gợi ý nhẹ nhàng để tự soi lại khi cần.',
    approach: 'CBT',
    durationHint: '2 phút',
    to: '/care/cognitive-traps',
    enabled: true,
    hub: 'care',
  },
  {
    id: 'behavioral-activation',
    title: 'Kích hoạt hành vi & Lịch tuần',
    subtitle:
      'Lên lịch việc nhỏ 5–15 phút, chấm dự đoán vs thực tế để nhận ra điều gì giúp nâng tâm trạng — không streak áp lực.',
    approach: 'CBT',
    durationHint: '5–15 phút',
    to: '/care/behavioral-activation',
    enabled: true,
    hub: 'care',
    secondaryLink: { to: '/care/behavioral-activation?tab=insights', label: 'Việc nâng tâm trạng' },
  },
  {
    id: 'self-compassion',
    title: 'Tự thương mình & 3 điều biết ơn',
    subtitle:
      'Viết thư 3 phần gửi chính mình, ghi 3 điều biết ơn / đã làm được mỗi ngày và tùy chọn lời nhắc ấm áp từ chính bạn.',
    approach: 'Tự thương mình',
    durationHint: '3–5 phút',
    to: '/care/self-compassion',
    enabled: true,
    hub: 'care',
    secondaryLink: { to: '/care/self-compassion?tab=gratitude', label: '3 điều biết ơn' },
  },
  {
    id: 'stabilize-now',
    title: 'Ổn định ngay & Hiệu quả',
    subtitle:
      '5 bài tập xoa dịu tức thì (Grounding 5-4-3-2-1, Thở dài, Thư giãn cơ, TIPP, STOP) kèm theo dõi mức dịu lại.',
    approach: 'DBT',
    durationHint: '1–10 phút',
    to: '/companion/stabilize',
    enabled: true,
    hub: 'companion',
    secondaryLink: { to: '/companion/stabilize?tab=efficacy', label: 'Xem hiệu quả' },
  },
  {
    id: 'act-values',
    title: 'Giá trị sống & Tách khỏi suy nghĩ (ACT)',
    subtitle:
      'Xác định điều bạn coi trọng để thêm bước nhỏ, kèm kỹ thuật Lá trôi trên suối và Đặt tên câu chuyện.',
    approach: 'ACT',
    durationHint: '3–7 phút',
    to: '/companion/act',
    enabled: true,
    hub: 'companion',
    secondaryLink: { to: '/companion/act?tab=defusion', label: 'Tách khỏi suy nghĩ' },
  },
  {
    id: 'sleep-care',
    title: 'Giấc ngủ & Thư giãn trước ngủ',
    subtitle:
      'Nhật ký giấc ngủ liên kết Check-in, checklist 3–5 bước trước ngủ có hẹn giờ và bài thiền ngủ kèm âm nền tạo cục bộ.',
    approach: 'Giấc ngủ',
    durationHint: '5–45 phút',
    to: '/companion/sleep',
    enabled: true,
    hub: 'companion',
    secondaryLink: { to: '/companion/sleep?tab=meditation', label: 'Thiền ngủ' },
  },
  {
    id: 'safety-plan',
    title: 'Hộp đồ cứu hộ cá nhân',
    subtitle:
      'Kế hoạch an toàn 7 phần soạn lúc bình tĩnh cùng kho bài hát, ảnh, câu nói dịu dàng và nút gọi người tin cậy khi khó khăn.',
    approach: 'An toàn',
    durationHint: '5–10 phút',
    to: '/companion/safety-plan',
    enabled: true,
    hub: 'companion',
  },
  {
    id: 'dbt-skills',
    title: 'Kỹ năng điều hòa dịu nhẹ (DBT)',
    subtitle: 'Ổn định lại nhịp thân tâm qua nhận thức và chấp nhận thực tại.',
    approach: 'DBT',
    durationHint: '2–4 phút',
    to: '/care/dbt',
    enabled: false,
    hub: 'care',
  },
  {
    id: 'mbsr-body',
    title: 'Quét thân tâm & Hiện diện (MBSR)',
    subtitle: 'Lắng nghe cơ thể từng vùng nhẹ nhàng, không ép buộc thư giãn.',
    approach: 'MBSR',
    durationHint: '3–10 phút',
    to: '/care/mbsr',
    enabled: false,
    hub: 'care',
  },
];

export const CHECKIN_EMOTIONS: EmotionOption[] = [
  { id: 'binh_yen', label: 'Bình yên', iconName: 'Sun', tone: 'gentle' },
  { id: 'vui', label: 'Vui', iconName: 'Smile', tone: 'gentle' },
  { id: 'biet_on', label: 'Biết ơn', iconName: 'Heart', tone: 'gentle' },
  { id: 'hy_vong', label: 'Hy vọng', iconName: 'Sunrise', tone: 'gentle' },
  { id: 'nhe_nhom', label: 'Nhẹ nhõm', iconName: 'Feather', tone: 'gentle' },
  { id: 'lo_lang', label: 'Lo lắng', iconName: 'Wind', tone: 'activated' },
  { id: 'cang_thang', label: 'Căng thẳng', iconName: 'Waves', tone: 'activated' },
  { id: 'buon', label: 'Buồn', iconName: 'CloudRain', tone: 'heavy' },
  { id: 'co_don', label: 'Cô đơn', iconName: 'Moon', tone: 'heavy' },
  { id: 'gian', label: 'Giận', iconName: 'Flame', tone: 'activated' },
  { id: 'met_moi', label: 'Mệt mỏi', iconName: 'BatteryLow', tone: 'heavy' },
  { id: 'trong_rong', label: 'Trống rỗng', iconName: 'CircleDashed', tone: 'heavy' },
  { id: 'boi_roi', label: 'Bối rối', iconName: 'Compass', tone: 'activated' },
];

export const DEFAULT_CONTEXT_TAGS: string[] = [
  'Công việc / Học tập',
  'Gia đình',
  'Tình cảm',
  'Sức khỏe',
  'Tiền bạc',
  'Một mình',
  'Bạn bè',
  'Chưa rõ',
];

export const SLEEP_QUALITY_LABELS: Record<number, string> = {
  1: 'Rất chập chờn',
  2: 'Chưa sâu',
  3: 'Bình thường',
  4: 'Khá êm',
  5: 'Rất sâu',
};

export function getIntensityDescription(value: number): string {
  if (value <= 2) return 'Nhẹ nhàng, thoảng qua';
  if (value <= 5) return 'Hiện diện vừa phải';
  if (value <= 7) return 'Khá rõ rệt';
  return 'Rất mạnh mẽ lúc này';
}

export const CHECKIN_WARM_ACKNOWLEDGMENTS = [
  'Cảm ơn bạn đã dừng lại 30 giây để lắng nghe chính mình.',
  'Bạn vừa ghi lại một lát cắt trung thực của lòng mình lúc này. Mọi cảm xúc đều đáng được nhìn thấy nhẹ nhàng.',
  'Không cần phải sửa ngay điều gì — chỉ riêng việc gọi tên cảm xúc đã là một sự chăm sóc dịu dàng rồi.',
];

/**
 * Gợi ý 1–2 công cụ ĐÃ TỒN TẠI trong app sau khi check-in.
 */
export function getExistingToolSuggestions(
  emotions: string[],
  intensity: number
): AppToolSuggestion[] {
  const familyIds = emotions.map((id) => getEmotionFamilyId(id) ?? id);
  const hasHeavyOrActivated = familyIds.some((id) =>
    [
      'lo_lang',
      'cang_thang',
      'so_hai',
      'gian',
      'boi_roi',
      'buon',
      'co_don',
      'xau_ho',
      'met_moi',
      'chan_nan',
      'trong_rong',
      'unnamed',
      'ham-muon',
      'ue-oai-buon-ngu',
      'bon-chon-chay-rong',
      'hoai-nghi',
    ].includes(id)
  );

  if (intensity >= 7 || familyIds.includes('cang_thang') || familyIds.includes('gian') || familyIds.includes('so_hai')) {
    return [
      {
        to: '/practice',
        title: 'Thực tập thở 1–3 phút',
        description: 'Quay về nhịp thở chậm rãi và thả lỏng cơ thể một chút.',
        actionLabel: 'Mở Thực tập',
      },
      {
        to: '/sanctuary',
        title: 'Không gian Bình yên',
        description: 'Nghe tiếng mưa bên hiên, rừng trúc hoặc góc trà tĩnh lặng.',
        actionLabel: 'Nghe âm thanh',
      },
    ];
  }

  if (familyIds.includes('lo_lang') || familyIds.includes('boi_roi') || familyIds.includes('bon-chon-chay-rong')) {
    return [
      {
        to: '/care/worry-time',
        title: 'Hộp lo lắng & Giờ lo âu',
        description: 'Viết ra điều đang bận tâm, gấp lại và tạm đặt sang một bên.',
        actionLabel: 'Mở Hộp lo lắng',
      },
      {
        to: '/practice',
        title: 'Thực tập chánh niệm',
        description: 'Một bài tập ngắn giúp đầu óc lắng dịu lại.',
        actionLabel: 'Bắt đầu bài tập',
      },
    ];
  }

  if (hasHeavyOrActivated) {
    return [
      {
        to: '/sanctuary',
        title: 'Không gian Bình yên',
        description: 'Để những thanh âm êm dịu đồng hành cùng bạn lúc này.',
        actionLabel: 'Mở Bình yên',
      },
      {
        to: '/companion',
        title: 'Đồng hành',
        description: 'Nếu muốn chia sẻ thêm vài dòng, bạn có thể ghé sang trò chuyện.',
        actionLabel: 'Mở Đồng hành',
      },
    ];
  }

  return [
    {
      to: '/practice',
      title: 'Thực tập ngắn',
      description: 'Giữ nhịp tỉnh thức nhẹ nhàng với 1–3 phút thở chậm.',
      actionLabel: 'Mở Thực tập',
    },
    {
      to: '/reminders',
      title: 'Nhắc lịch chánh niệm',
      description: 'Gieo một nhịp nghỉ dịu dàng cho phần còn lại của ngày.',
      actionLabel: 'Xem Nhắc lịch',
    },
  ];
}
