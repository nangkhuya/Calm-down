import { RELEASE_CHANGES } from './manualReleaseChanges.ts';
import {
  AUTO_RELEASE_CHANGES,
  RELEASE_SNAPSHOT_LAST_UPDATED_AT,
} from './releaseSnapshots.ts';
import {
  BASE_APP_VERSION,
  CHANGES_PER_VERSION_BUMP,
  MINORS_PER_MAJOR_BUMP,
  PATCHES_PER_MINOR_BUMP,
  calculateVersionSummary as calculateVersionSummaryCore,
  getGroupedReleaseHistory as getGroupedReleaseHistoryCore,
  type AppChangeEntry,
  type AppVersionCalculation,
  type VersionReleaseGroup,
} from './versionConvention.ts';

export { RELEASE_CHANGES } from './manualReleaseChanges.ts';
export {
  BASE_APP_VERSION,
  CHANGES_PER_VERSION_BUMP,
  CHANGE_LEVEL_WEIGHTS,
  MINORS_PER_MAJOR_BUMP,
  PATCHES_PER_MINOR_BUMP,
  compareSemverVersions,
  formatSemverTuple,
  getChangeWeight,
  incrementSemverTuple,
  inferChangeLevel,
  parseSemverTuple,
  type AppChangeEntry,
  type AppVersionCalculation,
  type ChangeLevel,
  type VersionReleaseGroup,
} from './versionConvention.ts';

export function getAllReleaseChanges(): AppChangeEntry[] {
  const seen = new Set<string>();
  const combined: AppChangeEntry[] = [];
  for (const entry of [...RELEASE_CHANGES, ...AUTO_RELEASE_CHANGES]) {
    if (!entry?.id || seen.has(entry.id)) continue;
    seen.add(entry.id);
    combined.push({
      id: entry.id,
      area: entry.area,
      summary: entry.summary,
      date: entry.date,
      level: entry.level,
    });
  }
  return combined;
}

export function getLatestReleaseTimestamp(): string {
  return RELEASE_SNAPSHOT_LAST_UPDATED_AT;
}

export function calculateVersionSummary(
  changesOrCount: number | readonly AppChangeEntry[] = getAllReleaseChanges(),
  baseVersion = BASE_APP_VERSION,
  changesPerBump = CHANGES_PER_VERSION_BUMP,
  patchesPerMinor = PATCHES_PER_MINOR_BUMP,
  minorsPerMajor = MINORS_PER_MAJOR_BUMP
): AppVersionCalculation {
  return calculateVersionSummaryCore(
    changesOrCount,
    baseVersion,
    changesPerBump,
    patchesPerMinor,
    minorsPerMajor
  );
}

export function getGroupedReleaseHistory(
  changes: readonly AppChangeEntry[] = getAllReleaseChanges(),
  baseVersion = BASE_APP_VERSION,
  changesPerBump = CHANGES_PER_VERSION_BUMP,
  patchesPerMinor = PATCHES_PER_MINOR_BUMP,
  minorsPerMajor = MINORS_PER_MAJOR_BUMP
): VersionReleaseGroup[] {
  return getGroupedReleaseHistoryCore(
    changes,
    baseVersion,
    changesPerBump,
    patchesPerMinor,
    minorsPerMajor
  );
}
