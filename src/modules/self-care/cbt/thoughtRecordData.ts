export interface ThoughtRecordStepMeta {
  step: number;
  title: string;
  shortTitle: string;
  prompt: string;
  helper: string;
}

export const THOUGHT_RECORD_STEPS: ThoughtRecordStepMeta[] = [
  {
    step: 1,
    title: '1. Tình huống',
    shortTitle: 'Tình huống',
    prompt: 'Chuyện gì đã xảy ra ngay lúc đó?',
    helper:
      'Hãy viết ngắn gọn, khách quan như ống kính máy quay ghi lại: khi nào, ở đâu, ai đã nói hoặc làm gì — chưa cần diễn giải đúng sai.',
  },
  {
    step: 2,
    title: '2. Cảm xúc & Cường độ (trước)',
    shortTitle: 'Cảm xúc trước',
    prompt: 'Lúc đó bên trong bạn xuất hiện cảm xúc nào và mạnh khoảng bao nhiêu?',
    helper: 'Chọn tối đa 3 cảm xúc gần nhất và kéo thanh trượt từ 0 đến 10.',
  },
  {
    step: 3,
    title: '3. Suy nghĩ tự động',
    shortTitle: 'Suy nghĩ tự động',
    prompt: 'Trong đầu bạn lúc đó lướt qua những câu nói hoặc hình ảnh nào?',
    helper:
      'Bạn có thể thêm nhiều suy nghĩ, chọn ra 1 "suy nghĩ nóng nhất" (gây bứt rứt nhiều nhất) và đánh dấu mức tin vào nó (0–100%).',
  },
  {
    step: 4,
    title: '4. Bằng chứng ủng hộ suy nghĩ',
    shortTitle: 'Bằng chứng ủng hộ',
    prompt: 'Có những dữ kiện thực tế nào khiến bạn tin vào suy nghĩ nóng nhất đó?',
    helper:
      'Cố gắng ghi lại các sự kiện quan sát được (ví dụ lời nói, hành động cụ thể) thay vì suy đoán.',
  },
  {
    step: 5,
    title: '5. Bằng chứng phản bác & Gợi ý xoay vòng',
    shortTitle: 'Bằng chứng phản bác',
    prompt: 'Có những dữ kiện nào chưa khớp hoặc cho thấy một khả năng khác nhẹ hơn không?',
    helper:
      'Bạn có thể xoay vòng các câu hỏi gợi ý bên dưới để tự tìm thêm góc nhìn rộng rãi hơn.',
  },
  {
    step: 6,
    title: '6. Suy nghĩ cân bằng hơn',
    shortTitle: 'Góc nhìn cân bằng',
    prompt: 'Sau khi nhìn cả hai phía, bạn muốn viết lại bằng lời của chính mình thế nào?',
    helper:
      'Không cần tô hồng cho vui — chỉ cần một câu thực tế, công bằng và dịu dàng với bản thân hơn.',
  },
  {
    step: 7,
    title: '7. Đánh giá lại',
    shortTitle: 'Đánh giá lại',
    prompt: 'Ngay lúc này, cảm xúc ban đầu và mức tin vào suy nghĩ cũ đang ở mức nào?',
    helper:
      'Mục tiêu không phải ép con số về 0. Dù giảm một chút hay giữ nguyên, bạn cũng đã dừng lại quan sát rất kỹ rồi.',
  },
];

export const COUNTER_EVIDENCE_PROMPTS: string[] = [
  'Nếu bạn thân gặp chuyện này, mình sẽ nói gì với bạn ấy?',
  'Có cách nhìn khác nào hợp lý và nhẹ nhàng hơn cho cùng tình huống này không?',
  'Điều tệ nhất / tốt nhất / thực tế nhất có thể xảy ra là gì?',
  'Chuyện này còn quan trọng y như bây giờ sau 1 tuần hoặc 1 năm nữa không?',
  'Mình có đang lẫn lộn giữa một suy đoán và một sự thật đã được kiểm chứng không?',
];

export const THOUGHT_RECORD_TRAP_DISCLAIMER =
  'Lưu ý: Các thẻ dưới đây chỉ để bạn tự tham khảo. Bạn có thể tự chọn thẻ nếu thấy "có thể" phù hợp với suy nghĩ vừa viết — ứng dụng không tự động phân tích hay kết luận.';
