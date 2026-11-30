import { z } from 'zod';

export const ChatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập điều bạn muốn chia sẻ.')
    .max(2000, 'Nội dung mỗi lượt chia sẻ tối đa 2.000 ký tự.'),
  mode: z.enum(['auto', 'listen', 'untangle', 'ground']).default('auto'),
  sessionContext: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .max(20)
    .default([]),
  language: z.literal('vi-VN').default('vi-VN'),
});

export type ChatRequestPayload = z.infer<typeof ChatRequestSchema>;
