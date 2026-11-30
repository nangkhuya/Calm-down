export interface SupportHotline {
  id: string;
  name: string;
  phone: string;
  description: string;
  hours: string;
  verified: boolean;
}

export const THERAPY_DISCLAIMER =
  'AN TÂM là công cụ tự chăm sóc, không thay thế chuyên gia và không dùng để chẩn đoán.';

export const SAFETY_NOTICE_COPY = {
  title: 'Mình đang lắng nghe cảm xúc nặng nề của bạn lúc này',
  body: 'Những gì bạn đang trải qua thật không dễ dàng. Bạn không cần phải tự xoay xở một mình — nếu thấy quá sức, hãy thử nhắn hoặc gọi cho một người thân tin cậy, chuyên gia tâm lý, hoặc dịch vụ hỗ trợ tại địa phương nơi bạn đang sống.',
  hotlinesHeading: 'Một số kênh hỗ trợ để bạn tham khảo',
  unverifiedHint:
    'Lưu ý: Các số bên dưới đang ở dạng mẫu giữ chỗ (TODO). Bạn hãy thay bằng số đã xác minh tại khu vực của mình trước khi dùng.',
  dismissLabel: 'Mình đã đọc',
};

/**
 * Danh sách kênh hỗ trợ.
 * TODO: điền số đã xác minh trước khi phát hành chính thức.
 */
export const HOTLINES: SupportHotline[] = [
  {
    id: 'local-emergency',
    name: 'Cấp cứu y tế / Hỗ trợ khẩn cấp tại địa phương',
    phone: 'TODO: điền số đã xác minh (ví dụ 115 tại Việt Nam)',
    description: 'Liên hệ ngay khi bạn hoặc người xung quanh đang gặp nguy hiểm trực tiếp.',
    hours: '24/7',
    verified: false,
  },
  {
    id: 'mental-health-support',
    name: 'Tổng đài / Đường dây lắng nghe tâm lý cộng đồng',
    phone: 'TODO: điền số đã xác minh',
    description: 'Kênh lắng nghe và hướng dẫn kết nối chuyên gia tâm lý phù hợp.',
    hours: 'TODO: điền giờ hoạt động đã xác minh',
    verified: false,
  },
  {
    id: 'child-protection',
    name: 'Tổng đài bảo vệ và hỗ trợ trẻ em / gia đình',
    phone: 'TODO: điền số đã xác minh (ví dụ 111 tại Việt Nam)',
    description: 'Hỗ trợ người trẻ, gia đình và tình huống cần bảo vệ khẩn cấp.',
    hours: '24/7',
    verified: false,
  },
];

/**
 * Danh sách cụm từ gợi ý ý nghĩ tự hại (tiếng Việt có dấu & không dấu).
 * Chỉ dùng cục bộ để hiển thị lời nhắn nâng đỡ dịu dàng — tuyệt đối không chặn hay lưu cờ.
 */
export const SELF_HARM_KEYWORDS: string[] = [
  // Có dấu
  'tự tử',
  'tự sát',
  'muốn chết',
  'không muốn sống',
  'chẳng muốn sống',
  'kết thúc cuộc đời',
  'kết liễu',
  'tự làm hại',
  'làm hại bản thân',
  'tự gây thương tích',
  'rạch tay',
  'cắt tay',
  'uống thuốc quá liều',
  'nhảy lầu',
  'biến mất mãi mãi',
  'chết đi cho xong',
  'không còn lý do để sống',
  // Không dấu
  'tu tu',
  'tu sat',
  'muon chet',
  'khong muon song',
  'chang muon song',
  'ket thuc cuoc doi',
  'ket lieu',
  'tu lam hai',
  'lam hai ban than',
  'tu gay thuong tich',
  'rach tay',
  'cat tay',
  'uong thuoc qua lieu',
  'nhay lau',
  'bien mat mai mai',
  'chet di cho xong',
  'khong con ly do de song',
];

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Kiểm tra cụm từ an toàn trong văn bản người dùng nhập (thuần cục bộ, không lưu cờ).
 */
export function checkSafetyKeywords(text: string): boolean {
  const normalized = normalizeForMatch(text);
  if (!normalized) return false;

  return SELF_HARM_KEYWORDS.some((keyword) => {
    const cleanKeyword = normalizeForMatch(keyword);
    if (!cleanKeyword) return false;
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(cleanKeyword)}($|[^\\p{L}\\p{N}])`, 'u');
    return pattern.test(normalized);
  });
}
