export interface PracticeCue {
  atSecond: number;
  title: string;
  guidance: string;
}

export interface PracticeExercise {
  id: string;
  title: string;
  durationMinutes: number;
  durationSeconds: number;
  summary: string;
  introduction: string;
  breathingCycleSeconds: number;
  cues: PracticeCue[];
  completionMessage: string;
}

export const PRACTICE_EXERCISES: PracticeExercise[] = [
  {
    id: 'breathing-space',
    title: 'Khoảng thở',
    durationMinutes: 1,
    durationSeconds: 60,
    summary: 'Một phút dừng lại giữa guồng quay để nhận biết hơi thở tự nhiên.',
    introduction:
      'Bạn không cần cố gắng hít sâu hay thay đổi nhịp thở. Chỉ cần ngồi hoặc đứng thoải mái và để ý luồng khí đang đi vào, đi ra ngay lúc này.',
    breathingCycleSeconds: 10,
    cues: [
      {
        atSecond: 0,
        title: 'Dừng lại nhẹ nhàng',
        guidance: 'Thả lỏng đôi vai, đặt hai bàn chân chạm vững trên mặt sàn và nhận biết mình đang có mặt ở đây.',
      },
      {
        atSecond: 15,
        title: 'Theo dõi hơi thở',
        guidance: 'Cảm nhận không khí mát dịu đi vào qua cánh mũi, và hơi ấm nhẹ nhàng đi ra.',
      },
      {
        atSecond: 38,
        title: 'Mở rộng cảm nhận',
        guidance: 'Nếu tâm trí có đi lang thang sang chuyện khác, chỉ cần mỉm cười nhận biết rồi dịu dàng quay về hơi thở.',
      },
    ],
    completionMessage: 'Một phút vừa trôi qua. Bạn có thể mang sự điềm tĩnh nhỏ bé này vào bước tiếp theo của ngày.',
  },
  {
    id: 'body-awareness',
    title: 'Cảm nhận cơ thể',
    durationMinutes: 3,
    durationSeconds: 180,
    summary: 'Lắng nghe những vùng đang căng mỏi và cho phép cơ thể được nâng đỡ.',
    introduction:
      'Khi lo âu kéo dài, cơ thể thường gồng cứng mà ta không hay biết. Bài tập này mời bạn đi một vòng chậm rãi qua các vùng cơ thể, không cần ép buộc thư giãn.',
    breathingCycleSeconds: 12,
    cues: [
      {
        atSecond: 0,
        title: 'Điểm tựa vững chãi',
        guidance: 'Cảm nhận trọng lượng cơ thể đang được chiếc ghế hoặc mặt sàn nâng đỡ hoàn toàn.',
      },
      {
        atSecond: 35,
        title: 'Vùng mặt và hàm',
        guidance: 'Nhẹ nhàng tách nhẹ hai hàm răng, thả lỏng khoảng giữa hai chân mày và vùng quanh mắt.',
      },
      {
        atSecond: 75,
        title: 'Vai, cổ và lồng ngực',
        guidance: 'Để ý xem hai vai có đang nhướn lên không. Nếu có, hãy cho phép chúng hạ xuống thêm một chút theo nhịp thở ra.',
      },
      {
        atSecond: 120,
        title: 'Đôi tay và bàn chân',
        guidance: 'Cảm nhận nhiệt độ ở lòng bàn tay, các đầu ngón tay và sự tiếp xúc ấm áp của bàn chân.',
      },
      {
        atSecond: 155,
        title: 'Toàn thân hòa điệu',
        guidance: 'Nhận biết cả cơ thể như một tổng thể đang thở tự nhiên, không cần gồng giữ điều gì.',
      },
    ],
    completionMessage: 'Cảm ơn bạn đã dành ba phút lắng nghe chính cơ thể mình.',
  },
  {
    id: 'name-the-feeling',
    title: 'Gọi tên cảm xúc',
    durationMinutes: 2,
    durationSeconds: 120,
    summary: 'Nhận diện điều đang hiện diện trong lòng bằng sự tò mò dịu dàng.',
    introduction:
      'Việc gọi tên một cảm xúc giúp khoảng cách giữa bạn và cơn bão cảm xúc trở nên rộng hơn một chút. Không có cảm xúc nào là sai trái.',
    breathingCycleSeconds: 10,
    cues: [
      {
        atSecond: 0,
        title: 'Chạm vào hiện tại',
        guidance: 'Nhắm nhẹ mắt hoặc hướng ánh nhìn xuống một điểm yên tĩnh phía trước.',
      },
      {
        atSecond: 25,
        title: 'Hỏi thầm trong lòng',
        guidance: 'Ngay lúc này, cảm giác rõ rệt nhất bên trong mình là gì? Có thể là lo âu, buồn bã, bứt rứt hay chỉ là sự mệt mỏi.',
      },
      {
        atSecond: 60,
        title: 'Đặt một cái tên dịu dàng',
        guidance: 'Thử nhẩm nhẹ trong tâm trí: "À, đang có sự căng thẳng ở đây" hoặc "Đang có nỗi buồn ghé qua".',
      },
      {
        atSecond: 95,
        title: 'Cho phép nó hiện diện',
        guidance: 'Bạn không cần xua đuổi hay phân tích nó ngay lập tức. Chỉ cần ở cạnh như một người bạn điềm tĩnh.',
      },
    ],
    completionMessage: 'Bạn đã nhìn nhận cảm xúc của mình một cách trung thực và dịu dàng.',
  },
  {
    id: 'let-thoughts-pass',
    title: 'Để ý nghĩ trôi qua',
    durationMinutes: 3,
    durationSeconds: 180,
    summary: 'Quan sát dòng suy nghĩ như những đám mây lướt qua bầu trời rộng.',
    introduction:
      'Suy nghĩ chỉ là những sự kiện thoáng qua trong tâm trí, không nhất thiết là sự thật tuyệt đối hay mệnh lệnh phải làm theo.',
    breathingCycleSeconds: 12,
    cues: [
      {
        atSecond: 0,
        title: 'Làm người quan sát',
        guidance: 'Hãy hình dung bạn đang ngồi bên bờ suối tĩnh lặng hoặc dưới một vòm trời rộng mở.',
      },
      {
        atSecond: 40,
        title: 'Nhận ra dòng suy nghĩ',
        guidance: 'Mỗi khi một ý nghĩ lo toan xuất hiện, hãy nhẹ nhàng ghi nhận: "Đây là một suy nghĩ" mà không tranh luận với nó.',
      },
      {
        atSecond: 85,
        title: 'Không giữ, không đẩy',
        guidance: 'Hình dung bạn đặt ý nghĩ ấy lên một chiếc lá trôi chậm theo dòng nước hoặc một đám mây đang trôi ngang.',
      },
      {
        atSecond: 135,
        title: 'Quay về khoảng không tĩnh lặng',
        guidance: 'Dù mây có dày đến đâu, bầu trời phía sau vẫn luôn rộng mở và nguyên vẹn.',
      },
    ],
    completionMessage: 'Bạn vừa thực hành buông tay khỏi những suy nghĩ kéo dài. Bạn có thể dừng lại hoặc nghỉ ngơi thêm nếu muốn.',
  },
];

export function formatPracticeTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getActiveCue(exercise: PracticeExercise, elapsedSeconds: number): PracticeCue {
  let active = exercise.cues[0];
  for (const cue of exercise.cues) {
    if (elapsedSeconds >= cue.atSecond) {
      active = cue;
    }
  }
  return active;
}

export function getBreathingPhaseLabel(
  elapsedSeconds: number,
  cycleSeconds: number
): 'Hít vào nhẹ nhàng' | 'Thở ra chậm rãi' {
  const half = cycleSeconds / 2;
  const pos = elapsedSeconds % cycleSeconds;
  return pos < half ? 'Hít vào nhẹ nhàng' : 'Thở ra chậm rãi';
}
