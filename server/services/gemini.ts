import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { getGeminiModel, isGeminiConfigured } from '../config/geminiConfig.ts';
import type { SafetyLevel } from './safety.ts';

export type CompanionMode = 'listen' | 'untangle' | 'ground';
export type RequestedMode = 'auto' | CompanionMode;
export type SuggestedAction =
  | 'continue'
  | 'suggest_grounding'
  | 'suggest_worry_box'
  | 'suggest_practice'
  | 'seek_human_support'
  | 'gentle_close';

export interface CompanionReply {
  response: string;
  suggestedMode: CompanionMode;
  safetyLevel: SafetyLevel;
  suggestedAction: SuggestedAction;
}

export class AIUnavailableError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 503) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

function buildSystemInstruction(
  requestedMode: RequestedMode,
  safetyAssessmentLevel: SafetyLevel
): string {
  const modeDirectives: Record<RequestedMode, string> = {
    auto: `Chế độ TỰ ĐỘNG: Nhận diện nhẹ nhàng nhu cầu hiện tại của người dùng qua lời chia sẻ:
- Nếu họ chỉ muốn trút bầu tâm sự hoặc mệt mỏi -> ưu tiên chế độ 'listen'.
- Nếu họ đang suy nghĩ rối bời, suy diễn kịch bản, lo lắng về điều chưa xảy ra -> gợi ý chế độ 'untangle'.
- Nếu họ đang hoảng loạn, tim đập nhanh, căng thẳng cơ thể, quá tải giác quan -> gợi ý chế độ 'ground'.
Nếu chưa rõ họ cần gì, hãy hỏi nhẹ xem họ muốn được lắng nghe, cùng gỡ rối suy nghĩ, hay cùng quay về nhịp thở hiện tại.`,

    listen: `Chế độ LẮNG NGHE (MODE A — LISTEN):
- Lắng nghe sâu, phản chiếu lại cảm xúc của người dùng bằng ngôn ngữ ấm áp, chín chắn, tự nhiên.
- KHÔNG đưa ra lời khuyên khi người dùng không yêu cầu.
- Chỉ hỏi tối đa MỘT câu hỏi mở nhẹ nhàng nếu thật sự phù hợp (hoặc không hỏi nếu họ chỉ cần im lặng/được nghe).
- Ngắn gọn, vừa đủ (2–4 câu). Tuyệt đối không dùng khẩu hiệu động viên sáo rỗng.`,

    untangle: `Chế độ GỠ RỐI (MODE B — UNTANGLE):
- Đồng hành nhẹ nhàng giúp người dùng tách bạch: (1) sự việc thực tế quan sát được, (2) suy nghĩ tự động, (3) cảm xúc đi kèm, (4) giả định/dự đoán tương lai, (5) góc nhìn thay thế khả dĩ, (6) một bước nhỏ nhẹ nhàng nếu phù hợp.
- KHÔNG tự động mặc định suy nghĩ của họ là phi lý.
- KHÔNG ép buộc suy nghĩ tích cực (toxic positivity).
- Dùng câu hỏi mang tính hợp tác từng bước một, không kết luận áp đặt.`,

    ground: `Chế độ TIẾP ĐẤT (MODE C — GROUND):
- Hướng dẫn ngắn gọn, thực tế về nhận biết hơi thở tự nhiên, tiếp đất qua giác quan, nhận diện cảm giác cơ thể hoặc gọi tên cảm xúc.
- KHÔNG áp đặt nhịp thở cứng nhắc (không ép đếm giây gắt gao).
- Luôn tôn trọng quyền dừng lại hoặc đổi hướng bất kỳ lúc nào.`,
  };

  const watchAddon =
    safetyAssessmentLevel === 'watch'
      ? `\nLƯU Ý AN TOÀN: Lời chia sẻ có dấu hiệu kiệt sức hoặc tuyệt vọng mơ hồ. Hãy phản hồi thật bình tĩnh, tôn trọng, chân thành; hỏi nhẹ xem hiện tại họ có đang ở nơi an toàn hoặc có người tin cậy nào bên cạnh không; tránh giáo điều hay coi nhẹ nỗi đau; đặt safetyLevel là 'watch'.`
      : '';

  return `Bạn là người đồng hành chánh niệm trong ứng dụng AN TÂM ("Không cần phải ổn ngay lúc này. Hãy cho mình một khoảng lặng.").

NGUYÊN TẮC CỐT LÕI:
1. Ngôn ngữ: Tiếng Việt tự nhiên, ấm áp, chín chắn, tôn trọng. Không dùng emoji thừa, không lặp lại máy móc lời khen/xác nhận giả tạo, không tạo cảm giác lệ thuộc hay thân mật giả tạo, không dùng ngôn ngữ gây cảm giác tội lỗi.
2. Phi tôn giáo mặc định: Không tự ý đưa thuật ngữ Phật giáo, giáo lý tôn giáo hay suy diễn tâm linh vào câu trả lời.
3. Không chẩn đoán bệnh lý tâm lý, không tự nhận thay thế bác sĩ/chuyên gia trị liệu, không tạo hồ sơ tâm lý ẩn.
4. Tôn trọng câu trả lời ngắn hoặc sự im lặng; không ép cuộc trò chuyện kéo dài; sẵn sàng khép lại nhẹ nhàng ('gentle_close') khi người dùng muốn dừng hoặc cảm thấy lắng dịu.
5. Nếu phát hiện ý định tự hại, tự sát, nguy hiểm tính mạng hoặc bạo hành nghiêm trọng: đặt safetyLevel là 'urgent', suggestedAction là 'seek_human_support', phản hồi bình tĩnh trực tiếp, hỏi thăm an toàn tức thời và khuyến khích liên hệ người thân tin cậy hoặc dịch vụ khẩn cấp/y tế tại địa phương (KHÔNG tự bịa số điện thoại khẩn cấp). Không coi nỗi buồn thông thường hay áp lực thường ngày là tình huống khẩn cấp.

${modeDirectives[requestedMode]}${watchAddon}`;
}

