export type ReadingFocusMode = 'off' | 'dim' | 'hide';

export const READING_FOCUS_STORAGE_KEY = 'an_tam_reading_focus_mode_v1';

export interface ReadingFocusOptionMeta {
  value: ReadingFocusMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const READING_FOCUS_OPTIONS: readonly ReadingFocusOptionMeta[] = [
  {
    value: 'off',
    label: 'Bình thường',
    shortLabel: 'Tắt',
    description: 'Hiển thị đầy đủ các thanh điều hướng.',
  },
  {
    value: 'dim',
    label: 'Làm mờ điều hướng',
    shortLabel: 'Làm mờ',
    description: 'Làm dịu thanh điều hướng khi ở trong trang đọc sâu.',
  },
  {
    value: 'hide',
    label: 'Ẩn điều hướng',
    shortLabel: 'Ẩn',
    description: 'Ẩn hẳn điều hướng để tập trung trọn vẹn vào nội dung.',
  },
] as const;

export type DeepReadingKind =
  | 'sutra'
  | 'calligraphy'
  | 'practice'
  | 'contemplation'
  | 'reflection';

export interface DeepReadingRouteMatch {
  isDeepReading: boolean;
  kind: DeepReadingKind | null;
  label: string | null;
}

const REFLECTIVE_ROUTE_LABELS: ReadonlyArray<{
  prefix: string;
  label: string;
}> = [
  { prefix: '/care/act', label: 'Sống theo giá trị (ACT)' },
  { prefix: '/companion/act', label: 'Sống theo giá trị (ACT)' },
  { prefix: '/care/cbt', label: 'Nhận diện suy nghĩ (CBT)' },
  { prefix: '/care/cognitive-traps', label: 'Bẫy nhận thức' },
  { prefix: '/care/self-compassion', label: 'Từ tâm với chính mình' },
  { prefix: '/care/sleep', label: 'Thư giãn trước giấc ngủ' },
  { prefix: '/companion/sleep', label: 'Thư giãn trước giấc ngủ' },
  { prefix: '/care/behavioral-activation', label: 'Hành động nhỏ mỗi ngày' },
  { prefix: '/care/worry-time', label: 'Giờ lo lắng có chủ đích' },
  { prefix: '/care/safety-plan', label: 'Hộp đồ cứu hộ' },
  { prefix: '/companion/safety-plan', label: 'Hộp đồ cứu hộ' },
  { prefix: '/companion/stabilize', label: 'Ổn định tức thì' },
];

export function normalizeReadingFocusMode(value: unknown): ReadingFocusMode {
  if (value === 'dim' || value === 'hide' || value === 'off') {
    return value;
  }
  return 'off';
}

export function getNextReadingFocusMode(current: ReadingFocusMode): ReadingFocusMode {
  if (current === 'off') return 'dim';
  if (current === 'dim') return 'hide';
  return 'off';
}

export function readStoredReadingFocusMode(
  storage?: Pick<Storage, 'getItem'> | null
): ReadingFocusMode {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!targetStorage) return 'off';
  try {
    return normalizeReadingFocusMode(targetStorage.getItem(READING_FOCUS_STORAGE_KEY));
  } catch {
    return 'off';
  }
}

export function writeStoredReadingFocusMode(
  mode: ReadingFocusMode,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!targetStorage) return;
  try {
    targetStorage.setItem(READING_FOCUS_STORAGE_KEY, normalizeReadingFocusMode(mode));
  } catch {
    // Ignore storage write failure
  }
}

function normalizePathname(pathname: string): string {
  if (!pathname) return '/';
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export function detectDeepReadingRoute(input: {
  pathname: string;
  search?: string;
  hash?: string;
}): DeepReadingRouteMatch {
  const pathname = normalizePathname(input.pathname);
  const params = new URLSearchParams(input.search ?? '');
  const hash = input.hash ?? '';

  if (pathname === '/sanctuary') {
    const tab = params.get('tab');
    if (tab === 'sutra') {
      return {
        isDeepReading: true,
        kind: 'sutra',
        label: 'Một trang kinh',
      };
    }
    if (tab === 'calligraphy') {
      return {
        isDeepReading: true,
        kind: 'calligraphy',
        label: 'Thư pháp tĩnh tâm',
      };
    }
    return { isDeepReading: false, kind: null, label: null };
  }

  if (pathname === '/practice') {
    if (params.get('exercise') || params.get('daily')) {
      return {
        isDeepReading: true,
        kind: 'practice',
        label: 'Thực tập chánh niệm',
      };
    }
    if (hash === '#body-contemplation-32') {
      return {
        isDeepReading: true,
        kind: 'contemplation',
        label: 'Quán niệm 32 thể trược',
      };
    }
    return { isDeepReading: false, kind: null, label: null };
  }

  const matchedReflection = REFLECTIVE_ROUTE_LABELS.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)
  );
  if (matchedReflection) {
    return {
      isDeepReading: true,
      kind: 'reflection',
      label: matchedReflection.label,
    };
  }

  return { isDeepReading: false, kind: null, label: null };
}

export interface EffectiveReadingFocusState {
  effectiveMode: ReadingFocusMode;
  isDimmed: boolean;
  isHidden: boolean;
  isFocusApplied: boolean;
}

export function resolveEffectiveReadingFocus(input: {
  mode: ReadingFocusMode;
  isDeepReadingContext: boolean;
}): EffectiveReadingFocusState {
  const normalized = normalizeReadingFocusMode(input.mode);
  const effectiveMode: ReadingFocusMode = input.isDeepReadingContext ? normalized : 'off';
  return {
    effectiveMode,
    isDimmed: effectiveMode === 'dim',
    isHidden: effectiveMode === 'hide',
    isFocusApplied: effectiveMode !== 'off',
  };
}
