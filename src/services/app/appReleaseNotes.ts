import {
  AUTO_RELEASE_CHANGES,
  RELEASE_SNAPSHOT_LAST_UPDATED_AT,
} from './releaseSnapshots.ts';

export interface AppChangeEntry {
  id: string;
  area: string;
  summary: string;
  date: string;
  version?: string;
}

export interface AppVersionCalculation {
  baseVersion: string;
  version: string;
  totalChanges: number;
  changesPerBump: number;
  completedBumps: number;
  pendingChanges: number;
  remainingForNextBump: number;
  nextVersion: string;
}

export interface VersionReleaseGroup {
  version: string;
  status: 'released' | 'accumulating';
  date?: string;
  changes: AppChangeEntry[];
}

export const BASE_APP_VERSION = '1.2.0';
export const CHANGES_PER_VERSION_BUMP = 5;

/**
 * Danh sách các thay đổi thực tế so với bản gốc v1.2.0 (sắp xếp theo thứ tự thời gian).
 * Các thay đổi tự động phát hiện khi mã nguồn thay đổi sẽ được nối thêm từ releaseSnapshots.ts.
 */
export const RELEASE_CHANGES: readonly AppChangeEntry[] = [
  {
    id: 'chg-01-nav-active-effect',
    area: 'Điều hướng',
    summary: 'Hiệu ứng thẻ nổi và gạch đỏ son cho mục đang chọn trên các thanh điều hướng.',
    date: '01/12/2026',
    version: '1.2.1',
  },
  {
    id: 'chg-02-practice-journal',
    area: 'Thực tập',
    summary:
      'Bổ sung Nhật ký chánh niệm (tự cuộn khi quá 3 ghi chú, chỉnh sửa, chèn liên kết URL và xuất In / PDF / DOC).',
    date: '01/12/2026',
    version: '1.2.1',
  },
  {
    id: 'chg-03-garden-menu-reminder',
    area: 'Vườn Tâm',
    summary:
      'Gom tùy chọn vào menu Xuất / Nhập ở góc phải trong khung vườn, mở rộng tiêu đề và cho phép chọn giờ nhắc nhẹ mặc định bật.',
    date: '01/12/2026',
    version: '1.2.1',
  },
  {
    id: 'chg-04-privacy-refresh-gemini',
    area: 'Riêng tư',
    summary:
      'Thêm mục Phiên bản & Làm mới cập nhật cùng nội dung minh bạch về dữ liệu gửi tới Google Gemini.',
    date: '01/12/2026',
    version: '1.2.1',
  },
  {
    id: 'chg-05-mobile-ergonomics',
    area: 'Mobile',
    summary:
      'Tối ưu bố cục di động thoáng gọn, tăng vùng chạm và căn giữa bảng nhắc lịch (0/7) trên màn hình nhỏ.',
    date: '01/12/2026',
    version: '1.2.1',
  },
  {
    id: 'chg-06-tablet-sidebar',
    area: 'Tablet',
    summary:
      'Chuyển thanh điều hướng máy tính bảng thành Sidebar bên trái có thể thu gọn hoặc mở rộng.',
    date: '01/12/2026',
    version: '1.2.2',
  },
  {
    id: 'chg-07-auto-versioning-rule',
    area: 'Hệ thống',
    summary:
      'Áp dụng quy ước tự động nâng phiên bản và đồng bộ phiên bản mới khi làm mới.',
    date: '01/12/2026',
    version: '1.2.2',
  },
  {
    id: 'chg-08-share-link',
    area: 'Chia sẻ',
    summary:
      'Thêm nút Share liên kết ứng dụng trong mục Phiên bản và vị trí cuối thanh Sidebar.',
    date: '01/12/2026',
    version: '1.2.2',
  },
  {
    id: 'chg-09-auto-update-indicator',
    area: 'Cập nhật',
    summary:
      'Bổ sung chấm đỏ báo phiên bản mới trên nút Riêng tư và nút bật/tắt Tự động cập nhật.',
    date: '01/12/2026',
    version: '1.2.2',
  },
  {
    id: 'chg-10-reminder-popup-sound',
    area: 'Nhắc lịch',
    summary:
      'Hiển thị popup thông báo nhắc lịch gọn từ bên phải, cho phép đóng linh hoạt và chọn âm thanh thông báo.',
    date: '01/12/2026',
    version: '1.2.2',
  },
  {
    id: 'chg-11-pwa-home-widget',
    area: 'PWA & Widget',
    summary:
      'Hỗ trợ Widget 1 (Ngày giờ, lời chào và câu quán niệm MN 10) khi cài đặt ứng dụng lên thiết bị.',
    date: '01/12/2026',
    version: '1.2.3',
  },
  {
    id: 'chg-12-notification-card-to-privacy',
    area: 'Riêng tư',
    summary:
      'Di chuyển khung Thông báo & Âm thanh vào trang Riêng tư, đặt ngay bên dưới mục Dữ liệu của bạn đi đâu.',
    date: '01/12/2026',
    version: '1.2.3',
  },
  {
    id: 'chg-13-aistudio-env-migration',
    area: 'Hệ thống',
    summary:
      'Chuẩn hóa cấu hình khởi chạy Node.js/npm và bổ sung biến môi trường GEMINI_API_KEY trong .env.example.',
    date: '01/12/2026',
    version: '1.2.3',
  },
  {
    id: 'chg-14-safe-restart-update-popup',
    area: 'Cập nhật & PWA',
    summary:
      'Chuyển Service Worker sang chế độ chờ xác nhận, bổ sung AppErrorBoundary và popup nhắc khởi động lại trước khi phát sinh lỗi hiển thị.',
    date: '01/12/2026',
    version: '1.2.4',
  },
  {
    id: 'chg-15-auto-changelog-versioning',
    area: 'Riêng tư',
    summary:
      'Tinh gọn thẻ Phiên bản hiện tại và tự động ghi nhận nhật ký thay đổi kèm tính toán nâng phiên bản.',
    date: '01/12/2026',
    version: '1.2.4',
  },
];

