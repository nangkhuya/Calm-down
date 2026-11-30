import { Router } from 'express';
import { isGeminiConfigured, getGeminiModel } from '../config/geminiConfig.ts';
import { createRateLimiter } from '../middleware/rate-limit.ts';
import { ChatRequestSchema } from '../middleware/validation.ts';
import { AIUnavailableError, generateCompanionReply } from '../services/gemini.ts';
import { assessSafetyRisk, maxSafetyLevel } from '../services/safety.ts';

export const aiRouter = Router();

const chatRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});

aiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    aiConfigured: isGeminiConfigured(),
    model: getGeminiModel(),
  });
});

aiRouter.post('/ai/chat', chatRateLimiter, async (req, res) => {
  const parsed = ChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'INVALID_INPUT',
      message: parsed.error.issues[0]?.message || 'Dữ liệu gửi lên chưa hợp lệ.',
    });
    return;
  }

  const { message, mode, sessionContext } = parsed.data;
  const recentUserMessages = sessionContext
    .filter((item) => item.role === 'user')
    .map((item) => item.content);

  // Layered safety safeguard independent of LLM prompt
  const safety = assessSafetyRisk(message, recentUserMessages);
  if (safety.safetyLevel === 'urgent' && safety.crisisResponse) {
    res.json(safety.crisisResponse);
    return;
  }

  try {
    const reply = await generateCompanionReply({
      message,
      mode,
      sessionContext,
      safetyHint: safety.safetyLevel,
    });

    const combinedSafety = maxSafetyLevel(safety.safetyLevel, reply.safetyLevel);
    res.json({
      ...reply,
      safetyLevel: combinedSafety,
      suggestedAction:
        combinedSafety === 'urgent' ? 'seek_human_support' : reply.suggestedAction,
    });
  } catch (err: unknown) {
    if (err instanceof AIUnavailableError) {
      res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
      });
      return;
    }

    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'Có trục trặc nhẹ khi kết nối. Bạn vui lòng thử lại sau một nhịp nhé.',
    });
  }
});
