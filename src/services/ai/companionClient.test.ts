import test from 'node:test';
import assert from 'node:assert/strict';
import { CompanionClientError, sendCompanionMessage } from './companionClient.ts';

test('sendCompanionMessage posts payload to /api/ai/chat and returns server response', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedBody = '';

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedBody = typeof init?.body === 'string' ? init.body : '';
    return new Response(
      JSON.stringify({
        response: 'Mình đang lắng nghe bạn đây.',
        suggestedMode: 'listen',
        safetyLevel: 'none',
        suggestedAction: 'continue',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const reply = await sendCompanionMessage({
      message: 'Hôm nay mình thấy hơi mệt.',
      mode: 'auto',
      sessionContext: [{ role: 'user', content: 'Xin chào' }],
    });

    assert.equal(capturedUrl, '/api/ai/chat');
    const parsedBody = JSON.parse(capturedBody);
    assert.equal(parsedBody.message, 'Hôm nay mình thấy hơi mệt.');
    assert.equal(parsedBody.mode, 'auto');
    assert.equal(parsedBody.language, 'vi-VN');
    assert.equal(reply.response, 'Mình đang lắng nghe bạn đây.');
    assert.equal(reply.suggestedMode, 'listen');
    assert.equal(reply.safetyLevel, 'none');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('sendCompanionMessage surfaces structured server error messages', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        error: 'AI_NOT_CONFIGURED',
        message: 'Tính năng Đồng hành AI chưa được cấu hình khóa API trên máy chủ.',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    )) as typeof fetch;

  try {
    await assert.rejects(
      () =>
        sendCompanionMessage({
          message: 'Xin chào',
          mode: 'listen',
          sessionContext: [],
        }),
      (err: unknown) =>
        err instanceof CompanionClientError &&
        err.code === 'AI_NOT_CONFIGURED' &&
        err.message.includes('máy chủ')
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
