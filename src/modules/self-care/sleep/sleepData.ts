export interface SleepFactorOption {
  id: string;
  label: string;
}

export const SLEEP_FACTOR_OPTIONS: SleepFactorOption[] = [
  { id: 'caffeine', label: 'Cà phê / Trà đậm' },
  { id: 'screens', label: 'Màn hình trước ngủ' },
  { id: 'worrying', label: 'Lo nghĩ nhiều' },
  { id: 'late_exercise', label: 'Vận động muộn' },
  { id: 'late_meal', label: 'Ăn tối muộn' },
  { id: 'noise_light', label: 'Tiếng ồn / Ánh sáng' },
  { id: 'calm_room', label: 'Phòng thoáng dịu' },
  { id: 'warm_bath', label: 'Tắm ấm / Rửa chân ấm' },
];

export interface WindDownStepOption {
  id: string;
  title: string;
  description: string;
  defaultSeconds: number;
  linkTo?: string;
  linkLabel?: string;
}

export const WIND_DOWN_STEP_OPTIONS: WindDownStepOption[] = [
  {
    id: 'screen_off',
    title: 'Đặt điện thoại ra xa / Giảm màn hình',
    description: 'Chuyển thiết bị sang chế độ im lặng hoặc đặt cách giường một sải tay.',
    defaultSeconds: 60,
  },
  {
    id: 'dim_lights',
    title: 'Chuyển sang ánh sáng dịu',
    description: 'Tắt đèn trần sáng gắt, chỉ giữ một nguồn đèn vàng nhẹ nếu cần.',
    defaultSeconds: 60,
  },
  {
    id: 'worry_dump',
    title: 'Gửi tạm điều còn nghĩ vào Hộp lo âu',
    description: 'Viết nhanh 1–2 dòng những việc còn vướng bận để hẹn sáng mai xử lý.',
    defaultSeconds: 120,
    linkTo: '/care/worry-time',
    linkLabel: 'Mở Giờ lo âu',
  },
  {
    id: 'gentle_stretch',
    title: 'Thả lỏng cổ, vai và hàm',
    description: 'Xoay nhẹ vai 3 vòng và thả lỏng hai hàm răng, không kéo căng quá mức.',
    defaultSeconds: 120,
  },
  {
    id: 'gentle_breathing',
    title: 'Thở ra dài 4–6',
    description: 'Hít vào nhẹ nhàng 4 nhịp, thở ra êm và dài hơn trong 6 nhịp.',
    defaultSeconds: 180,
  },
  {
    id: 'sleep_meditation_prep',
    title: 'Nằm yên chuẩn bị thiền ngủ',
    description: 'Điều chỉnh gối, chăn cho thoải mái và cảm nhận sức nặng cơ thể trên giường.',
    defaultSeconds: 120,
  },
];

export const SLEEP_MEDITATION_SCRIPT: string[] = [
  'Bây giờ, bạn không cần phải cố gắng làm gì nữa. Ngày hôm nay, dù đã diễn ra thế nào, cũng đang khép lại một cách dịu dàng.',
  'Hãy cảm nhận phần lưng, vai và hai bàn chân đang được nâng đỡ hoàn toàn bởi mặt giường ấm áp.',
  'Cho phép mi mắt khép hờ lại thật nhẹ. Không cần ép mình phải ngủ ngay — chỉ cần nằm nghỉ ở đây cũng đã đủ tốt cho cơ thể rồi.',
  'Đưa sự chú ý về vùng trán và giữa hai chân mày… để vùng trán mềm ra, không còn nhíu lại.',
  'Thả lỏng hai hàm răng… để lưỡi nghỉ tự nhiên bên trong khoang miệng… và hai bờ vai chùng xuống thêm một chút.',
  'Hít vào một hơi vừa đủ, dịu êm… và thở ra chậm rãi, cảm giác như mọi vội vã trong ngày đang lắng xuống theo hơi thở ra.',
  'Nếu một suy nghĩ về ngày mai chợt ghé qua, hãy khẽ gật đầu ghi nhận: “Ừ, mình thấy rồi”, rồi nhẹ nhàng đặt nó sang bên cạnh giường.',
  'Cảm nhận hai bàn tay đang ấm lên và nặng dần trên nệm… cánh tay buông thư… lồng ngực phập phồng thật đều.',
  'Chú ý đến vùng bụng đang nâng lên khi hít vào, hạ xuống khi thở ra — như một con sóng nhỏ trên mặt hồ ban đêm.',
  'Thả lỏng hai bắp chân và hai bàn chân… từ gót chân đến đầu ngón chân đều được nghỉ ngơi.',
  'Bạn được phép buông bớt trách nhiệm của ngày cũ trong vài giờ tới. Mọi việc có thể chờ đến khi trời sáng.',
  'Tiếp tục nghỉ ngơi trong nhịp thở êm ả… hít vào bình an… thở ra nhẹ nhõm… cứ để giấc ngủ tự tìm đến khi cơ thể sẵn sàng.',
];

export const SLEEP_MEDITATION_AUDIO_SRC = '/assets/aistudio/sleep-med_fae048f3.wav';
