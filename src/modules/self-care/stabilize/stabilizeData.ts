import type {
  StabilizeExerciseId,
  StabilizeExerciseMeta,
} from '../../../types/selfCare.ts';

export const STABILIZE_EXERCISES: StabilizeExerciseMeta[] = [
  {
    id: 'grounding_54321',
    title: 'Grounding 5-4-3-2-1',
    shortTitle: '5-4-3-2-1',
    approach: 'Grounding',
    durationHint: '1–2 phút',
    description:
      'Đưa sự chú ý quay lại căn phòng và hiện tại thông qua 5 giác quan. Chỉ cần chạm để xác nhận từng mục, không cần gõ chữ.',
    shortDescription: 'Nhìn 5 · Chạm 4 · Nghe 3 · Ngửi 2 · Nếm 1.',
  },
  {
    id: 'long_exhale_breathing',
    title: 'Thở với nhịp thở ra dài hơn hít vào',
    shortTitle: 'Thở 4-6 / 4-8',
    approach: 'Điều hòa nhịp thở',
    durationHint: '1 / 3 / 5 phút',
    description:
      'Kéo dài hơi thở ra nhẹ nhàng (nhịp 4-6 hoặc 4-8) để giúp hệ thần kinh lắng dịu xuống.',
    shortDescription: 'Hít vào 4 giây, thở ra 6 hoặc 8 giây.',
  },
  {
    id: 'pmr',
    title: 'Thư giãn cơ tiến triển',
    shortTitle: 'Thư giãn cơ',
    approach: 'PMR',
    durationHint: '3 hoặc 10 phút',
    description:
      'Lần lượt căng nhẹ từng nhóm cơ 5 giây rồi thả lỏng hoàn toàn 10 giây để nhận ra cảm giác buông lỏng.',
    shortDescription: 'Căng nhẹ 5 giây rồi thả lỏng 10 giây.',
  },
  {
    id: 'dbt_tipp',
    title: 'Kỹ năng TIPP (DBT)',
    shortTitle: 'TIPP (DBT)',
    approach: 'DBT',
    durationHint: '2–5 phút',
    description:
      'Làm dịu trạng thái căng thẳng cao bằng cách làm mát nhẹ với nước mát, vận động ngắn, thở theo nhịp và thư giãn cơ theo cặp.',
    shortDescription: 'Làm mát nhẹ · Vận động ngắn · Thở · Thả cơ.',
  },
  {
    id: 'dbt_stop',
    title: 'Kỹ năng STOP (DBT)',
    shortTitle: 'STOP (DBT)',
    approach: 'DBT',
    durationHint: '1–2 phút',
    description:
      'Bốn bước ngắn giúp tạo một khoảng dừng an toàn trước khi phản ứng vội: Dừng lại, Lùi một bước, Quan sát, Tiếp tục có chủ ý.',
    shortDescription: 'Dừng · Lùi lại · Quan sát · Tiếp tục.',
  },
];

export function getSuggestedExercises(distressLevel: number): StabilizeExerciseId[] {
  if (distressLevel >= 7) {
    return ['long_exhale_breathing', 'dbt_tipp', 'grounding_54321'];
  }
  if (distressLevel >= 4) {
    return ['grounding_54321', 'dbt_stop', 'long_exhale_breathing'];
  }
  return ['pmr', 'long_exhale_breathing', 'dbt_stop'];
}

export interface GroundingStep {
  count: number;
  sense: string;
  prompt: string;
  shortPrompt: string;
}

export const GROUNDING_54321_STEPS: GroundingStep[] = [
  {
    count: 5,
    sense: 'Nhìn thấy',
    prompt: 'Đưa mắt nhìn chậm quanh nơi bạn đang ở và chạm để đánh dấu 5 đồ vật hoặc chi tiết bạn nhìn thấy.',
    shortPrompt: 'Tìm 5 vật bạn đang nhìn thấy.',
  },
  {
    count: 4,
    sense: 'Chạm vào',
    prompt: 'Chú ý tới 4 cảm giác tiếp xúc trên cơ thể lúc này (lòng bàn chân chạm sàn, tay chạm vải áo, lưng tựa ghế...).',
    shortPrompt: 'Cảm nhận 4 điểm chạm trên cơ thể.',
  },
  {
    count: 3,
    sense: 'Nghe thấy',
    prompt: 'Lắng nghe 3 âm thanh đang có mặt xung quanh bạn, dù rất nhỏ hay ở xa.',
    shortPrompt: 'Lắng nghe 3 âm thanh xung quanh.',
  },
  {
    count: 2,
    sense: 'Ngửi thấy',
    prompt: 'Nhận diện 2 mùi hương hoặc mùi không khí tự nhiên quanh bạn lúc này.',
    shortPrompt: 'Nhận biết 2 mùi quanh bạn.',
  },
  {
    count: 1,
    sense: 'Nếm',
    prompt: 'Chú ý tới 1 vị đang có trong miệng, hoặc nhấp một ngụm nước mát nhẹ nhàng.',
    shortPrompt: 'Chú ý 1 vị trong miệng hoặc ngụm nước.',
  },
];

