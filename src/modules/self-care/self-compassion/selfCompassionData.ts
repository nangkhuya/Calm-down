export interface LetterPartGuide {
  key: 'mindfulnessPart' | 'commonHumanityPart' | 'friendKindnessPart';
  stepNumber: number;
  title: string;
  subtitle: string;
  placeholder: string;
  starterPrompts: string[];
}

export const SELF_COMPASSION_LETTER_PARTS: LetterPartGuide[] = [
  {
    key: 'mindfulnessPart',
    stepNumber: 1,
    title: '1. Ghi nhận khó khăn (Không né tránh, không phóng đại)',
    subtitle: 'Nhìn nhận nhẹ nhàng điều gì đang làm bạn thấy mệt hoặc chật vật lúc này.',
    placeholder: 'Ví dụ: Hôm nay mình thấy khá nặng nề và hụt hơi vì mọi việc dồn lại cùng lúc...',
    starterPrompts: [
      'Lúc này mình đang cảm thấy hơi nặng lòng vì...',
      'Thành thật mà nói, đoạn này thật sự không dễ với mình...',
      'Mình nhận ra cơ thể và đầu óc mình đang cần được nghỉ một chút...',
    ],
  },
  {
    key: 'commonHumanityPart',
    stepNumber: 2,
    title: '2. Ai cũng có lúc như vậy (Kết nối con người chung)',
    subtitle: 'Nhớ rằng sai sót, mệt mỏi hay lo âu là phần tự nhiên của bất kỳ ai, không phải lỗi riêng của mình.',
    placeholder: 'Ví dụ: Bất kỳ ai ở trong hoàn cảnh bận rộn và áp lực thế này cũng có thể thấy chênh vênh như mình...',
    starterPrompts: [
      'Không chỉ riêng mình — rất nhiều người khi gặp chuyện này cũng sẽ thấy chông chênh như vậy.',
      'Con người ai cũng có những ngày làm chưa trọn vẹn và cần học lại từ đầu.',
      'Mình không cần phải hoàn hảo mới xứng đáng được cảm thông.',
    ],
  },
  {
    key: 'friendKindnessPart',
    stepNumber: 3,
    title: '3. Viết như đang nói với một người bạn thân',
    subtitle: 'Nếu người bạn thân nhất của bạn đang trải qua đúng điều này, bạn sẽ nhắn cho họ điều gì ấm áp nhất?',
    placeholder: 'Ví dụ: Cậu đã cố gắng rất nhiều rồi. Hôm nay tạm nghỉ một nhịp, uống ngụm nước ấm rồi mai mình tính từng bước nhỏ nhé...',
    starterPrompts: [
      'Bạn ơi, hôm nay cậu đã làm hết sức trong khả năng của lúc này rồi.',
      'Không sao đâu nếu hôm nay mình đi chậm lại một nhịp — ngày mai mình có thể bắt đầu nhẹ nhàng lại.',
      'Mình ở đây cùng cậu, từng bước nhỏ một thôi nhé.',
    ],
  },
];

export const GRATITUDE_STARTER_EXAMPLES: string[] = [
  'Một cốc nước ấm hoặc bữa cơm ngon hôm nay',
  'Mình đã hoàn thành xong một việc nhỏ dù hơi ngại',
  'Một khoảnh khắc bầu trời đẹp hoặc cơn gió mát',
  'Mình đã kịp dừng lại hít thở khi thấy căng thẳng',
];
