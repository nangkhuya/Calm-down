export type ChangeLevel = 'patch' | 'minor' | 'major';

export interface AppChangeEntry {
  id: string;
  area: string;
  summary: string;
  date: string;
  level?: ChangeLevel;
}

export interface AppVersionCalculation {
  baseVersion: string;
  version: string;
  totalChanges: number;
  totalPoints: number;
  changesPerBump: number;
  patchesPerMinor: number;
  minorsPerMajor: number;
  completedBumps: number;
  pendingChanges: number;
  remainingForNextBump: number;
  nextVersion: string;
  breakdown: {
    patch: number;
    minor: number;
    major: number;
  };
}

export interface VersionReleaseGroup {
  version: string;
  status: 'released' | 'accumulating';
  bumpType: ChangeLevel;
  date?: string;
  points: number;
  carryInPoints: number;
  changes: AppChangeEntry[];
}

export const BASE_APP_VERSION = '1.2.0';
export const CHANGES_PER_VERSION_BUMP = 5;
export const PATCHES_PER_MINOR_BUMP = 10;
export const MINORS_PER_MAJOR_BUMP = 10;

export const CHANGE_LEVEL_WEIGHTS: Record<ChangeLevel, number> = {
  patch: 1,
  minor: 2,
  major: 5,
};

export function parseSemverTuple(version: string): [number, number, number] {
  const cleaned = version.trim().replace(/^v/i, '');
  const parts = cleaned.split('.').map((part) => Number.parseInt(part, 10));
  const major = Number.isFinite(parts[0]) && parts[0] >= 0 ? parts[0] : 1;
  const minor = Number.isFinite(parts[1]) && parts[1] >= 0 ? parts[1] : 2;
  const patch = Number.isFinite(parts[2]) && parts[2] >= 0 ? parts[2] : 0;
  return [major, minor, patch];
}

export function formatSemverTuple([major, minor, patch]: [number, number, number]): string {
  return `${major}.${minor}.${patch}`;
}

export function compareSemverVersions(a: string, b: string): number {
  const [aMaj, aMin, aPatch] = parseSemverTuple(a);
  const [bMaj, bMin, bPatch] = parseSemverTuple(b);
  if (aMaj !== bMaj) return aMaj > bMaj ? 1 : -1;
  if (aMin !== bMin) return aMin > bMin ? 1 : -1;
  if (aPatch !== bPatch) return aPatch > bPatch ? 1 : -1;
  return 0;
}

export function incrementSemverTuple(
  tuple: [number, number, number],
  bumpType: ChangeLevel = 'patch',
  patchesPerMinor = PATCHES_PER_MINOR_BUMP,
  minorsPerMajor = MINORS_PER_MAJOR_BUMP
): [number, number, number] {
  const [major, minor, patch] = tuple;
  const safePatchesPerMinor = Math.max(1, Math.floor(patchesPerMinor));
  const safeMinorsPerMajor = Math.max(1, Math.floor(minorsPerMajor));

  if (bumpType === 'major') {
    return [major + 1, 0, 0];
  }

  if (bumpType === 'minor') {
    const nextMinor = minor + 1;
    if (nextMinor >= safeMinorsPerMajor) {
      return [major + 1, 0, 0];
    }
    return [major, nextMinor, 0];
  }

  const nextPatch = patch + 1;
  if (nextPatch >= safePatchesPerMinor) {
    const nextMinor = minor + 1;
    if (nextMinor >= safeMinorsPerMajor) {
      return [major + 1, 0, 0];
    }
    return [major, nextMinor, 0];
  }

  return [major, minor, nextPatch];
}