export function getAllReleaseChanges(): AppChangeEntry[] {
  const seen = new Set<string>();
  const combined: AppChangeEntry[] = [];
  for (const entry of [...RELEASE_CHANGES, ...AUTO_RELEASE_CHANGES]) {
    if (!entry?.id || seen.has(entry.id)) continue;
    seen.add(entry.id);
    combined.push(entry);
  }
  return combined;
}

export function getLatestReleaseTimestamp(): string {
  return RELEASE_SNAPSHOT_LAST_UPDATED_AT;
}

export function parseSemverTuple(version: string): [number, number, number] {
  const cleaned = version.trim().replace(/^v/i, '');
  const parts = cleaned.split('.').map((part) => Number.parseInt(part, 10));
  const major = Number.isFinite(parts[0]) && parts[0] >= 0 ? parts[0] : 1;
  const minor = Number.isFinite(parts[1]) && parts[1] >= 0 ? parts[1] : 2;
  const patch = Number.isFinite(parts[2]) && parts[2] >= 0 ? parts[2] : 0;
  return [major, minor, patch];
}

export function compareSemverVersions(a: string, b: string): number {
  const [aMaj, aMin, aPatch] = parseSemverTuple(a);
  const [bMaj, bMin, bPatch] = parseSemverTuple(b);
  if (aMaj !== bMaj) return aMaj > bMaj ? 1 : -1;
  if (aMin !== bMin) return aMin > bMin ? 1 : -1;
  if (aPatch !== bPatch) return aPatch > bPatch ? 1 : -1;
  return 0;
}

