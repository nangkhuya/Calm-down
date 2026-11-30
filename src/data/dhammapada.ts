export interface DhammapadaVerse {
  number: number;
  chapterVi: string;
  chapterPali: string;
  verseVi: string;
  paliOpening?: string;
  reflection: string;
  translator: string;
  sourceRef: string;
}

export const DHAMMAPADA_VERSES: readonly DhammapadaVerse[] = [
  {
    number: 1,
    chapterVi: 'Phẩm Song Yếu',
    chapterPali: 'Yamakavagga',
    paliOpening: 'Manopubbaṅgamā dhammā, manoseṭṭhā manomayā...',
    verseVi:
      'Ý dẫn đầu các pháp,\nÝ làm chủ, ý tạo;\nNếu với ý ô nhiễm,\nNói lên hay hành động,\nKhổ não bước theo sau,\nNhư xe, chân vật kéo.',
    reflection:
      'Trước khi nói hoặc làm điều gì trong lúc bực bội, dừng lại một hơi thở để nhìn rõ tâm ý đang khởi lên.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 1',
  },
  {
    number: 2,
    chapterVi: 'Phẩm Song Yếu',
    chapterPali: 'Yamakavagga',
    paliOpening: 'Manopubbaṅgamā dhammā, manoseṭṭhā manomayā...',
    verseVi:
      'Ý dẫn đầu các pháp,\nÝ làm chủ, ý tạo;\nNếu với ý thanh tịnh,\nNói lên hay hành động,\nAn lạc bước theo sau,\nNhư bóng, không rời hình.',
    reflection:
      'Một ý niệm hiền lành và sáng rõ trong khoảnh khắc hiện tại tự nhiên đem lại sự nhẹ nhàng cho cả ngày.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 2',
  },
  {
    number: 5,
    chapterVi: 'Phẩm Song Yếu',
    chapterPali: 'Yamakavagga',
    paliOpening: 'Na hi verena verāni, sammantīdha kudācanaṃ...',
    verseVi:
      'Với hận diệt hận thù,\nĐời này không có được.\nKhông hận diệt hận thù,\nLà định luật ngàn thu.',
    reflection:
      'Buông một phản ứng đáp trả không phải là yếu đuối, mà là ngừng tiếp thêm củi vào ngọn lửa mệt mỏi.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 5',
  },
  {
    number: 21,
    chapterVi: 'Phẩm Không Phóng Dật',
    chapterPali: 'Appamādavagga',
    paliOpening: 'Appamādo amatapadaṃ, pamādo maccuno padaṃ...',
    verseVi:
      'Không phóng dật, đường sống,\nPhóng dật là đường chết.\nKhông phóng dật, không chết,\nPhóng dật như thây ma.',
    reflection:
      'Tỉnh thức trong từng việc nhỏ — bước chân, hơi thở, tách trà — giúp ta thật sự có mặt với sự sống.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 21',
  },
  {
    number: 33,
    chapterVi: 'Phẩm Tâm',
    chapterPali: 'Cittavagga',
    verseVi:
      'Tâm hoảng hốt dao động,\nKhó hộ trì, khó nhiếp.\nNgười trí làm tâm thẳng,\nNhư thợ tên, nắn tên.',
    reflection:
      'Khi tâm trí lao xao nhiều ngả, nhẹ nhàng đưa sự chú ý trở về cảm giác nơi thân và hơi thở đang diễn ra.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 33',
  },
  {
    number: 35,
    chapterVi: 'Phẩm Tâm',
    chapterPali: 'Cittavagga',
    verseVi:
      'Khó nắm giữ, khinh động,\nTheo các dục quay cuồng.\nLành thay, điều phục tâm!\nTâm điều, đưa an lạc.',
    reflection:
      'Không cần ép buộc tâm phải yên tức thì; chỉ cần nhận biết nó đang chạy đi và dịu dàng gọi về.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 35',
  },
  {
    number: 49,
    chapterVi: 'Phẩm Hoa',
    chapterPali: 'Pupphavagga',
    verseVi:
      'Như ong đến với hoa,\nKhông hại sắc và hương,\nUống vị ngọt rồi bay;\nBậc Thánh đi vào làng.',
    reflection:
      'Đi qua những bận rộn đời thường với thái độ nhẹ nhàng, không làm tổn thương mình và không làm tổn thương người.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 49',
  },
  {
    number: 50,
    chapterVi: 'Phẩm Hoa',
    chapterPali: 'Pupphavagga',
    verseVi:
      'Không nên nhìn lỗi người,\nNgười làm hay không làm.\nNên nhìn tự chính mình,\nCó làm hay không làm.',
    reflection:
      'Thu ánh nhìn từ việc phán xét bên ngoài quay vào chăm sóc lời nói, thái độ và phần việc của chính mình hôm nay.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 50',
  },
  {
    number: 80,
    chapterVi: 'Phẩm Hiền Trí',
    chapterPali: 'Paṇḍitavagga',
    verseVi:
      'Người dẫn nước, dẫn ngòi,\nKẻ làm tên, nắn tên,\nNgười thợ mộc uốn gỗ,\nBậc trí tự nhiếp tâm.',
    reflection:
      'Rèn luyện tâm là việc kiên nhẫn mỗi ngày, giống như người thợ lành nghề chăm chút từng đường nét nhỏ.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 80',
  },
  {
    number: 82,
    chapterVi: 'Phẩm Hiền Trí',
    chapterPali: 'Paṇḍitavagga',
    verseVi:
      'Như hồ nước sâu thẳm,\nTrong sáng, không khuấy đục,\nCũng vậy, nghe Chánh pháp,\nNgười trí tâm tịnh lạc.',
    reflection:
      'Cho phép lòng mình lắng xuống vài phút giữa ngày để những xáo trộn tự lắng như bùn trong mặt hồ tĩnh.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 82',
  },
  {
    number: 103,
    chapterVi: 'Phẩm Ngàn',
    chapterPali: 'Sahassavagga',
    verseVi:
      'Dù tại bãi chiến trường,\nThắng ngàn ngàn quân địch,\nTự thắng mình tốt hơn,\nThật chiến thắng tối thượng.',
    reflection:
      'Chiến thắng đẹp nhất hôm nay có thể chỉ là mỉm cười dừng lại trước một cơn nóng giận hay một thói quen vội vã.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 103',
  },
  {
    number: 129,
    chapterVi: 'Phẩm Hình Phạt',
    chapterPali: 'Daṇḍavagga',
    verseVi:
      'Mọi người đều sợ gươm đao,\nMọi người đều sợ sự chết.\nLấy mình làm ví dụ,\nKhông giết, không bảo giết.',
    reflection:
      'Mọi sinh linh đều mong được an toàn và bớt khổ; nhớ điều ấy giúp lời nói và ánh nhìn trở nên dịu dàng hơn.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 129',
  },
  {
    number: 165,
    chapterVi: 'Phẩm Tự Ngã',
    chapterPali: 'Attavagga',
    verseVi:
      'Tự mình làm điều ác,\nTự mình làm nhiễm ô.\nTự mình không làm ác,\nTự mình làm thanh tịnh.\nTịnh, không tịnh tự mình,\nKhông ai thanh tịnh ai.',
    reflection:
      'Mỗi lựa chọn nhỏ hôm nay — giữ tâm ngay thẳng và tử tế — đều nằm trong tay chính mình.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 165',
  },
  {
    number: 183,
    chapterVi: 'Phẩm Phật Đà',
    chapterPali: 'Buddhavagga',
    paliOpening: 'Sabbapāpassa akaraṇaṃ, kusalassa upasampadā...',
    verseVi:
      'Không làm mọi điều ác,\nThành tựu các hạnh lành,\nTâm ý giữ trong sạch,\nChính lời chư Phật dạy.',
    reflection:
      'Tránh gây tổn thương, gieo thêm một việc lành và giữ lòng sáng trong — ba bước giản dị cho cả một ngày.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 183',
  },
  {
    number: 197,
    chapterVi: 'Phẩm An Lạc',
    chapterPali: 'Sukhavagga',
    verseVi:
      'Vui thay chúng ta sống,\nKhông hận giữa hận thù!\nGiữa những người thù hận,\nTa sống không hận thù.',
    reflection:
      'Giữ được lòng bình an không oán trách giữa những va chạm xung quanh là món quà lớn nhất ta tặng cho chính mình.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 197',
  },
  {
    number: 204,
    chapterVi: 'Phẩm An Lạc',
    chapterPali: 'Sukhavagga',
    paliOpening: 'Ārogyaparamā lābhā, santuṭṭhiparamaṃ dhanaṃ...',
    verseVi:
      'Không bệnh, lợi tối thượng,\nBiết đủ, tiền tối thượng,\nThành tín, bạn tối thượng,\nNiết-bàn, lạc tối thượng.',
    reflection:
      'Thở vào biết mình còn hơi thở lành, biết đủ với những gì đang có ngay lúc này là một sự giàu có thầm lặng.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 204',
  },
  {
    number: 223,
    chapterVi: 'Phẩm Phẫn Nộ',
    chapterPali: 'Kodhavagga',
    paliOpening: 'Akkodhena jine kodhaṃ, asādhuṃ sādhunā jine...',
    verseVi:
      'Lấy không giận thắng giận,\nLấy thiện thắng không thiện,\nLấy thí thắng xan tham,\nLấy chơn thắng hư ngụy.',
    reflection:
      'Chuyển hóa cơn giận bằng sự điềm tĩnh và lòng chân thành giúp ta không đánh mất sự bình yên của mình.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 223',
  },
  {
    number: 277,
    chapterVi: 'Phẩm Đạo',
    chapterPali: 'Maggavagga',
    paliOpening: 'Sabbe saṅkhārā aniccāti, yadā paññāya passati...',
    verseVi:
      '“Tất cả hành vô thường”,\nVới tuệ quán thấy vậy,\nĐau khổ được nhàm chán,\nChính con đường thanh tịnh.',
    reflection:
      'Nhìn thấy mọi cảm xúc và hoàn cảnh đều đang đổi thay giúp ta bớt bám chặt vào nỗi lo thoáng qua.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 277',
  },
  {
    number: 290,
    chapterVi: 'Phẩm Tạp Lục',
    chapterPali: 'Pakiṇṇakavagga',
    verseVi:
      'Nếu từ bỏ lạc nhỏ,\nThấy được lạc lớn hơn,\nBậc trí bỏ lạc nhỏ,\nThấy được lạc lớn hơn.',
    reflection:
      'Đôi khi buông một thỏa mãn nhất thời giúp giữ lại sự thảnh thơi sâu xa và lâu dài hơn cho tâm trí.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 290',
  },
  {
    number: 328,
    chapterVi: 'Phẩm Voi',
    chapterPali: 'Nāgavagga',
    verseVi:
      'Nếu được bạn hiền trí,\nĐáng sống chung, hạnh lành,\nNhiếp phục mọi hiểm nạn,\nHoan hỷ, chánh niệm sống.',
    reflection:
      'Trân trọng những người bạn thiện lành quanh mình và cũng tập làm một người bạn điềm tĩnh cho chính mình.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 328',
  },
  {
    number: 361,
    chapterVi: 'Phẩm Tỷ-kheo',
    chapterPali: 'Bhikkhuvagga',
    verseVi:
      'Lành thay, hộ trì thân!\nLành thay, hộ trì lời!\nLành thay, hộ trì ý!\nLành thay, hộ tất cả!\nTỷ-kheo hộ tất cả,\nThoát khỏi mọi khổ đau.',
    reflection:
      'Chăm sóc cử chỉ, lời nói và ý nghĩ với sự tỉnh giác nhẹ nhàng là cách bảo vệ bình an bền vững nhất.',
    translator: 'HT. Thích Minh Châu',
    sourceRef: 'Tiểu Bộ Kinh (Khuddaka Nikāya) · KN Dhp 361',
  },
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getCycleOrder(cycle: number, count: number): number[] {
  const indices = Array.from({ length: count }, (_, idx) => idx);
  const rand = mulberry32(cycle * 0x9e3779b1 + 0x243f6a88);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

/**
 * Picks one Dhammapada verse per local calendar day using a deterministic
 * cycle-shuffled order so each day shows a distinct pseudo-random verse
 * without immediate repeats.
 */
export function getDailyDhammapadaVerse(date: Date = new Date()): DhammapadaVerse {
  const count = DHAMMAPADA_VERSES.length;
  const dayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
  );
  const cycle = Math.floor(dayNumber / count);
  const posInCycle = ((dayNumber % count) + count) % count;

  const indices = getCycleOrder(cycle, count);
  if (count > 1) {
    const prevOrder = getCycleOrder(cycle - 1, count);
    if (indices[0] === prevOrder[count - 1]) {
      [indices[0], indices[1]] = [indices[1], indices[0]];
    }
  }

  return DHAMMAPADA_VERSES[indices[posInCycle] ?? 0];
}
