export interface SenseMapping {
  pair: string;
  description: string;
}

export interface DailyMindfulnessExercise {
  id: string;
  title: string;
  duration: string;
  summary: string;
  knowing: string;
  steps: string[];
  notes: string[];
  senses?: SenseMapping[];
}

export const DAILY_MINDFULNESS_SECTION = {
  title: 'Chánh niệm trong sinh hoạt',
  subtitle:
    'Đưa sự biết vào những việc quen thuộc mỗi ngày: ăn, đi, nói, làm việc, dùng điện thoại.',
  disclaimer:
    'Các bài này không thay thế điều trị tâm lý. Nếu bài nào gây khó chịu, bạn có thể dừng lại bất cứ lúc nào.',
};

export const DAILY_MINDFULNESS_EXERCISES: DailyMindfulnessExercise[] = [
  {
    id: 'an',
    title: 'Ăn có biết',
    duration: '5 phút',
    summary: 'Biết đang ăn, nhai, nếm, ngay từ những miếng đầu tiên.',
    knowing: 'Biết đang ăn, nhai, nếm.',
    steps: [
      'Trước khi ăn, dừng lại một chút. Thở vào, thở ra ba hơi, biết mình sắp ăn.',
      'Nhìn món ăn trước mặt: màu sắc, hình dạng. Ngửi mùi hương, nếu có.',
      'Đưa miếng đầu tiên vào miệng. Biết đang ăn. Chưa vội nhai.',
      'Nhai chậm. Biết đang nhai, biết vị đang thay đổi: mặn, ngọt, chua, đắng, béo…',
      'Biết lúc nuốt. Nếu thấy thoải mái, đặt đũa hoặc muỗng xuống rồi mới ăn miếng kế tiếp.',
      "Khi tâm nghĩ chuyện khác, chỉ cần biết 'tâm đang nghĩ', rồi nhẹ nhàng quay lại với việc ăn. Làm vậy với vài miếng đầu, hoặc lâu hơn nếu bạn muốn.",
    ],
    notes: [
      'Bài này không nhằm ăn ít đi, kiểm soát việc ăn hay thay đổi cân nặng. Nếu việc chú ý vào ăn uống khiến bạn lo lắng hoặc khó chịu, hãy dừng lại hoặc bỏ qua bài này.',
    ],
  },
  {
    id: 'uong',
    title: 'Uống một ngụm',
    duration: '2 phút',
    summary: 'Biết đang cầm, đang uống, đang nếm.',
    knowing: 'Biết đang cầm, đang uống, đang nếm.',
    steps: [
      'Cầm ly bằng hai tay. Biết nhiệt độ, sức nặng của ly.',
      'Đưa ly lên gần. Biết mùi hương, hơi ấm hoặc mát.',
      'Uống một ngụm. Giữ lại trong miệng một chút, biết vị và nhiệt độ.',
      'Biết lúc nuốt, biết dòng nước đi xuống.',
      'Đặt ly xuống, biết bàn tay đang đặt xuống.',
    ],
    notes: [],
  },
  {
    id: 'di',
    title: 'Đi có biết',
    duration: '3 phút',
    summary: 'Biết đang đi, đang chuyển động.',
    knowing: 'Biết đang đi, đang chuyển động.',
    steps: [
      'Đứng yên. Biết hai bàn chân chạm đất, biết sức nặng của thân.',
      'Bước một bước chậm. Biết nhấc chân, đưa chân, đặt chân.',
      'Biết cả thân đang chuyển động: chân, hông, hai tay đung đưa.',
      'Mắt nhìn phía trước thoải mái. Hít thở tự nhiên.',
      "Khi tâm đi xa, biết 'tâm đã đi', rồi trở về với bước chân.",
      'Cuối bài, đứng lại. Biết cơ thể đang đứng yên.',
    ],
    notes: [
      'Chọn nơi an toàn, bằng phẳng. Không thực hành khi đang băng qua đường, lái xe hoặc ở nơi đông đúc. Có thể đi với tốc độ bình thường nếu đi chậm làm bạn khó chịu. Nếu thấy choáng hoặc đau khớp, hãy ngồi xuống hoặc bỏ qua.',
    ],
  },
  {
    id: 'tu-the',
    title: 'Đứng, ngồi, nằm',
    duration: '2 phút',
    summary: 'Biết thân đang ở tư thế nào.',
    knowing: 'Biết tư thế thân đang có.',
    steps: [
      'Dừng lại. Biết thân đang đứng, đang ngồi hay đang nằm.',
      'Biết những chỗ thân chạm vào mặt đất, ghế hoặc giường.',
      'Lướt nhẹ qua cơ thể: bàn chân, đùi, lưng, vai, tay, cổ, mặt. Biết chỗ nào đang căng, chỗ nào đang thả lỏng.',
      'Nếu muốn đổi tư thế, biết ý muốn đó, rồi đổi thật chậm, biết từng chuyển động.',
      'Hít thở tự nhiên vài hơi, biết thân đang được nâng đỡ.',
    ],
    notes: [
      'Nếu chú ý vào cơ thể làm bạn khó chịu, hãy mở mắt, nhìn quanh phòng hoặc bỏ qua bài này.',
    ],
  },
  {
    id: 'noi',
    title: 'Nói và im lặng',
    duration: '2 phút',
    summary: 'Biết ý muốn nói, trạng thái tâm; biết lúc nói và lúc im lặng.',
    knowing: 'Biết ý muốn nói, trạng thái tâm. Biết hoạt động nói / im lặng.',
    steps: [
      'Trước khi nói, dừng một hơi thở. Biết ý muốn nói đang khởi lên.',
      "Hỏi nhẹ: 'Mình muốn nói điều gì? Tâm mình đang thế nào: bình thản, nôn nóng, bực, lo…?'",
      'Khi nói, biết mình đang nói: giọng, tốc độ, lời đang thốt ra.',
      "Khi dừng lại hoặc im lặng, biết 'đang im lặng', biết mình đang lắng nghe.",
      'Nếu thấy tâm nóng hoặc vội, biết điều đó. Bạn có thể chậm lại hoặc chọn im lặng.',
    ],
    notes: [
      'Có thể thực tập ngay trong lúc trò chuyện thật, không cần báo cho người đối diện.',
    ],
  },
  {
    id: 'lam-viec',
    title: 'Làm việc có biết',
    duration: '3 phút',
    summary: 'Biết tư thế, hành động và tâm đang hiện diện.',
    knowing: 'Biết tư thế, hành động và tâm đang hiện diện.',
    steps: [
      'Trước khi bắt đầu một việc, dừng một hơi thở. Biết việc mình sắp làm.',
      'Biết tư thế: lưng, vai, tay, mắt đang ở đâu. Thả lỏng chỗ nào đang gồng.',
      'Biết hành động đang diễn ra: tay đang gõ, đang viết, đang rửa, đang cắt… Một việc một lúc.',
      'Biết tâm: đang chú tâm, đang lan man, đang vội hay đang bực? Chỉ cần biết, rồi quay lại việc đang làm.',
      'Sau một khoảng thời gian làm việc, dừng một hơi thở và nhìn lại tư thế.',
    ],
    notes: [],
  },
  {
    id: 'dien-thoai',
    title: 'Dùng điện thoại có biết',
    duration: '3 phút',
    summary: 'Biết ý định sử dụng, nhìn, nghe, tiếp xúc, cảm thọ và phản ứng.',
    knowing: 'Biết ý định sử dụng, nhìn, nghe, tiếp xúc, cảm thọ và phản ứng.',
    steps: [
      "Trước khi mở điện thoại, dừng một hơi thở. Biết ý định: 'Mình mở để làm gì?'",
      'Cầm điện thoại. Biết bàn tay đang chạm, biết sức nặng, nhiệt độ, độ rung nếu có.',
      'Biết mắt đang nhìn gì: hình ảnh, màu sắc, chữ. Biết tai đang nghe gì: âm thanh, thông báo.',
      'Biết cảm thọ đang khởi lên: dễ chịu, khó chịu hay trung tính.',
      'Biết phản ứng của tâm: muốn xem thêm, bực, so sánh, sợ bỏ lỡ, hay thờ ơ… Chỉ biết, chưa cần xử lý.',
      'Chọn có chủ ý: tiếp tục với ý định ban đầu, hoặc đặt điện thoại xuống và thở.',
    ],
    notes: [
      'Bài này không nhằm ép bạn bỏ điện thoại hay đo thời gian màn hình. Chỉ để biết mình đang dùng nó như thế nào.',
    ],
    senses: [
      {
        pair: 'Nhãn – Sắc',
        description: 'mắt thấy hình ảnh, màu sắc, chữ trên màn hình',
      },
      {
        pair: 'Nhĩ – Thanh',
        description: 'tai nghe âm thanh, thông báo, giọng nói',
      },
      {
        pair: 'Tỷ – Hương',
        description: 'mũi ngửi (thường ít liên quan khi dùng điện thoại)',
      },
      {
        pair: 'Thiệt – Vị',
        description: 'lưỡi nếm (thường ít liên quan khi dùng điện thoại)',
      },
      {
        pair: 'Thân – Xúc',
        description: 'thân chạm, cầm, rung, nhiệt độ, sức nặng',
      },
      {
        pair: 'Ý – Pháp',
        description: 'ý khởi lên suy nghĩ, ý muốn, cảm thọ và phản ứng',
      },
    ],
  },
  {
    id: 'tam-rua',
    title: 'Tắm rửa có biết',
    duration: '3 phút',
    summary: 'Biết nước, biết thân, biết cảm giác đang có.',
    knowing: 'Biết nước, biết thân, biết cảm giác đang có.',
    steps: [
      'Trước khi mở nước, dừng một hơi thở.',
      'Khi nước chạm da, biết nhiệt độ, biết dòng nước mạnh hay nhẹ.',
      'Biết bàn tay đang xoa, biết xà phòng, biết mùi hương.',
      'Khi tâm nghĩ đến việc sắp tới, biết rồi quay lại cảm giác của nước trên da.',
      'Khi lau khô, biết khăn chạm vào da.',
    ],
    notes: [],
  },
  {
    id: 'lang-nghe',
    title: 'Lắng nghe âm thanh',
    duration: '2 phút',
    summary: 'Biết tai đang nghe; âm thanh đến rồi đi.',
    knowing: 'Biết tai đang nghe; âm thanh đến rồi đi.',
    steps: [
      'Dừng lại. Để tai mở ra.',
      'Nghe âm thanh xa nhất mà bạn nhận ra. Rồi nghe âm thanh gần nhất. Hoặc lắng nghe vô thanh (sự im lặng).',
      'Không cần đặt tên, chỉ nghe như là âm thanh. Biết âm thanh đến rồi đi.',
      'Khi tâm bắt đầu kể chuyện về âm thanh (thích, ghét, đoán nguồn gốc), biết điều đó rồi quay lại nghe.',
      'Kết thúc: nhìn quanh một lượt, biết mình đang có mặt ở đây.',
    ],
    notes: [],
  },
];

export function parseDurationMinutes(duration: string): number {
  const match = duration.match(/(\d+)/);
  if (!match) return 2;
  const mins = Number.parseInt(match[1], 10);
  return Number.isFinite(mins) && mins > 0 ? mins : 2;
}

export function parseDurationSeconds(duration: string): number {
  return parseDurationMinutes(duration) * 60;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