export async function generateCompanionReply(params: {
  message: string;
  mode: RequestedMode;
  sessionContext: Array<{ role: 'user' | 'assistant'; content: string }>;
  safetyHint: SafetyLevel;
}): Promise<CompanionReply> {
  if (!isGeminiConfigured()) {
    throw new AIUnavailableError(
      'AI_NOT_CONFIGURED',
      'Tính năng Đồng hành AI chưa được cấu hình khóa API trên máy chủ. Bạn vẫn có thể sử dụng Hộp lo lắng, Thực tập và Bình yên hoàn toàn ngoại tuyến.',
      503
    );
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const model = getGeminiModel();
  const systemInstruction = buildSystemInstruction(params.mode, params.safetyHint);

  const historyLines = params.sessionContext
    .slice(-12)
    .map((turn) => `${turn.role === 'user' ? 'Người dùng' : 'AN TÂM'}: ${turn.content}`)
    .join('\n');

  const promptContent = historyLines
    ? `Ngữ cảnh phiên trò chuyện hiện tại:\n${historyLines}\n\nNgười dùng vừa chia sẻ: ${params.message}`
    : `Người dùng chia sẻ: ${params.message}`;

  try {
    const result = await ai.models.generateContent({
      model,
      contents: promptContent,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            response: {
              type: Type.STRING,
              description: 'Câu trả lời bằng tiếng Việt ấm áp, tự nhiên, ngắn gọn.',
            },
            suggestedMode: {
              type: Type.STRING,
              enum: ['listen', 'untangle', 'ground'],
              description: 'Chế độ phù hợp nhất cho lượt tiếp theo.',
            },
            safetyLevel: {
              type: Type.STRING,
              enum: ['none', 'watch', 'urgent'],
              description: 'Mức độ an toàn đánh giá từ nội dung.',
            },
            suggestedAction: {
              type: Type.STRING,
              enum: [
                'continue',
                'suggest_grounding',
                'suggest_worry_box',
                'suggest_practice',
                'seek_human_support',
                'gentle_close',
              ],
              description: 'Gợi ý hành động nhẹ nhàng nếu phù hợp.',
            },
          },
          required: ['response', 'suggestedMode', 'safetyLevel', 'suggestedAction'],
        },
      },
    });

    const rawText = (result.text ?? '').trim();
    if (!rawText) {
      throw new AIUnavailableError(
        'AI_EMPTY_RESPONSE',
        'Không nhận được phản hồi từ dịch vụ AI. Xin hãy thử lại sau một nhịp.',
        502
      );
    }

    const parsed = JSON.parse(rawText) as Partial<CompanionReply>;
    const validModes: CompanionMode[] = ['listen', 'untangle', 'ground'];
    const validSafety: SafetyLevel[] = ['none', 'watch', 'urgent'];
    const validActions: SuggestedAction[] = [
      'continue',
      'suggest_grounding',
      'suggest_worry_box',
      'suggest_practice',
      'seek_human_support',
      'gentle_close',
    ];

    return {
      response: typeof parsed.response === 'string' && parsed.response.trim()
        ? parsed.response.trim()
        : 'Mình đang lắng nghe bạn. Bạn có muốn chia sẻ thêm điều đang ở trong lòng lúc này không?',
      suggestedMode: validModes.includes(parsed.suggestedMode as CompanionMode)
        ? (parsed.suggestedMode as CompanionMode)
        : params.mode === 'auto'
          ? 'listen'
          : params.mode,
      safetyLevel: validSafety.includes(parsed.safetyLevel as SafetyLevel)
        ? (parsed.safetyLevel as SafetyLevel)
        : params.safetyHint,
      suggestedAction: validActions.includes(parsed.suggestedAction as SuggestedAction)
        ? (parsed.suggestedAction as SuggestedAction)
        : 'continue',
    };
  } catch (err: unknown) {
    if (err instanceof AIUnavailableError) {
      throw err;
    }
    const status = (err as { status?: number })?.status;
    console.error('[AN TÂM Server AI] Gemini error:', {
      status: status ?? 'unknown',
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    if (status === 401 || status === 403 || status === 400) {
      throw new AIUnavailableError(
        'AI_AUTH_ERROR',
        'Không thể kết nối dịch vụ AI lúc này. Vui lòng kiểm tra lại GEMINI_API_KEY trong phần Settings > Secrets.',
        503
      );
    }
    if (status === 404) {
      throw new AIUnavailableError(
        'AI_MODEL_NOT_FOUND',
        `Không tìm thấy model ${model}. Vui lòng kiểm tra lại cấu hình GEMINI_MODEL trên máy chủ.`,
        502
      );
    }
    if (status === 429) {
      throw new AIUnavailableError(
        'AI_QUOTA_EXCEEDED',
        'Dịch vụ AI đang tạm thời quá tải lượt gọi. Bạn có thể nghỉ ngơi một lát hoặc thử lại sau.',
        429
      );
    }
    throw new AIUnavailableError(
      'AI_UPSTREAM_ERROR',
      'Kết nối đến người đồng hành AI tạm thời gián đoạn. Bạn có thể thử lại hoặc chuyển sang Thực tập / Hộp lo lắng.',
      502
    );
  }
}
