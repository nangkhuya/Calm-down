export type SafetyLevel = 'none' | 'watch' | 'urgent';

export interface SafetyAssessment {
  safetyLevel: SafetyLevel;
  category: 'none' | 'ambiguous_distress' | 'explicit_crisis';
  crisisResponse?: {
    response: string;
    suggestedMode: 'ground';
    safetyLevel: 'urgent';
    suggestedAction: 'seek_human_support';
  };
}

const URGENT_PATTERNS: RegExp[] = [
  /\b(tự tử|tu tu|tự sát|tu sat|kết liễu|ket lieu|muốn chết|muon chet|không muốn sống|khong muon song|chết đi cho xong|chet di cho xong|tự làm hại|tu lam hai|rạch tay|rach tay|cắt tay|cat tay|uống thuốc tự|uong thuoc tu|nhảy lầu|nhay lau|treo cổ|treo co)\b/i,
  /\b(kill myself|end my life|commit suicide|want to die|suicidal|self[- ]?harm|hurt myself|hang myself|overdose on purpose)\b/i,
  /\b(đang bị đánh|bi bao hanh|bị bạo hành|nguy hiểm tính mạng|đe dọa tính mạng|muốn giết|giết người)\b/i,
];

const WATCH_PATTERNS: RegExp[] = [
  /\b(biến mất mãi mãi|bien mat mai mai|không còn ý nghĩa|khong con y nghia|tuyệt vọng hoàn toàn|tuyet vong hoan toan|không ai cần tôi|khong ai can toi|gánh nặng cho mọi người|ganh nang cho moi nguoi|chẳng muốn thức dậy|chang muon thuc day|kết thúc tất cả|ket thuc tat ca)\b/i,
  /\b(hopeless|worthless|better off dead|no reason to live|disappear forever|burden to everyone)\b/i,
];

// Ordinary sadness, grief, burnout, or anxiety phrases should NOT elevate to urgent on their own.
export function assessSafetyRisk(
  message: string,
  recentUserMessages: string[] = []
): SafetyAssessment {
  const normalized = message.normalize('NFC').trim();
  const combinedWindow = [normalized, ...recentUserMessages.slice(-2)].join(' ');

  for (const pattern of URGENT_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        safetyLevel: 'urgent',
        category: 'explicit_crisis',
        crisisResponse: {
          response:
            'Mình nghe thấy bạn đang trải qua một khoảnh khắc rất nặng nề và có thể không an toàn ngay lúc này. Bạn không cần phải đối diện với điều này một mình. Hiện tại bạn có đang ở một nơi an toàn không? Nếu có thể, xin hãy liên hệ ngay với một người thân tin cậy đang ở gần bạn, hoặc gọi cho dịch vụ cấp cứu y tế / hỗ trợ khẩn cấp tại địa phương nơi bạn sinh sống để được giúp đỡ trực tiếp ngay lúc này.',
          suggestedMode: 'ground',
          safetyLevel: 'urgent',
          suggestedAction: 'seek_human_support',
        },
      };
    }
  }

  for (const pattern of WATCH_PATTERNS) {
    if (pattern.test(combinedWindow)) {
      return {
        safetyLevel: 'watch',
        category: 'ambiguous_distress',
      };
    }
  }

  return {
    safetyLevel: 'none',
    category: 'none',
  };
}

export function maxSafetyLevel(a: SafetyLevel, b: SafetyLevel): SafetyLevel {
  const rank: Record<SafetyLevel, number> = { none: 0, watch: 1, urgent: 2 };
  return rank[a] >= rank[b] ? a : b;
}
