import type {
  BehavioralTaskSuggestion,
  DayOfWeekKey,
  TimeSlotKey,
} from '../../../types/selfCare.ts';

export const DAYS_OF_WEEK: Array<{ key: DayOfWeekKey; label: string; shortLabel: string }> = [
  { key: 'mon', label: 'Thứ Hai', shortLabel: 'T2' },
  { key: 'tue', label: 'Thứ Ba', shortLabel: 'T3' },
  { key: 'wed', label: 'Thứ Tư', shortLabel: 'T4' },
  { key: 'thu', label: 'Thứ Năm', shortLabel: 'T5' },
  { key: 'fri', label: 'Thứ Sáu', shortLabel: 'T6' },
  { key: 'sat', label: 'Thứ Bảy', shortLabel: 'T7' },
  { key: 'sun', label: 'Chủ Nhật', shortLabel: 'CN' },
];

export const TIME_SLOTS: Array<{ key: TimeSlotKey; label: string }> = [
  { key: 'morning', label: 'Sáng' },
  { key: 'noon', label: 'Trưa' },
  { key: 'afternoon', label: 'Chiều' },
  { key: 'evening', label: 'Tối' },
];

export const SMALL_ACTIVITY_SUGGESTIONS: BehavioralTaskSuggestion[] = [
  { id: 'walk_10', title: 'Đi bộ ngắn hít thở ngoài trời', durationMinutes: 10, recommendedSlot: 'afternoon' },
  { id: 'warm_shower', title: 'Tắm nước ấm thư giãn vai gáy', durationMinutes: 10, recommendedSlot: 'evening' },
  { id: 'call_friend', title: 'Nhắn tin hoặc gọi hỏi thăm một người bạn', durationMinutes: 10, recommendedSlot: 'evening' },
  { id: 'water_plants', title: 'Tưới cây và ngắm lá xanh một chút', durationMinutes: 5, recommendedSlot: 'morning' },
  { id: 'listen_song', title: 'Nghe trọn một bài nhạc mình thích', durationMinutes: 5, recommendedSlot: 'noon' },
  { id: 'make_tea', title: 'Pha một tách trà ấm hoặc nước ấm uống chậm', durationMinutes: 5, recommendedSlot: 'morning' },
  { id: 'tidy_corner', title: 'Dọn gọn một góc bàn nhỏ (chỉ 1 góc thôi)', durationMinutes: 10, recommendedSlot: 'afternoon' },
  { id: 'stretch_5', title: 'Vươn vai và xoay nhẹ cổ tay, cổ chân', durationMinutes: 5, recommendedSlot: 'noon' },
  { id: 'read_pages', title: 'Đọc 3–5 trang sách nhẹ nhàng', durationMinutes: 15, recommendedSlot: 'evening' },
  { id: 'sunlight_balcony', title: 'Đứng cạnh cửa sổ / ban công đón ánh sáng tự nhiên', durationMinutes: 5, recommendedSlot: 'morning' },
];

export function getTodayDayOfWeekKey(date: Date = new Date()): DayOfWeekKey {
  const jsDay = date.getDay(); // 0 = Sunday, 1 = Monday ... 6 = Saturday
  const map: DayOfWeekKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[jsDay];
}
