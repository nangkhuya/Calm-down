import test from 'node:test';
import assert from 'node:assert/strict';
import { ChatRequestSchema } from './validation.ts';

test('ChatRequestSchema accepts valid Vietnamese request', () => {
  const parsed = ChatRequestSchema.safeParse({
    message: 'Hôm nay mình thấy hơi lo lắng.',
    mode: 'listen',
    sessionContext: [{ role: 'user', content: 'Xin chào' }],
    language: 'vi-VN',
  });
  assert.equal(parsed.success, true);
});

test('ChatRequestSchema rejects empty message and invalid mode', () => {
  const empty = ChatRequestSchema.safeParse({ message: '   ', mode: 'listen' });
  assert.equal(empty.success, false);

  const badMode = ChatRequestSchema.safeParse({ message: 'Xin chào', mode: 'diagnose' });
  assert.equal(badMode.success, false);
});
