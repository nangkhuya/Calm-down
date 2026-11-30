export interface Mn10ContemplationItem {
  number: number;
  text: string;
  paliTerm?: string;
}

export const MN10_SOURCE_LABEL = 'MN 10';
export const MN10_ROTATION_INTERVAL_MS = 30_000;

/**
 * 106 đề mục quán niệm theo Kinh Niệm Xứ (Satipaṭṭhāna Sutta · MN 10),
 * hiển thị tuần hoàn mỗi 30 giây từ mục 1 đến 106 rồi lặp lại.
 */
export const MN10_CONTEMPLATIONS: readonly Mn10ContemplationItem[] = [
  { number: 1, text: 'Trở về thân (Nhận biết hiện tại)' },
  { number: 2, text: 'Biết rõ hơi thở vào dài.' },
  { number: 3, text: 'Biết rõ hơi thở ra dài.' },
  { number: 4, text: 'Biết rõ hơi thở vào ngắn.' },
  { number: 5, text: 'Biết rõ hơi thở ra ngắn.' },
  { number: 6, text: 'Thở vào, cảm nhận toàn thân hơi thở.' },
  { number: 7, text: 'Thở ra, cảm nhận toàn thân hơi thở.' },
  { number: 8, text: 'Thở vào, làm an tịnh thân hành.' },
  { number: 9, text: 'Thở ra, làm an tịnh thân hành.' },
  { number: 10, text: 'Quán thân khi đi.' },
  { number: 11, text: 'Quán thân khi đứng.' },
  { number: 12, text: 'Quán thân khi ngồi.' },
  { number: 13, text: 'Quán thân khi nằm.' },
  { number: 14, text: 'Tỉnh giác khi đi tới, đi lui.' },
  { number: 15, text: 'Tỉnh giác khi nhìn trước, nhìn sau.' },
  { number: 16, text: 'Tỉnh giác khi co vào, duỗi ra.' },
  { number: 17, text: 'Tỉnh giác khi mang y, cầm bát.' },
  { number: 18, text: 'Tỉnh giác khi ăn, uống, nhai, nếm.' },
  { number: 19, text: 'Tỉnh giác khi đại tiện, tiểu tiện.' },
  { number: 20, text: 'Tỉnh giác khi đi, đứng, ngồi, ngủ, thức, nói, im lặng.' },
  { number: 21, text: 'Tóc - Lông - Móng - Răng - Da.' },
  { number: 22, text: 'Thịt - Gân - Xương - Tủy - Thận.' },
  { number: 23, text: 'Tim - Gan - Hoành cách mô - Lá lách - Phổi.' },
  { number: 24, text: 'Ruột - Màng ruột - Thức ăn chưa tiêu - Phân - Mật.' },
  { number: 25, text: 'Đàm - Mủ - Máu - Mồ hôi - Mỡ - Nước mắt.' },
  { number: 26, text: 'Chất nhờn - Nước miếng - Nước mũi - Dịch khớp - Nước tiểu.' },
  { number: 27, text: 'Địa đại – tính chất cứng, mềm.' },
  { number: 28, text: 'Thủy đại – tính chất kết dính, lỏng.' },
  { number: 29, text: 'Hỏa đại – tính chất nóng, lạnh.' },
  { number: 30, text: 'Phong đại – tính chất chuyển động, nâng đỡ.' },
  { number: 31, text: 'Thi thể mới chết, trương phồng, biến sắc.' },
  { number: 32, text: 'Thi thể bị các loài vật ăn.' },
  { number: 33, text: 'Thi thể còn bộ xương dính máu và thịt.' },
  { number: 34, text: 'Thi thể chỉ còn bộ xương dính máu.' },
  { number: 35, text: 'Thi thể chỉ còn bộ xương không thịt, không máu.' },
  { number: 36, text: 'Bộ xương rời rạc, nằm rải rác.' },
  { number: 37, text: 'Những khúc xương đã bạc màu như vỏ sò.' },
  { number: 38, text: 'Bộ xương chất thành đống.' },
  { number: 39, text: 'Bộ xương mục nát, trở thành bột.' },
  { number: 40, text: 'Nhận diện cảm thọ (Không bị cảm xúc cuốn đi)' },
  { number: 41, text: 'Lạc thọ – cảm giác dễ chịu.' },
  { number: 42, text: 'Khổ thọ – cảm giác khó chịu.' },
  { number: 43, text: 'Bất khổ bất lạc thọ – cảm giác trung tính.' },
  { number: 44, text: 'Có Cảm thọ thuộc thế tục (sāmisa).' },
  { number: 45, text: 'Có Cảm thọ không thuộc thế tục, mang tính xuất ly (nirāmisa).' },
  { number: 46, text: 'Biết rõ cảm thọ là cảm thọ.' },
  { number: 47, text: 'Không đồng hóa bản thân với cảm thọ.' },
  { number: 48, text: 'Không bám víu hay chống đối cảm thọ.' },
  { number: 49, text: 'Nhận diện tâm (Hiểu trạng thái tâm)' },
  { number: 50, text: 'Tâm có tham? / Tâm không tham?' },
  { number: 51, text: 'Tâm có sân? / Tâm không sân?' },
  { number: 52, text: 'Tâm có si? / Tâm không si?' },
  { number: 53, text: 'Tâm co rút, hôn trầm? / Tâm tán loạn, phóng dật?' },
  { number: 54, text: 'Tâm quảng đại? / Tâm không quảng đại?' },
  { number: 55, text: 'Tâm hữu thượng? / Tâm vô thượng?' },
  { number: 56, text: 'Tâm có định? / Tâm không định?' },
  { number: 57, text: 'Tâm giải thoát? / Tâm không giải thoát?' },
  { number: 58, text: 'Có tham, biết tâm có tham.' },
  { number: 59, text: 'Không tham, biết tâm không tham.' },
  { number: 60, text: 'Có sân, biết tâm có sân.' },
  { number: 61, text: 'Không sân, biết tâm không sân.' },
  { number: 62, text: 'Có si, biết tâm có si.' },
  { number: 63, text: 'Không si, biết tâm không si.' },
  { number: 64, text: 'Quán chiếu pháp (Phát triển tuệ giác)' },
  { number: 65, text: 'Dục tham – ham muốn, đắm nhiễm các đối tượng giác quan.' },
  { number: 66, text: 'Sân – chống đối, bực tức, ác ý.' },
  { number: 67, text: 'Hôn trầm, thụy miên – uể oải, buồn ngủ, thiếu tỉnh giác.' },
  { number: 68, text: 'Trạo cử, hối quá – bất an, dao động, lo âu, hối tiếc.' },
  { number: 69, text: 'Nghi – hoài nghi, do dự đối với con đường tu tập.' },
  { number: 70, text: 'Đang có hay không có, triền cái?' },
  { number: 71, text: 'Nguyên nhân khiến triền cái sinh khởi?' },
  { number: 72, text: 'Điều kiện khiến triền cái được đoạn trừ?' },
  { number: 73, text: 'Làm thế nào để triền cái không sinh khởi trở lại?' },
  { number: 74, text: 'Sắc uẩn – thân thể, vật chất.' },
  { number: 75, text: 'Thọ uẩn – cảm giác.' },
  { number: 76, text: 'Tưởng uẩn – nhận diện, ghi nhận.' },
  { number: 77, text: 'Hành uẩn – các tâm hành, tác ý.' },
  { number: 78, text: 'Thức uẩn – sự nhận biết.' },
  { number: 79, text: 'Mắt và các sắc.' },
  { number: 80, text: 'Tai và các tiếng.' },
  { number: 81, text: 'Mũi và các hương.' },
  { number: 82, text: 'Lưỡi và các vị.' },
  { number: 83, text: 'Thân và các xúc chạm.' },
  { number: 84, text: 'Ý và các pháp.' },
  { number: 85, text: 'Quan sát: Căn và trần.' },
  { number: 86, text: 'Quan sát: Sự sinh khởi của kiết sử.' },
  { number: 87, text: 'Quan sát: Sự đoạn trừ kiết sử.' },
  { number: 88, text: 'Quan sát: Điều kiện để kiết sử không sinh khởi trở lại.' },
  { number: 89, text: 'Niệm giác chi', paliTerm: 'Sati' },
  { number: 90, text: 'Trạch pháp giác chi', paliTerm: 'Dhamma-vicaya' },
  { number: 91, text: 'Tinh tấn giác chi', paliTerm: 'Viriya' },
  { number: 92, text: 'Hỷ giác chi', paliTerm: 'Pīti' },
  { number: 93, text: 'Khinh an giác chi', paliTerm: 'Passaddhi' },
  { number: 94, text: 'Định giác chi', paliTerm: 'Samādhi' },
  { number: 95, text: 'Xả giác chi', paliTerm: 'Upekkhā' },
  { number: 96, text: 'Mỗi giác chi, nhận biết: Đang có hay chưa có.' },
  { number: 97, text: 'Mỗi giác chi, nhận biết: Điều kiện để sinh khởi.' },
  { number: 98, text: 'Mỗi giác chi, nhận biết: Cách phát triển và làm cho viên mãn.' },
  { number: 99, text: 'Khổ đế – nhận diện sự thật về khổ.' },
  { number: 100, text: 'Tập đế – nhận diện nguyên nhân sinh khổ.' },
  { number: 101, text: 'Diệt đế – nhận diện sự chấm dứt khổ.' },
  { number: 102, text: 'Đạo đế – nhận diện con đường đưa đến chấm dứt khổ.' },
  { number: 103, text: 'Quan sát: Khổ là gì?' },
  { number: 104, text: 'Quan sát: Nguyên nhân của khổ là gì?' },
  { number: 105, text: 'Quan sát: Khổ được đoạn diệt như thế nào?' },
  { number: 106, text: 'Quan sát: Con đường thực tập nào đưa đến sự đoạn diệt khổ?' },
];

export function getNextMn10Index(currentIndex: number, total: number = MN10_CONTEMPLATIONS.length): number {
  if (total <= 0) return 0;
  return (currentIndex + 1) % total;
}

export function formatMn10PlainText(item: Mn10ContemplationItem): string {
  if (item.paliTerm) {
    return `${item.text} (${item.paliTerm}). (${MN10_SOURCE_LABEL})`;
  }
  return `${item.text} (${MN10_SOURCE_LABEL})`;
}