export function inferChangeLevel(
  entry: Pick<AppChangeEntry, 'area' | 'summary' | 'level'>
): ChangeLevel {
  if (entry.level === 'major' || entry.level === 'minor' || entry.level === 'patch') {
    return entry.level;
  }

  const normalized = entry.summary.trim().toLowerCase();

  if (
    /^\[major\]/i.test(normalized) ||
    normalized.includes('kiến trúc cốt lõi') ||
    normalized.includes('nâng cấp nền tảng') ||
    normalized.includes('phiên bản lớn') ||
    normalized.includes('breaking change')
  ) {
    return 'major';
  }

  if (
    /^(bổ sung|thêm|tạo mới|tích hợp|hỗ trợ|chuyển thanh điều hướng)\b/i.test(normalized) ||
    normalized.includes('bổ sung ')
  ) {
    return 'minor';
  }

  return 'patch';
}

export function getChangeWeight(
  entry: Pick<AppChangeEntry, 'area' | 'summary' | 'level'>
): number {
  return CHANGE_LEVEL_WEIGHTS[inferChangeLevel(entry)];
}

export function calculateVersionSummary(
  changesOrCount: number | readonly AppChangeEntry[],
  baseVersion = BASE_APP_VERSION,
  changesPerBump = CHANGES_PER_VERSION_BUMP,
  patchesPerMinor = PATCHES_PER_MINOR_BUMP,
  minorsPerMajor = MINORS_PER_MAJOR_BUMP
): AppVersionCalculation {
  const safeThreshold = Math.max(1, Math.floor(changesPerBump));
  const safePatchesPerMinor = Math.max(1, Math.floor(patchesPerMinor));
  const safeMinorsPerMajor = Math.max(1, Math.floor(minorsPerMajor));
  const baseTuple = parseSemverTuple(baseVersion);

  if (typeof changesOrCount === 'number') {
    const safeChanges = Math.max(0, Math.floor(changesOrCount));
    const completedBumps = Math.floor(safeChanges / safeThreshold);
    const pendingChanges = safeChanges % safeThreshold;

    let currentTuple: [number, number, number] = [...baseTuple];
    for (let i = 0; i < completedBumps; i++) {
      currentTuple = incrementSemverTuple(
        currentTuple,
        'patch',
        safePatchesPerMinor,
        safeMinorsPerMajor
      );
    }
    const nextTuple = incrementSemverTuple(
      currentTuple,
      'patch',
      safePatchesPerMinor,
      safeMinorsPerMajor
    );

    return {
      baseVersion: formatSemverTuple(baseTuple),
      version: formatSemverTuple(currentTuple),
      totalChanges: safeChanges,
      totalPoints: safeChanges,
      changesPerBump: safeThreshold,
      patchesPerMinor: safePatchesPerMinor,
      minorsPerMajor: safeMinorsPerMajor,
      completedBumps,
      pendingChanges,
      remainingForNextBump: safeThreshold - pendingChanges,
      nextVersion: formatSemverTuple(nextTuple),
      breakdown: {
        patch: safeChanges,
        minor: 0,
        major: 0,
      },
    };
  }

  let currentTuple: [number, number, number] = [...baseTuple];
  let pendingPoints = 0;
  let totalPoints = 0;
  let completedBumps = 0;
  let patchCount = 0;
  let minorCount = 0;
  let majorCount = 0;

  for (const entry of changesOrCount) {
    const level = inferChangeLevel(entry);
    if (level === 'major') {
      majorCount += 1;
      totalPoints += CHANGE_LEVEL_WEIGHTS.major;
      currentTuple = incrementSemverTuple(
        currentTuple,
        'major',
        safePatchesPerMinor,
        safeMinorsPerMajor
      );
      completedBumps += 1;
      pendingPoints = 0;
      continue;
    }

    if (level === 'minor') {
      minorCount += 1;
    } else {
      patchCount += 1;
    }

    const weight = CHANGE_LEVEL_WEIGHTS[level];
    totalPoints += weight;
    pendingPoints += weight;

    while (pendingPoints >= safeThreshold) {
      pendingPoints -= safeThreshold;
      currentTuple = incrementSemverTuple(
        currentTuple,
        'patch',
        safePatchesPerMinor,
        safeMinorsPerMajor
      );
      completedBumps += 1;
    }
  }

  const nextTuple = incrementSemverTuple(
    currentTuple,
    'patch',
    safePatchesPerMinor,
    safeMinorsPerMajor
  );

  return {
    baseVersion: formatSemverTuple(baseTuple),
    version: formatSemverTuple(currentTuple),
    totalChanges: changesOrCount.length,
    totalPoints,
    changesPerBump: safeThreshold,
    patchesPerMinor: safePatchesPerMinor,
    minorsPerMajor: safeMinorsPerMajor,
    completedBumps,
    pendingChanges: pendingPoints,
    remainingForNextBump: safeThreshold - pendingPoints,
    nextVersion: formatSemverTuple(nextTuple),
    breakdown: {
      patch: patchCount,
      minor: minorCount,
      major: majorCount,
    },
  };
}

