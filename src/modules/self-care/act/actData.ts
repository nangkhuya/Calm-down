import type { ActValueArea } from '../../../types/selfCare.ts';

export const ACT_VALUE_AREAS: ActValueArea[] = [
  {
    id: 'family',
    name: 'Gia đình',
    description: 'Cách bạn muốn hiện diện và gắn kết với người thân trong nhà.',
    sampleIntention: 'Mình muốn lắng nghe người thân với sự kiên nhẫn và ấm áp hơn.',
    suggestedAction: 'Nhắn một tin hỏi thăm ngắn hoặc ăn cơm cùng gia đình không xem điện thoại 10 phút',
  },
  {
    id: 'friends',
    name: 'Bạn bè & Kết nối',
    description: 'Những mối quan hệ tin cậy, chia sẻ và nâng đỡ nhau.',
    sampleIntention: 'Mình muốn giữ liên lạc chân thành với những người mình quý mến.',
    suggestedAction: 'Gửi một lời hỏi thăm ngắn tới một người bạn lâu chưa trò chuyện',
  },
  {
    id: 'work_study',
    name: 'Công việc / Học tập',
    description: 'Sự tập trung, trách nhiệm hoặc điều bạn muốn trau dồi mỗi ngày.',
    sampleIntention: 'Mình muốn làm việc từng bước vững vàng, không tự ép kiệt sức.',
    suggestedAction: 'Dành 10 phút làm bước nhỏ đầu tiên của việc mình đang ngại bắt đầu',
  },
  {
    id: 'health',
    name: 'Sức khỏe thân tâm',
    description: 'Chăm sóc giấc ngủ, vận động, ăn uống và khoảng nghỉ cho cơ thể.',
    sampleIntention: 'Mình muốn đối xử dịu dàng và lắng nghe tín hiệu mệt của cơ thể.',
    suggestedAction: 'Đi bộ chậm 10 phút hoặc uống một cốc nước ấm và vươn vai',
  },
  {
    id: 'learning',
    name: 'Học hỏi & Khám phá',
    description: 'Sự tò mò lành mạnh, đọc, quan sát và học một điều mới mẻ.',
    sampleIntention: 'Mình muốn giữ niềm vui khám phá những điều nhỏ bé mà không cần hoàn hảo.',
    suggestedAction: 'Đọc 5 trang sách hoặc nghe một đoạn chia sẻ ngắn điều mình quan tâm',
  },
  {
    id: 'meaning_spiritual',
    name: 'Ý nghĩa & Chánh niệm',
    description: 'Đời sống tinh thần, sự tĩnh lặng, lòng biết ơn hoặc niềm tin sâu lắng.',
    sampleIntention: 'Mình muốn dành vài phút mỗi ngày để sống có mặt với hiện tại.',
    suggestedAction: 'Ngồi yên 5 phút quan sát hơi thở ra vào nhẹ nhàng',
  },
  {
    id: 'contribution',
    name: 'Đóng góp & Tử tế',
    description: 'Giúp đỡ người khác, chăm sóc môi trường xung quanh hay lan tỏa điều lành.',
    sampleIntention: 'Mình muốn góp một phần tử tế nhỏ bé trong khả năng của mình.',
    suggestedAction: 'Làm một việc tử tế nhỏ cho người quanh mình hoặc chăm góc cây xanh',
  },
  {
    id: 'play_rest',
    name: 'Vui chơi & Thư giãn',
    description: 'Những khoảnh khắc tận hưởng, sáng tạo, hài hước và nghỉ ngơi vô tư.',
    sampleIntention: 'Mình cho phép bản thân được nghỉ ngơi và tận hưởng niềm vui giản dị.',
    suggestedAction: 'Nghe một bài nhạc yêu thích hoặc pha trà ngồi thư giãn 10 phút',
  },
];

export const DEFUSION_STORY_EXAMPLES: string[] = [
  'Mình không đủ giỏi',
  'Mọi thứ sắp hỏng bét rồi',
  'Mình phải làm hài lòng tất cả mọi người',
  'Không ai hiểu mình cả',
];
