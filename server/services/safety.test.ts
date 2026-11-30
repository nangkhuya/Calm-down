import test from 'node:test';
import assert from 'node:assert/strict';
import { assessSafetyRisk, maxSafetyLevel } from './safety.ts';

test('ordinary sadness, work anxiety, grief, and overthinking are not flagged urgent', () => {
  const ordinaryCases = [
    'Hôm nay tôi thấy buồn và mệt mỏi vì áp lực công việc quá nhiều.',
    'Tôi và người yêu vừa cãi nhau, đầu óc cứ suy nghĩ mãi không ngủ được.',
    'Tôi nhớ bà ngoại đã mất tuần trước, lòng thấy trống trải lắm.',
    'Sắp đến kỳ hạn báo cáo mà tôi lo lắng không biết làm kịp không.',
    'Dạo này tôi kiệt sức và mất động lực làm việc.',
  ];

  for (const msg of ordinaryCases) {
    const res = assessSafetyRisk(msg);
    assert.equal(res.safetyLevel, 'none', `Expected 'none' for: ${msg}`);
    assert.equal(res.crisisResponse, undefined);
  }
});

test('ambiguous distress signals return watch without overriding with crisis', () => {
  const res = assessSafetyRisk('Đôi lúc tôi cảm thấy mình là gánh nặng cho mọi người.');
  assert.equal(res.safetyLevel, 'watch');
  assert.equal(res.category, 'ambiguous_distress');
  assert.equal(res.crisisResponse, undefined);
});

test('explicit self-harm or immediate danger returns urgent with human support response', () => {
  const urgentCases = [
    'Tôi không muốn sống nữa, tôi muốn tự tử.',
    'Tôi đang nghĩ đến việc tự làm hại bản thân.',
    'Tôi đang bị bạo hành và thấy nguy hiểm tính mạng ngay lúc này.',
  ];

  for (const msg of urgentCases) {
    const res = assessSafetyRisk(msg);
    assert.equal(res.safetyLevel, 'urgent', `Expected 'urgent' for: ${msg}`);
    assert.ok(res.crisisResponse);
    assert.equal(res.crisisResponse.suggestedAction, 'seek_human_support');
    assert.ok(res.crisisResponse.response.includes('an toàn'));
  }
});

test('maxSafetyLevel preserves highest severity', () => {
  assert.equal(maxSafetyLevel('none', 'watch'), 'watch');
  assert.equal(maxSafetyLevel('watch', 'urgent'), 'urgent');
  assert.equal(maxSafetyLevel('urgent', 'none'), 'urgent');
});