function classifyStepBump(
  prev: [number, number, number],
  next: [number, number, number]
): ChangeLevel {
  if (next[0] > prev[0]) return 'major';
  if (next[1] > prev[1]) return 'minor';
  return 'patch';
}

export function getGroupedReleaseHistory(
  changes: readonly AppChangeEntry[],
  baseVersion = BASE_APP_VERSION,
  changesPerBump = CHANGES_PER_VERSION_BUMP,
  patchesPerMinor = PATCHES_PER_MINOR_BUMP,
  minorsPerMajor = MINORS_PER_MAJOR_BUMP
): VersionReleaseGroup[] {
  const safeThreshold = Math.max(1, Math.floor(changesPerBump));
  const safePatchesPerMinor = Math.max(1, Math.floor(patchesPerMinor));
  const safeMinorsPerMajor = Math.max(1, Math.floor(minorsPerMajor));
  let currentTuple = parseSemverTuple(baseVersion);

  const groups: VersionReleaseGroup[] = [];
  let bucket: AppChangeEntry[] = [];
  let bucketPoints = 0;
  let carryInPoints = 0;

  for (const entry of changes) {
    const level = inferChangeLevel(entry);
    const normalizedEntry: AppChangeEntry =
      entry.level === level ? entry : { ...entry, level };

    if (level === 'major') {
      const prevTuple = currentTuple;
      currentTuple = incrementSemverTuple(
        currentTuple,
        'major',
        safePatchesPerMinor,
        safeMinorsPerMajor
      );
      const releasedEntries = [...bucket, normalizedEntry];
      groups.push({
        version: formatSemverTuple(currentTuple),
        status: 'released',
        bumpType: classifyStepBump(prevTuple, currentTuple),
        date: normalizedEntry.date,
        points: safeThreshold,
        carryInPoints,
        changes: releasedEntries.reverse(),
      });
      bucket = [];
      bucketPoints = 0;
      carryInPoints = 0;
      continue;
    }

    const weight = CHANGE_LEVEL_WEIGHTS[level];
    bucketPoints += weight;
    bucket.push(normalizedEntry);

    if (bucketPoints >= safeThreshold) {
      const prevTuple = currentTuple;
      while (bucketPoints >= safeThreshold) {
        bucketPoints -= safeThreshold;
        currentTuple = incrementSemverTuple(
          currentTuple,
          'patch',
          safePatchesPerMinor,
          safeMinorsPerMajor
        );
      }
      groups.push({
        version: formatSemverTuple(currentTuple),
        status: 'released',
        bumpType: classifyStepBump(prevTuple, currentTuple),
        date: normalizedEntry.date,
        points: safeThreshold,
        carryInPoints,
        changes: [...bucket].reverse(),
      });
      bucket = [];
      carryInPoints = bucketPoints;
    }
  }

  if (bucket.length > 0 || bucketPoints > 0) {
    const nextTuple = incrementSemverTuple(
      currentTuple,
      'patch',
      safePatchesPerMinor,
      safeMinorsPerMajor
    );
    groups.push({
      version: formatSemverTuple(nextTuple),
      status: 'accumulating',
      bumpType: classifyStepBump(currentTuple, nextTuple),
      date: bucket[bucket.length - 1]?.date,
      points: bucketPoints,
      carryInPoints,
      changes: [...bucket].reverse(),
    });
  }

  return groups.reverse();
}
