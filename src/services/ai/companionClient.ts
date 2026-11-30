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
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new CompanionClientError(
      'OFFLINE',
      'Bạn đang ngoại tuyến. Tính năng Đồng hành AI cần kết nối mạng để trò chuyện.'
    );
  }

  let res: Response;
  try {
    res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: params.message,
        mode: params.mode,
        sessionContext: params.sessionContext,
        language: 'vi-VN',
      }),
    });
  } catch {
    throw new CompanionClientError(
      'NETWORK_ERROR',
      'Không thể kết nối đến máy chủ lúc này. Bạn có thể kiểm tra mạng hoặc nghỉ ngơi ở mục Thực tập / Bình yên.'
    );
  }

  let data: Partial<CompanionApiResponse> & { error?: string; message?: string };
  try {
    data = await res.json();
  } catch {
    throw new CompanionClientError(
      'INVALID_RESPONSE',
      'Phản hồi từ máy chủ chưa hợp lệ. Xin hãy thử lại sau một nhịp.'
    );
  }

  if (!res.ok) {
    throw new CompanionClientError(
      data.error || 'SERVER_ERROR',
      data.message || 'Dịch vụ AI tạm thời gián đoạn. Xin hãy thử lại sau.'
    );
  }

  if (!data.response || !data.suggestedMode || !data.safetyLevel || !data.suggestedAction) {
    throw new CompanionClientError(
      'MALFORMED_REPLY',
      'Phản hồi từ người đồng hành chưa đầy đủ. Xin hãy thử lại.'
    );
  }

  return data as CompanionApiResponse;
}
