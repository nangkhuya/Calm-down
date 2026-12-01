import type { AppChangeEntry } from './versionConvention.ts';

/**
 * Danh sách các thay đổi nền tảng đầu tiên so với bản gốc v1.2.0 (sắp xếp theo thứ tự thời gian).
 * Quy ước tính toán & nâng phiên bản tự động:
 * - Tinh chỉnh / cập nhật (patch): +1 điểm
 * - Tính năng / thành phần mới (minor): +2 điểm
 * - Cứ đủ 5 điểm -> nâng PATCH +1; đủ 10 lần PATCH (.0–.9) -> nâng MINOR +1 (PATCH về 0);
 *   đủ 10 lần MINOR -> nâng MAJOR +1 (hoặc nâng trực tiếp khi có thay đổi major).
 */
export const RELEASE_CHANGES: readonly AppChangeEntry[] = [
  {
    id: 'chg-01-nav-active-effect',
    area: 'Điều hướng',
    summary: 'Hiệu ứng thẻ nổi và gạch đỏ son cho mục đang chọn trên các thanh điều hướng.',
    date: '01/12/2026',
    level: 'patch',
  },
  {
    id: 'chg-02-practice-journal',
    area: 'Thực tập',
    summary:
      'Bổ sung Nhật ký chánh niệm (tự cuộn khi quá 3 ghi chú, chỉnh sửa, chèn liên kết URL và xuất In / PDF / DOC).',
    date: '01/12/2026',
    level: 'minor',
  },
  {
    id: 'chg-03-garden-menu-reminder',
    area: 'Vườn Tâm',
    summary:
      'Gom tùy chọn vào menu Xuất / Nhập ở góc phải trong khung vườn, mở rộng tiêu đề và cho phép chọn giờ nhắc nhẹ mặc định bật.',
    date: '01/12/2026',
    level: 'patch',
  },
  {
    id: 'chg-04-privacy-refresh-gemini',
    area: 'Riêng tư',
    summary:
      'Thêm mục Phiên bản & Làm mới cập nhật cùng nội dung minh bạch về dữ liệu gửi tới Google Gemini.',
    date: '01/12/2026',
    level: 'minor',
  },
  {
    id: 'chg-05-mobile-ergonomics',
    area: 'Mobile',
    summary:
      'Tối ưu bố cục di động thoáng gọn, tăng vùng chạm và căn giữa bảng nhắc lịch (0/7) trên màn hình nhỏ.',
    date: '01/12/2026',
    level: 'patch',
  },
  {
    id: 'chg-06-tablet-sidebar',
    area: 'Tablet',
    summary:
      'Chuyển thanh điều hướng máy tính bảng thành Sidebar bên trái có thể thu gọn hoặc mở rộng.',
    date: '01/12/2026',
    level: 'minor',
  },
  {
    id: 'chg-07-auto-versioning-rule',
    area: 'Hệ thống',
    summary:
      'Áp dụng quy ước tự động nâng phiên bản theo mỗi 5 thay đổi tích lũy và đồng bộ phiên bản mới khi làm mới.',
    date: '01/12/2026',
    level: 'patch',
  },
  {
    id: 'chg-08-share-link',
    area: 'Chia sẻ',
    summary:
      'Thêm nút Share liên kết ứng dụng trong mục Phiên bản và vị trí cuối thanh Sidebar.',
    date: '01/12/2026',
    level: 'minor',
  },
  {
    id: 'chg-09-auto-update-indicator',
    area: 'Cập nhật',
    summary:
      'Bổ sung chấm đỏ báo phiên bản mới trên nút Riêng tư và nút bật/tắt Tự động cập nhật.',
    date: '01/12/2026',
    level: 'minor',
  },
  {
    id: 'chg-10-reminder-popup-sound',
    area: 'Nhắc lịch',
    summary:
      'Hiển thị popup thông báo nhắc lịch gọn từ bên phải, cho phép đóng linh hoạt và chọn âm thanh thông báo.',
    date: '01/12/2026',
    level: 'patch',
  },
  {
    id: 'chg-11-pwa-home-widget',
    area: 'PWA & Widget',
    summary:
      'Hỗ trợ Widget 1 (Ngày giờ, lời chào và câu quán niệm MN 10) khi cài đặt ứng dụng lên thiết bị.',
    date: '01/12/2026',
    level: 'minor',
  },
  {
    id: 'chg-12-notification-card-to-privacy',
    area: 'Riêng tư',
    summary:
      'Di chuyển khung Thông báo & Âm thanh vào trang Riêng tư, đặt ngay bên dưới mục Dữ liệu của bạn đi đâu.',
    date: '01/12/2026',
    level: 'patch',
  },
  {
    id: 'chg-13-aistudio-env-migration',
    area: 'Hệ thống',
    summary:
      'Chuẩn hóa cấu hình khởi chạy Node.js/npm và bổ sung biến môi trường GEMINI_API_KEY trong .env.example.',
    date: '01/12/2026',
    level: 'patch',
  },
  {
    id: 'chg-14-safe-restart-update-popup',
    area: 'Cập nhật & PWA',
    summary:
      'Chuyển Service Worker sang chế độ chờ xác nhận, bổ sung AppErrorBoundary và popup nhắc khởi động lại trước khi phát sinh lỗi hiển thị.',
    date: '01/12/2026',
    level: 'minor',
  },
  {
    id: 'chg-15-auto-changelog-versioning',
    area: 'Riêng tư',
    summary:
      'Tinh gọn thẻ Phiên bản hiện tại và tự động ghi nhận nhật ký thay đổi kèm tính toán nâng phiên bản.',
    date: '01/12/2026',
    level: 'patch',
  },
];