export const PMR_MUSCLE_GROUPS: Array<{
  id: string;
  name: string;
  cue: string;
  shortCue: string;
}> = [
  {
    id: 'hands',
    name: 'Bàn tay',
    cue: 'Khép nhẹ hai bàn tay lại thành nắm vừa phải trong 5 giây, rồi mở rộng các ngón tay thả lỏng.',
    shortCue: 'Nắm nhẹ bàn tay rồi thả lỏng.',
  },
  {
    id: 'forearms',
    name: 'Cẳng tay',
    cue: 'Gập nhẹ cổ tay hướng về phía mình để cảm nhận cẳng tay căng nhẹ, rồi thả xuôi tự nhiên.',
    shortCue: 'Căng nhẹ cẳng tay rồi thả xuôi.',
  },
  {
    id: 'upper_arms',
    name: 'Bắp tay',
    cue: 'Co nhẹ khuỷu tay đưa về phía vai một chút để bắp tay căng nhẹ, rồi buông thõng hai tay.',
    shortCue: 'Co nhẹ bắp tay rồi buông thõng.',
  },
  {
    id: 'shoulders',
    name: 'Vai',
    cue: 'Nhún nhẹ hai vai lên gần tai trong 5 giây, rồi hạ vai xuống thật mềm và nặng.',
    shortCue: 'Nhún nhẹ vai rồi hạ xuống.',
  },
  {
    id: 'face',
    name: 'Mặt',
    cue: 'Nhắm nhẹ mắt và nhăn nhẹ vùng trán – hàm vừa đủ cảm nhận, rồi thả lỏng toàn bộ cơ mặt và hàm.',
    shortCue: 'Nhăn nhẹ vùng mặt rồi thả lỏng hàm.',
  },
  {
    id: 'abdomen',
    name: 'Bụng',
    cue: 'Siết nhẹ cơ bụng vừa phải như chuẩn bị giữ thăng bằng, rồi thả lỏng bụng để hơi thở tự nhiên.',
    shortCue: 'Siết nhẹ bụng rồi thả lỏng.',
  },
  {
    id: 'thighs',
    name: 'Đùi',
    cue: 'Ấn nhẹ hai đùi hoặc duỗi nhẹ chân để đùi căng vừa, rồi thả lỏng hoàn toàn xuống mặt ghế/sàn.',
    shortCue: 'Căng nhẹ hai đùi rồi thả lỏng.',
  },
  {
    id: 'calves',
    name: 'Bắp chân',
    cue: 'Kéo nhẹ mũi bàn chân hướng lên phía ống chân để căng nhẹ bắp chân, rồi thả rơi tự do.',
    shortCue: 'Kéo nhẹ mũi chân rồi thả lỏng.',
  },
  {
    id: 'feet',
    name: 'Bàn chân',
    cue: 'Co nhẹ các ngón chân xuống sàn trong 5 giây, rồi duỗi mềm toàn bộ lòng bàn chân.',
    shortCue: 'Co nhẹ ngón chân rồi duỗi mềm.',
  },
];

export const PMR_SAFETY_REMINDER =
  'Lưu ý nhẹ: Chỉ căng cơ ở mức vừa nhẹ nhàng để nhận biết sự khác biệt — tuyệt đối không căng đến mức đau hay chuột rút. Nếu vùng nào đang đau hoặc chấn thương, hãy bỏ qua vùng đó.';

export interface TippCard {
  letter: 'T' | 'I' | 'P1' | 'P2';
  badge: string;
  title: string;
  shortTitle: string;
  guidance: string;
  shortGuidance: string;
  hasMovementTimer?: boolean;
  medicalCaution?: string;
}

export const TIPP_MEDICAL_WARNING =
  'Lưu ý an toàn: Hãy bỏ qua bước vận động nhanh hoặc làm mát nếu bạn có bệnh lý tim mạch, huyết áp, đang mang thai hoặc thể trạng lúc này không cho phép.';

