import type {
  CompanionMode,
  RequestedCompanionMode,
  SafetyLevel,
  SuggestedAction,
} from '../../types/index.ts';

export interface CompanionApiResponse {
  response: string;
  suggestedMode: CompanionMode;
  safetyLevel: SafetyLevel;
  suggestedAction: SuggestedAction;
}

export class CompanionClientError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export async function sendCompanionMessage(params: {
  message: string;
  mode: RequestedCompanionMode;
  sessionContext: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<CompanionApiResponse> {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    throw new CompanionClientError(
      'STANDALONE_UNAVAILABLE',
      'Tính năng Đồng hành AI cần kết nối tới máy chủ và không khả dụng khi mở từ tệp HTML cục bộ (file://). Bạn vẫn có thể dùng Hộp lo lắng, Thực tập, Cảm xúc, Nhắc lịch và Bình yên.'
    );
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new CompanionClientError(
      'OFFLINE',
      'Bạn đang ngoại tuyến. Tính năng Đồng hành AI cần kết nối mạng để trò chuyện.'
    );
  }

  let res: Response;
  try {
    res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: params.message,
        mode: params.mode,
        sessionContext: params.sessionContext.slice(-12),
        language: 'vi-VN',
      }),
    });
  } catch (err: unknown) {
    console.error('[AN TÂM Companion] Lỗi mạng khi gọi /api/ai/chat:', err);
    throw new CompanionClientError(
      'NETWORK_ERROR',
      'Không thể kết nối tới máy chủ Đồng hành AI. Xin hãy thử lại sau một nhịp.'
    );
  }

  let data: Partial<CompanionApiResponse> & { error?: string; message?: string };
  try {
    data = (await res.json()) as Partial<CompanionApiResponse> & {
      error?: string;
      message?: string;
    };
  } catch (err: unknown) {
    console.error('[AN TÂM Companion] Phản hồi không phải JSON từ /api/ai/chat:', err);
    throw new CompanionClientError(
      `HTTP_${res.status}`,
      'Phản hồi từ máy chủ chưa hợp lệ. Xin hãy thử lại sau một nhịp.'
    );
  }

  if (!res.ok) {
    throw new CompanionClientError(
      data.error || `HTTP_${res.status}`,
      data.message || 'Không thể kết nối dịch vụ Đồng hành AI lúc này. Xin hãy thử lại sau một nhịp.'
    );
  }

  if (typeof data.response !== 'string' || !data.response.trim()) {
    throw new CompanionClientError(
      'INVALID_RESPONSE',
      'Không nhận được nội dung phản hồi từ máy chủ. Xin hãy thử lại sau một nhịp.'
    );
  }

  return {
    response: data.response.trim(),
    suggestedMode: data.suggestedMode ?? (params.mode === 'auto' ? 'listen' : params.mode),
    safetyLevel: data.safetyLevel ?? 'none',
    suggestedAction: data.suggestedAction ?? 'continue',
  };
}
