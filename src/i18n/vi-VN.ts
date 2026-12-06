import type { MoodState, SanctuaryTrackConfig } from '../types/index.ts';

export const VI_COPY = {
  brand: {
    name: 'AN TÂM',
    subtitleEn: 'A LITTLE SPACE TO LET GO',
    tagline: 'Một khoảng lặng dành cho tâm trí.',
    philosophy: 'Không cần phải ổn ngay lúc này. Hãy cho mình một khoảng lặng.',
  },
  welcome: {
    title: 'An Tâm',
    greetingPrefix: 'Xứ sở của ',
    greetingEmphasis: 'giây phút hiện tại',
    greetingSuffix: 'chào đón bạn',
    orbitPhrase: 'Xứ sở của giây phút hiện tại chào đón bạn',
    threeMarks: ['vô thường', 'bất toại', 'vô ngã'] as const,
    enterAction: 'Bước vào khoảng lặng',
  },
  nav: {
    home: 'Trang chủ',
    worryBox: 'Hộp lo lắng',
    companion: 'Đồng hành',
    practice: 'Thực tập',
    sanctuary: 'Bình yên',
    mood: 'Cảm xúc',
    reminders: 'Nhắc lịch',
    care: 'Vườn Tâm',
    privacy: 'Riêng tư',
  },
  home: {
    supportiveMessages: [
      'Chậm lại một chút. Bạn không cần phải vội.',
      'Mọi suy nghĩ đến rồi đi, bạn chỉ cần quan sát nhẹ nhàng.',
      'Hít vào một hơi vừa đủ, thở ra buông lỏng đôi vai.',
      'Khoảng lặng này thuộc về riêng bạn, không có điều gì cần vội vã.',
    ],
    checkInTitle: 'Ngay lúc này, lòng bạn đang thế nào? Người ổn không?',
    checkInSubtitle: 'Chỉ cần nhận diện nhẹ nhàng, không cần đánh giá đúng hay sai.',
    cards: [
      {
        to: '/care/worry-time',
        title: 'Hộp lo lắng & Giờ lo âu',
        description: 'Viết ra điều đang nặng lòng, gấp gọn và đặt sang một bên trong Vườn Tâm.',
        action: 'Mở hộp',
      },
      {
        to: '/companion',
        title: 'Đồng hành',
        description: 'Trò chuyện cùng không gian lắng nghe, gỡ rối suy nghĩ và tiếp đất.',
        action: 'Trò chuyện',
      },
      {
        to: '/practice',
        title: 'Thực tập',
        description: 'Những bài tập ngắn từ 1 đến 3 phút để quay về hơi thở và thân tâm.',
        action: 'Bắt đầu',
      },
      {
        to: '/sanctuary',
        title: 'Bình yên',
        description: 'Âm thanh mưa đêm, rừng trúc, suối nguồn và góc trà tĩnh lặng.',
        action: 'Lắng nghe',
      },
    ],
  },
  worryBox: {
    title: 'Hộp lo lắng',
    subtitle: 'Tạm đặt xuống những suy nghĩ đang chiếm lấy tâm trí bạn.',
    invitation: 'Có điều gì đang khiến lòng bạn nặng trĩu?',
    placeholder: 'Viết xuống bất cứ điều gì bạn đang nghĩ lúc này. Không cần mạch lạc hay hoàn hảo...',
    storageHeading: 'Sau khi gấp tờ giấy này, bạn muốn xử lý thế nào?',
    storageOptions: [
      {
        id: 'ephemeral' as const,
        label: 'Cất đi, không lưu nội dung',
        hint: 'Chỉ gấp giấy cho nhẹ lòng, nội dung hoàn toàn không được lưu lại ở bất kỳ đâu.',
      },
      {
        id: 'saved' as const,
        label: 'Cất vào hộp cá nhân',
        hint: 'Lưu riêng tư ngay trên thiết bị của bạn để khi muốn có thể mở ra xem lại.',
      },
      {
        id: 'delete_after_fold' as const,
        label: 'Xóa sau khi gấp',
        hint: 'Gấp tờ giấy lại rồi để nó tan biến ngay sau khi hộp khép nắp.',
      },
    ],
    foldButton: 'Gấp lại và đặt vào hộp',
    completionMessage: 'Điều ấy có thể vẫn còn đó. Nhưng bạn không cần phải mang nó trong tâm trí từng phút.',
    writeAnother: 'Viết điều khác',
    savedHeading: 'Những tờ giấy đã cất',
    emptySaved: 'Hộp cá nhân đang trống. Những điều bạn chọn lưu lại sẽ nằm gọn gàng tại đây.',
  },
  moods: [
    { id: 'binh_an' as MoodState, label: 'Bình an', description: 'Tâm trí lắng dịu, nhẹ nhàng' },
    { id: 'vui_ve' as MoodState, label: 'Vui vẻ', description: 'Có sự ấm áp, dễ chịu' },
    { id: 'buon' as MoodState, label: 'Buồn', description: 'Chùng xuống, có chút trống trải' },
    { id: 'lo_lang' as MoodState, label: 'Lo lắng', description: 'Bất an về điều sắp tới' },
    { id: 'cang_thang' as MoodState, label: 'Căng thẳng', description: 'Nhiều áp lực, khó thả lỏng' },
    { id: 'tuc_gian' as MoodState, label: 'Tức giận', description: 'Bứt rứt, khó chịu trong lòng' },
    { id: 'met_moi' as MoodState, label: 'Mệt mỏi', description: 'Cạn năng lượng, cần nghỉ ngơi' },
    { id: 'khong_ro' as MoodState, label: 'Không rõ cảm xúc', description: 'Mơ hồ, chưa gọi tên được' },
  ],
  companion: {
    title: 'Đồng hành',
    subtitle: 'Một không gian trò chuyện điềm tĩnh, không phán xét.',
    privacyGateTitle: 'Trước khi bạn bắt đầu trò chuyện',
    privacyGateBody:
      'Mọi dữ liệu nhật ký và cảm xúc trên AN TÂM được giữ hoàn toàn trên thiết bị của bạn. Riêng khi bạn chủ động gửi tin nhắn tại mục Đồng hành, nội dung cuộc trò chuyện trong phiên này sẽ được gửi qua máy chủ bảo mật tới dịch vụ Google Gemini AI để tạo phản hồi.',
    privacyGateNotes: [
      'AN TÂM không lưu lịch sử trò chuyện vào cơ sở dữ liệu và không ghi nhật ký nội dung bạn chia sẻ.',
      'Khi bạn đóng phiên hoặc nhấn "Làm mới phiên", nội dung trò chuyện sẽ được xóa khỏi bộ nhớ.',
      'Đồng hành AI mang tính hỗ trợ cảm xúc và nhận thức thông thường, không thay thế chẩn đoán hay điều trị y khoa.',
    ],
    privacyGateAccept: 'Tôi hiểu và bắt đầu trò chuyện',
    modes: [
      {
        id: 'auto' as const,
        label: 'Tự động',
        description: 'Để AN TÂM nhẹ nhàng điều chỉnh theo điều bạn chia sẻ',
      },
      {
        id: 'listen' as const,
        label: 'Lắng nghe',
        description: 'Chỉ lắng nghe, phản chiếu cảm xúc, không khuyên bảo vội vàng',
      },
      {
        id: 'untangle' as const,
        label: 'Gỡ rối',
        description: 'Tách bạch sự việc, suy nghĩ tự động, cảm xúc và góc nhìn mới',
      },
      {
        id: 'ground' as const,
        label: 'Tiếp đất',
        description: 'Quay về hơi thở tự nhiên, giác quan và sự có mặt hiện tại',
      },
    ],
  },
  sanctuary: {
    title: 'Bình yên',
    subtitle: 'Lắng nghe hoặc hòa trộn những thanh âm dịu nhẹ.',
    oneSutraPage: {
      buttonLabel: '1 trang kinh',
      modalTitle: 'Một trang kinh',
      modalSubtitle: 'Dừng lại một chút. Bạn muốn đọc hay lắng nghe?',
      modalFootnotePrefix: 'Nội dung từ ',
      sourceMenuLabel: 'Chọn nguồn đọc và nghe',
      sourceMenuTitle: 'Nguồn nội dung',
      sourceUnavailableHint: 'Nguồn này hiện chưa hỗ trợ chế độ này.',
      lastChoiceHint: 'Gợi ý lần trước',
      modes: {
        read: {
          label: 'Đọc',
          description: 'Thong thả đọc một trang.',
          iframeTitle: 'Trang đọc',
        },
        listen: {
          label: 'Nghe',
          description: 'Lắng nghe một trang.',
          iframeTitle: 'Trang nghe',
        },
      },
      controls: {
        back: 'Quay lại',
        minimize: 'Thu',
        minimizeAria: 'Thu gọn vào mép màn hình để tiếp tục dùng ứng dụng',
        tuckAria: 'Thu gọn vào mép phải',
        peekExpandAria: 'Mở tùy chọn Một trang kinh ở mép phải',
        expand: 'Mở rộng',
        expandAria: 'Mở rộng lại trang kinh',
        pause: 'Tạm dừng',
        resume: 'Tiếp tục',
        resuming: 'Đang tiếp tục phát…',
        resumeTapPrompt: 'Chạm nút Phát bên dưới để tiếp tục nghe.',
        resumePickTrackPrompt: 'Chọn một bài kinh hoặc chạm Phát để bắt đầu nghe.',
        pausedHint: 'Đã tạm dừng',
        miniPlayerTitle: 'Điều khiển Một trang kinh ở mép màn hình',
        openNewTab: 'Mở trong tab mới',
        close: 'Đóng',
        modeSwitchLabel: 'Chọn chế độ Đọc hoặc Nghe',
        dragHandleLabel: 'Kéo xuống để đóng',
      },
      iframe: {
        loading: 'Đang mở trang…',
        fallbackMessage:
          'Trang này chưa cho hiển thị ngay trong app. Bạn có thể mở ở tab mới nhé.',
        openExternal: 'Mở trang',
        retry: 'Thử lại',
      },
      audioRestore: {
        prompt: 'Bật lại âm thanh nền?',
        action: 'Bật lại',
        dismiss: 'Đóng thông báo',
      },
    },
    tracks: [
      {
        id: 'rain',
        title: 'Mưa bên hiên',
        subtitle: 'Tiếng mưa đều bên mái hiên gỗ lúc đêm về',
        audioSrc: '/audio/rain.mp3',
        imageSrc: '/src/assets/images/sanctuary_rain_veranda_1795995823520.webp',
        imageAlt: 'Mái hiên gỗ tĩnh lặng dưới cơn mưa đêm với ánh đèn lồng dịu nhẹ',
      },
      {
        id: 'bamboo-night',
        title: 'Rừng trúc đêm',
        subtitle: 'Gió nhẹ lướt qua khóm trúc trong màn sương mỏng',
        audioSrc: '/audio/bamboo-night.mp3',
        imageSrc: '/src/assets/images/sanctuary_bamboo_night_1795995823293.webp',
        imageAlt: 'Rừng trúc xanh thẫm trong sương đêm yên tĩnh',
        credit: 'Freesound: indieground (#404688 · CC0)',
      },
      {
        id: 'forest-stream',
        title: 'Suối trong rừng',
        subtitle: 'Dòng nước trong chảy chậm qua đá rêu hòa tiếng ếch nhái và dế đêm',
        audioSrc: '/audio/forest-stream.mp3',
        imageSrc: '/src/assets/images/sanctuary_forest_stream_1795995823530.webp',
        imageAlt: 'Dòng suối nhỏ chảy êm đềm qua đá rêu trong rừng',
        credit:
          'Freesound: Kranhytt (#671947 · CC BY 4.0) · felix.blume (#868987 · CC0) · hafijur_rahman (#853607 · CC0)',
      },
      {
        id: 'tea-room',
        title: 'Góc trà tĩnh lặng',
        subtitle: 'Tiếng cổ cầm êm dịu hòa cùng mưa rơi trên mái ngói và không gian trà thất ấm áp',
        audioSrc: '/audio/tea-room.mp3',
        imageSrc: '/src/assets/images/sanctuary_tea_room_1795995823228.webp',
        imageAlt: 'Góc trà thất ấm cúng với ánh đèn giấy dịu mắt',
        credit: 'Cổ cầm: Diêm Hạ Vũ Ý · Mưa trên mái: Freesound joshs (#82311 · CC0)',
      },
    ] as SanctuaryTrackConfig[],
  },
};

export function getGreetingByHour(hour: number): string {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 11) return 'Chào buổi sáng';
  if (normalized >= 11 && normalized < 14) return 'Chào buổi trưa';
  if (normalized >= 14 && normalized < 18) return 'Buổi chiều an lành';
  if (normalized >= 18 && normalized < 22) return 'Chào buổi tối';
  return 'Đêm yên';
}
