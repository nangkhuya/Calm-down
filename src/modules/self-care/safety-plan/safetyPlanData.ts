export const SAFETY_PLAN_SUGGESTIONS = {
  warningSigns: [
    'Tim đập nhanh, hơi thở nông',
    'Ngực thắt lại hoặc vai cổ gồng cứng',
    'Đầu óc quay cuồng, khó tập trung',
    'Muốn thu mình lại, không muốn nói chuyện với ai',
    'Cảm thấy trống rỗng hoặc quá tải đột ngột',
  ],
  selfSoothing: [
    'Uống một ngụm nước mát thật chậm',
    'Rửa mặt bằng nước mát hoặc chườm khăn mát lên trán',
    'Mở một bản nhạc quen dịu nhẹ',
    'Ôm một chiếc gối ấm hoặc quấn chăn mỏng',
    'Ngồi cạnh cửa sổ nhìn ra ngoài 2 phút',
  ],
  distractions: [
    'Ra quán cà phê yên tĩnh hoặc công viên có cây xanh',
    'Nhắn tin hỏi thăm một người bạn thân về chuyện đời thường',
    'Xem lại một bộ phim hoặc video nấu ăn nhẹ nhàng',
    'Rửa vài chiếc chén hoặc sắp xếp lại góc bàn',
    'Chơi hoặc vuốt ve thú cưng',
  ],
  reasonsToStay: [
    'Người thân hoặc người bạn mình thương mến',
    'Những ngày nắng dịu và tách trà sáng mình vẫn thích',
    'Thú cưng hoặc chậu cây mình đang chăm sóc',
    'Phiên bản của mình trong tương lai xứng đáng được bình an hơn',
  ],
};

export function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizePhoneHref(phone?: string): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.length < 3) return null;
  return cleaned;
}