export const TIPP_CARDS: TippCard[] = [
  {
    letter: 'T',
    badge: 'T · Nhiệt độ dịu nhẹ',
    title: 'Làm mát nhẹ bằng nước mát',
    shortTitle: 'Làm mát nhẹ',
    guidance:
      'Vỗ nhẹ nước mát thông thường (nước máy/nước mát dịu) lên mặt, trán hoặc rửa hai bàn tay và cổ tay trong 20–30 giây. Chỉ dùng nước mát dễ chịu — KHÔNG dùng đá lạnh, KHÔNG ngâm lạnh gây đau hay sốc nhiệt.',
    shortGuidance: 'Rửa mặt hoặc hai tay bằng nước mát thông thường (không dùng đá).',
    medicalCaution: 'Bỏ qua bước này nếu bạn có bệnh tim mạch hoặc không thoải mái với nước mát.',
  },
  {
    letter: 'I',
    badge: 'I · Vận động ngắn',
    title: 'Vận động nhẹ – vừa trong 1–2 phút',
    shortTitle: 'Vận động 1–2 phút',
    guidance:
      'Nếu cơ thể cho phép, hãy đứng dậy đi bộ nhanh quanh phòng, lắc nhẹ tay chân hoặc bước nhịp tại chỗ 1–2 phút để giải tỏa bớt năng lượng căng cứng.',
    shortGuidance: 'Đi bộ nhanh hoặc nhảy nhẹ tại chỗ 1–2 phút nếu thấy phù hợp.',
    hasMovementTimer: true,
    medicalCaution: 'Bỏ qua bước vận động nếu bạn có bệnh tim, đang mang thai, chóng mặt hoặc mệt nhiều.',
  },
  {
    letter: 'P1',
    badge: 'P · Thở có nhịp',
    title: 'Thở chậm với nhịp thở ra dài hơn',
    shortTitle: 'Thở có nhịp',
    guidance:
      'Ngồi hoặc đứng vững, hít vào bằng mũi đếm thầm 4 nhịp, rồi thở ra chậm qua miệng hoặc mũi đếm thầm 6 nhịp. Thực hiện 5–6 vòng theo sức của bạn.',
    shortGuidance: 'Hít vào 4 nhịp, thở ra chậm 6 nhịp trong vài vòng.',
  },
  {
    letter: 'P2',
    badge: 'P · Thư giãn cơ theo cặp',
    title: 'Thả lỏng cơ cùng nhịp thở ra',
    shortTitle: 'Thả cơ theo nhịp thở',
    guidance:
      'Khi hít vào, nhẹ nhàng nhận biết vùng vai – tay – hàm đang gồng (hoặc khẽ siết rất nhẹ). Khi thở ra, chủ động buông vai xuống, mở bàn tay và nới lỏng hàm cùng hơi thở.',
    shortGuidance: 'Hít vào nhận biết vai – tay, thở ra buông lỏng xuống.',
  },
];

export interface StopCard {
  letter: 'S' | 'T' | 'O' | 'P';
  title: string;
  shortTitle: string;
  guidance: string;
  shortGuidance: string;
}

export const STOP_CARDS: StopCard[] = [
  {
    letter: 'S',
    title: 'S — Dừng lại',
    shortTitle: 'Dừng lại',
    guidance:
      'Tạm dừng chuyển động và lời nói trong vài giây. Hãy cho phép mình đứng yên một nhịp mà chưa cần giải quyết hay trả lời ngay lúc này.',
    shortGuidance: 'Dừng tay lại vài giây. Chưa cần phản ứng ngay.',
  },
  {
    letter: 'T',
    title: 'T — Lùi một bước',
    shortTitle: 'Lùi một bước',
    guidance:
      'Tạo một khoảng trống nhỏ với tình huống (có thể rời mắt khỏi màn hình, tựa lưng ra sau hoặc bước ra chỗ thoáng) và thở tự nhiên 2–3 nhịp.',
    shortGuidance: 'Lùi khỏi tình huống một chút và thở 2–3 nhịp.',
  },
  {
    letter: 'O',
    title: 'O — Quan sát',
    shortTitle: 'Quan sát',
    guidance:
      'Nhẹ nhàng điểm qua 3 điều đang có mặt: (1) Cơ thể đang căng hay mỏi ở đâu? (2) Suy nghĩ nào đang lặp lại? (3) Cảm xúc nào đang hiện diện?',
    shortGuidance: 'Nhìn lại: Cơ thể cảm thấy gì? Đầu đang nghĩ gì? Lòng thấy gì?',
  },
  {
    letter: 'P',
    title: 'P — Tiếp tục có chủ ý',
    shortTitle: 'Tiếp tục có chủ ý',
    guidance:
      'Hỏi nhẹ chính mình: "Ngay lúc này, một bước nhỏ nào là tử tế và hữu ích nhất cho mình?" — dù chỉ là uống một ngụm nước hay nghỉ 5 phút.',
    shortGuidance: 'Chọn một bước nhỏ tử tế nhất cho mình lúc này.',
  },
];