export function calculateVersionSummary(
  changesOrCount: number | readonly AppChangeEntry[] = getAllReleaseChanges(),
  baseVersion = BASE_APP_VERSION,
  changesPerBump = CHANGES_PER_VERSION_BUMP
): AppVersionCalculation {
  const safeThreshold = Math.max(1, Math.floor(changesPerBump));
  const [major, minor, basePatch] = parseSemverTuple(baseVersion);

  if (typeof changesOrCount === 'number') {
    const safeChanges = Math.max(0, Math.floor(changesOrCount));
    const completedBumps = Math.floor(safeChanges / safeThreshold);
    const pendingChanges = safeChanges % safeThreshold;
    const currentPatch = basePatch + completedBumps;

    return {
      baseVersion: `${major}.${minor}.${basePatch}`,
      version: `${major}.${minor}.${currentPatch}`,
      totalChanges: safeChanges,
      changesPerBump: safeThreshold,
      completedBumps,
      pendingChanges,
      remainingForNextBump: safeThreshold - pendingChanges,
      nextVersion: `${major}.${minor}.${currentPatch + 1}`,
    };
  }

  const entries = changesOrCount;
  const safeChanges = entries.length;
  let highestVersion = `${major}.${minor}.${basePatch}`;
  let unversionedCount = 0;

  for (const entry of entries) {
    if (entry.version && entry.version.trim()) {
      const normalized = entry.version.trim().replace(/^v/i, '');
      if (compareSemverVersions(normalized, highestVersion) > 0) {
        highestVersion = normalized;
      }
    } else {
      unversionedCount += 1;
    }
  }

  const [hiMaj, hiMin, hiPatch] = parseSemverTuple(highestVersion);
  const extraBumpsFromUnversioned = Math.floor(unversionedCount / safeThreshold);
  const finalPatch = hiPatch + extraBumpsFromUnversioned;
  const finalVersion = `${hiMaj}.${hiMin}.${finalPatch}`;

  return {
    baseVersion: `${major}.${minor}.${basePatch}`,
    version: finalVersion,
    totalChanges: safeChanges,
    changesPerBump: safeThreshold,
    completedBumps: Math.max(0, finalPatch - basePatch),
    pendingChanges: unversionedCount % safeThreshold,
    remainingForNextBump:
      unversionedCount > 0 ? safeThreshold - (unversionedCount % safeThreshold) : 1,
    nextVersion: `${hiMaj}.${hiMin}.${finalPatch + 1}`,
  };
}

export function getGroupedReleaseHistory(
  changes: readonly AppChangeEntry[] = getAllReleaseChanges(),
  baseVersion = BASE_APP_VERSION,
  changesPerBump = CHANGES_PER_VERSION_BUMP
): VersionReleaseGroup[] {
  const safeThreshold = Math.max(1, Math.floor(changesPerBump));
  const [major, minor, basePatch] = parseSemverTuple(baseVersion);
  const groupsByVersion = new Map<string, AppChangeEntry[]>();

  let unversionedIndex = 0;
  for (const entry of changes) {
    const versionKey = entry.version?.trim()
      ? entry.version.trim().replace(/^v/i, '')
      : `${major}.${minor}.${basePatch + Math.floor(unversionedIndex++ / safeThreshold) + 1}`;
    const existing = groupsByVersion.get(versionKey) ?? [];
    existing.push(entry);
    groupsByVersion.set(versionKey, existing);
  }

  const sortedVersions = Array.from(groupsByVersion.keys()).sort((a, b) =>
    compareSemverVersions(b, a)
  );

  return sortedVersions.map((version) => {
    const groupEntries = groupsByVersion.get(version) ?? [];
    const reversed = [...groupEntries].reverse();
    const hasExplicitVersion = groupEntries.every((e) => Boolean(e.version?.trim()));
    return {
      version,
      status: hasExplicitVersion || groupEntries.length >= safeThreshold ? 'released' : 'accumulating',
      date: reversed[0]?.date,
      changes: reversed,
    };
  });
}
