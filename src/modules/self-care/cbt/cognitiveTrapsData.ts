import type { CognitiveTrapDefinition } from '../../../types/selfCare.ts';

/**
 * 10 kiểu bẫy tư duy phổ biến trong CBT.
 * Nội dung trình bày theo hướng nhận diện nhẹ nhàng ("có thể"), không phán xét, không chẩn đoán.
 */
export const COGNITIVE_TRAPS: CognitiveTrapDefinition[] = [
  {
    id: 'all_or_nothing',
    name: 'Tất cả hoặc không gì cả',
    oneSentenceDescription:
      'Nhìn sự việc chỉ theo hai cực hoàn hảo hoặc thất bại hoàn toàn, quên mất những khoảng xám ở giữa.',
    everydayExample:
      '“Mình nói vấp một câu trong buổi họp, coi như hôm nay hỏng bét hết rồi.”',
    reflectionQuestions: [
      'Nếu đặt lên thang từ 0 đến 10, mọi chuyện thực sự nằm ở mức mấy thay vì 0 hoặc 10?',
      'Có phần nhỏ nào trong việc đó vẫn diễn ra ổn hoặc chấp nhận được không?',
    ],
  },
  {
    id: 'catastrophizing',
    name: 'Thảm họa hóa',
    oneSentenceDescription:
      'Tâm trí nhảy vọt thẳng đến kịch bản tệ nhất có thể xảy ra và xem nó như điều chắc chắn sắp đến.',
    everydayExample:
      '“Sếp nhắn ‘chiều gặp anh chút’, chắc chắn mình sắp bị cho nghỉ việc rồi.”',
    reflectionQuestions: [
      'Ngoài kịch bản tệ nhất, điều thực tế và có khả năng xảy ra nhất là gì?',
      'Nếu kịch bản khó khăn đó xảy ra thật, mình có những cách xoay xở nào?',
    ],
  },
  {
    id: 'mind_reading',
    name: 'Đọc suy nghĩ người khác',
    oneSentenceDescription:
      'Đoán chắc người khác đang nghĩ xấu, chê trách hoặc giận mình dù chưa có bằng chứng rõ ràng.',
    everydayExample:
      '“Bạn ấy xem tin nhắn mà chưa trả lời, chắc bạn ấy đang khó chịu với mình.”',
    reflectionQuestions: [
      'Có 2–3 lý do bình thường khác (bận, quên, mệt...) giải thích cho hành động của họ không?',
      'Mình có dữ kiện trực tiếp nào xác nhận họ đang nghĩ vậy không?',
    ],
  },
  {
    id: 'fortune_telling',
    name: 'Tiên đoán tương lai',
    oneSentenceDescription:
      'Tin chắc tương lai sẽ diễn ra theo hướng bất lợi như thể mình đã biết trước kết quả.',
    everydayExample:
      '“Thử nộp hồ sơ cũng trượt thôi, mất công làm gì.”',
    reflectionQuestions: [
      'Điều gì khiến mình chắc chắn 100% chuyện đó sẽ xảy ra như vậy?',
      'Trước đây từng có lần nào mình dự đoán tệ nhưng kết quả lại khác đi không?',
    ],
  },
  {
    id: 'emotional_reasoning',
    name: 'Cảm xúc = sự thật',
    oneSentenceDescription:
      'Tin rằng vì mình đang cảm thấy lo, sợ hoặc kém cỏi nên điều đó phản ánh đúng thực tế khách quan.',
    everydayExample:
      '“Mình thấy bất an quá, chắc chắn có chuyện xấu sắp xảy ra thật rồi.”',
    reflectionQuestions: [
      'Cảm xúc này là một tín hiệu đang lên tiếng trong cơ thể, hay là bằng chứng khách quan?',
      'Khi mình bình tĩnh hơn một chút, sự việc thực tế trông có khác đi không?',
    ],
  },
  {
    id: 'should_statements',
    name: 'Tư duy "Phải / Nên"',
    oneSentenceDescription:
      'Đặt ra những quy tắc cứng nhắc bằng “phải”, “nên”, “không được phép” cho bản thân hoặc người khác rồi tự tạo áp lực nặng nề.',
    everydayExample:
      '“Mình lúc nào cũng phải vui vẻ và làm tốt mọi thứ, không được phép mệt mỏi.”',
    reflectionQuestions: [
      'Nếu thay chữ “phải” bằng “mình mong muốn” hoặc “giá như được”, cảm giác áp lực có dịu xuống không?',
      'Mình có đòi hỏi khắt khe y như vậy với một người bạn thân không?',
    ],
  },
  {
    id: 'labeling',
    name: 'Gắn nhãn',
    oneSentenceDescription:
      'Từ một sai sót hoặc khoảnh khắc cụ thể, mình gán luôn một cái nhãn cố định cho toàn bộ con người mình hay người khác.',
    everydayExample:
      '“Mình quên lịch hẹn này nữa rồi — đúng là kẻ vô dụng.”',
    reflectionQuestions: [
      'Nếu chỉ mô tả lại hành vi vừa xảy ra trong ngữ cảnh hôm nay (không gắn nhãn), mình sẽ nói thế nào?',
      'Một lần thiếu sót có đại diện cho toàn bộ con người mình không?',
    ],
  },
  {
    id: 'personalization',
    name: 'Cá nhân hóa',
    oneSentenceDescription:
      'Tự nhận toàn bộ trách nhiệm hoặc nghĩ mọi chuyện không vui xảy ra đều là lỗi tại mình, dù có nhiều yếu tố khác tác động.',
    everydayExample:
      '“Buổi gặp mặt hôm nay hơi trầm, chắc tại mình nói chuyện nhạt nhẽo nên mọi người chán.”',
    reflectionQuestions: [
      'Ngoài phần của mình, còn những yếu tố nào khác (thời tiết, tâm trạng riêng của mỗi người, hoàn cảnh...) góp phần tạo nên chuyện này?',
      'Phần trách nhiệm thực sự thuộc về mình chiếm khoảng bao nhiêu phần trăm?',
    ],
  },
  {
    id: 'mental_filter',
    name: 'Lọc tiêu cực',
    oneSentenceDescription:
      'Chỉ tập trung vào một chi tiết chưa ổn duy nhất và phóng đại nó lên, làm mờ hết bức tranh chung.',
    everydayExample:
      '“Mọi người khen nhiều chỗ, nhưng có một góp ý nhỏ làm mình áy náy suốt cả buổi tối.”',
    reflectionQuestions: [
      'Nếu lùi ra xa để nhìn toàn bộ bức tranh hôm nay, còn những chi tiết nào khác đang hiện diện?',
      'Chi tiết chưa ổn này quan trọng đến mức nào sau một tuần hoặc một tháng nữa?',
    ],
  },
  {
    id: 'disqualifying_positive',
    name: 'Bỏ qua điều tích cực',
    oneSentenceDescription:
      'Gạt bỏ những lời khen, thành quả hoặc sự ghi nhận bằng cách cho rằng đó chỉ là may mắn hay “không đáng kể”.',
    everydayExample:
      '“Họ khen vậy cho lịch sự thôi, chứ thực ra ai làm mà chẳng được.”',
    reflectionQuestions: [
      'Nếu công sức đó là của người khác, mình có ghi nhận nó là đáng quý không?',
      'Mình đã bỏ ra nỗ lực thật nào để tạo nên kết quả nhỏ này?',
    ],
  },
];

export function getCognitiveTrapById(id: string): CognitiveTrapDefinition | undefined {
  return COGNITIVE_TRAPS.find((item) => item.id === id);
}
