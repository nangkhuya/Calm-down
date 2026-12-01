import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface SnapshotChangeEntry {
  id: string;
  area: string;
  summary: string;
  date: string;
  version: string;
}

interface ReleaseHashState {
  lastUpdatedAt: string;
  autoChanges: SnapshotChangeEntry[];
  fileHashes: Record<string, string>;
}

const HASH_STATE_FILENAME = '.antam-release-hashes.json';
const SNAPSHOT_TS_REL_PATH = 'src/services/app/releaseSnapshots.ts';
const TRACKED_DIRS = ['src', 'server'];
const TRACKED_ROOT_FILES = ['server.ts', 'index.html', 'vite.config.ts'];
const TRACKED_EXTENSIONS = new Set(['.ts', '.tsx', '.css', '.html', '.json']);
const IGNORED_REL_PATHS = new Set([
  HASH_STATE_FILENAME,
  SNAPSHOT_TS_REL_PATH,
  'src/services/app/releaseSnapshots.json',
  'package-lock.json',
]);

function normalizeRelPath(rootDir: string, fullPath: string): string {
  return path.relative(rootDir, fullPath).split(path.sep).join('/');
}

function shouldTrackFile(relPath: string): boolean {
  if (IGNORED_REL_PATHS.has(relPath)) return false;
  if (relPath.endsWith('.test.ts') || relPath.endsWith('.test.tsx')) return false;
  const ext = path.extname(relPath);
  return TRACKED_EXTENSIONS.has(ext);
}

function collectTrackedFiles(rootDir: string): string[] {
  const results: string[] = [];

  for (const rootFile of TRACKED_ROOT_FILES) {
    const abs = path.resolve(rootDir, rootFile);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      results.push(abs);
    }
  }

  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.name === 'node_modules' ||
        entry.name === 'dist' ||
        entry.name === 'dev-dist' ||
        entry.name.startsWith('.')
      ) {
        continue;
      }
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const rel = normalizeRelPath(rootDir, fullPath);
        if (shouldTrackFile(rel)) {
          results.push(fullPath);
        }
      }
    }
  };

  for (const dirName of TRACKED_DIRS) {
    walk(path.resolve(rootDir, dirName));
  }

  results.sort();
  return results;
}

function computeFileHashes(rootDir: string): Record<string, string> {
  const hashes: Record<string, string> = {};
  const files = collectTrackedFiles(rootDir);
  for (const absPath of files) {
    const rel = normalizeRelPath(rootDir, absPath);
    const content = fs.readFileSync(absPath);
    const hash = crypto.createHash('sha256').update(content).digest('hex').slice(0, 12);
    hashes[rel] = hash;
  }
  return hashes;
}

function mapPathToArea(relPath: string): string {
  if (
    relPath.startsWith('src/hooks/useAppUpdate') ||
    relPath.startsWith('src/services/app/') ||
    relPath.startsWith('src/components/feedback/') ||
    relPath === 'vite.config.ts'
  ) {
    return 'Cập nhật & PWA';
  }
  if (relPath.startsWith('src/modules/privacy/')) return 'Riêng tư';
  if (relPath.startsWith('src/modules/home/')) return 'Trang chủ';
  if (relPath.startsWith('src/modules/mindful-practice/')) return 'Thực tập';
  if (relPath.startsWith('src/modules/sanctuary/')) return 'Bình yên';
  if (relPath.startsWith('src/modules/ai-companion/')) return 'Đồng hành AI';
  if (relPath.startsWith('src/modules/self-care/')) return 'Vườn Tâm';
  if (relPath.startsWith('src/modules/reminders/')) return 'Nhắc lịch';
  if (relPath.startsWith('src/modules/worry-box/')) return 'Hộp lo lắng';
  if (
    relPath.startsWith('src/components/navigation/') ||
    relPath.startsWith('src/components/layout/') ||
    relPath.startsWith('src/styles/') ||
    relPath === 'src/index.css'
  ) {
    return 'Giao diện';
  }
  if (relPath.startsWith('server/') || relPath === 'server.ts') return 'Hệ thống';
  return 'Ứng dụng';
}

function formatShortDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function formatFileList(paths: string[]): string {
  const names = paths.map((p) => path.basename(p).replace(/\.(tsx?|css|html|json)$/, ''));
  const unique = Array.from(new Set(names));
  if (unique.length <= 3) {
    return unique.join(', ');
  }
  return `${unique.slice(0, 3).join(', ')} và ${unique.length - 3} tệp khác`;
}

function parseSemver(version: string): [number, number, number] {
  const cleaned = version.trim().replace(/^v/i, '');
  const parts = cleaned.split('.').map((p) => Number.parseInt(p, 10));
  return [
    Number.isFinite(parts[0]) && parts[0] >= 0 ? parts[0] : 1,
    Number.isFinite(parts[1]) && parts[1] >= 0 ? parts[1] : 2,
    Number.isFinite(parts[2]) && parts[2] >= 0 ? parts[2] : 0,
  ];
}

function compareSemver(a: string, b: string): number {
  const [a1, a2, a3] = parseSemver(a);
  const [b1, b2, b3] = parseSemver(b);
  if (a1 !== b1) return a1 > b1 ? 1 : -1;
  if (a2 !== b2) return a2 > b2 ? 1 : -1;
  if (a3 !== b3) return a3 > b3 ? 1 : -1;
  return 0;
}

function incrementPatchVersion(version: string): string {
  const [maj, min, patch] = parseSemver(version);
  return `${maj}.${min}.${patch + 1}`;
}

function readLatestManualVersion(rootDir: string): string {
  try {
    const notesPath = path.resolve(rootDir, 'src/services/app/appReleaseNotes.ts');
    const content = fs.readFileSync(notesPath, 'utf-8');
    const matches = Array.from(content.matchAll(/version:\s*'(\d+\.\d+\.\d+)'/g));
    let best = '1.2.4';
    for (const m of matches) {
      if (m[1] && compareSemver(m[1], best) > 0) {
        best = m[1];
      }
    }
    return best;
  } catch {
    return '1.2.4';
  }
}

export function readReleaseHashState(rootDir: string): ReleaseHashState {
  const statePath = path.resolve(rootDir, HASH_STATE_FILENAME);
  try {
    if (fs.existsSync(statePath)) {
      const raw = fs.readFileSync(statePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ReleaseHashState>;
      return {
        lastUpdatedAt:
          typeof parsed.lastUpdatedAt === 'string'
            ? parsed.lastUpdatedAt
            : new Date().toISOString(),
        autoChanges: Array.isArray(parsed.autoChanges) ? parsed.autoChanges : [],
        fileHashes:
          parsed.fileHashes && typeof parsed.fileHashes === 'object' ? parsed.fileHashes : {},
      };
    }
  } catch {
    // Fallback below
  }
  return {
    lastUpdatedAt: new Date().toISOString(),
    autoChanges: [],
    fileHashes: {},
  };
}

function writeSnapshotTsModule(rootDir: string, state: ReleaseHashState): void {
  const targetPath = path.resolve(rootDir, SNAPSHOT_TS_REL_PATH);
  const content = [
    '// Auto-maintained by scripts/releaseSnapshotSync.ts during Vite dev/build.',
    "import type { AppChangeEntry } from './appReleaseNotes.ts';",
    '',
    `export const RELEASE_SNAPSHOT_LAST_UPDATED_AT = ${JSON.stringify(state.lastUpdatedAt)};`,
    '',
    `export const AUTO_RELEASE_CHANGES: readonly AppChangeEntry[] = ${JSON.stringify(
      state.autoChanges,
      null,
      2
    )};`,
    '',
  ].join('\n');
  fs.writeFileSync(targetPath, content, 'utf-8');
}

export interface SyncReleaseResult {
  changed: boolean;
  latestVersion: string;
  lastUpdatedAt: string;
  addedEntries: SnapshotChangeEntry[];
}

export function syncReleaseSnapshots(rootDir: string): SyncReleaseResult {
  const statePath = path.resolve(rootDir, HASH_STATE_FILENAME);
  const state = readReleaseHashState(rootDir);
  const currentHashes = computeFileHashes(rootDir);

  let highestVersion = readLatestManualVersion(rootDir);
  for (const entry of state.autoChanges) {
    if (entry.version && compareSemver(entry.version, highestVersion) > 0) {
      highestVersion = entry.version;
    }
  }

  // First baseline initialization: record hashes without generating noisy initial entries
  if (Object.keys(state.fileHashes).length === 0) {
    const initialized: ReleaseHashState = {
      lastUpdatedAt: state.lastUpdatedAt || new Date().toISOString(),
      autoChanges: state.autoChanges,
      fileHashes: currentHashes,
    };
    fs.writeFileSync(statePath, `${JSON.stringify(initialized, null, 2)}\n`, 'utf-8');
    writeSnapshotTsModule(rootDir, initialized);
    return {
      changed: false,
      latestVersion: highestVersion,
      lastUpdatedAt: initialized.lastUpdatedAt,
      addedEntries: [],
    };
  }

  const changedByArea = new Map<
    string,
    { added: string[]; modified: string[]; removed: string[] }
  >();

  const ensureArea = (area: string) => {
    let bucket = changedByArea.get(area);
    if (!bucket) {
      bucket = { added: [], modified: [], removed: [] };
      changedByArea.set(area, bucket);
    }
    return bucket;
  };

  for (const [relPath, hash] of Object.entries(currentHashes)) {
    const prevHash = state.fileHashes[relPath];
    if (!prevHash) {
      ensureArea(mapPathToArea(relPath)).added.push(relPath);
    } else if (prevHash !== hash) {
      ensureArea(mapPathToArea(relPath)).modified.push(relPath);
    }
  }

  for (const prevPath of Object.keys(state.fileHashes)) {
    if (!(prevPath in currentHashes)) {
      ensureArea(mapPathToArea(prevPath)).removed.push(prevPath);
    }
  }

  if (changedByArea.size === 0) {
    return {
      changed: false,
      latestVersion: highestVersion,
      lastUpdatedAt: state.lastUpdatedAt,
      addedEntries: [],
    };
  }

  const now = new Date();
  const nextVersion = incrementPatchVersion(highestVersion);
  const dateLabel = formatShortDate(now);
  const stamp = now.getTime();
  const addedEntries: SnapshotChangeEntry[] = [];

  let idx = 0;
  for (const [area, bucket] of changedByArea.entries()) {
    const parts: string[] = [];
    if (bucket.added.length > 0) {
      parts.push(`bổ sung ${formatFileList(bucket.added)}`);
    }
    if (bucket.modified.length > 0) {
      parts.push(`cập nhật ${formatFileList(bucket.modified)}`);
    }
    if (bucket.removed.length > 0) {
      parts.push(`tinh gọn ${formatFileList(bucket.removed)}`);
    }

    const rawDesc = parts.join('; ');
    const summary = rawDesc.charAt(0).toUpperCase() + rawDesc.slice(1) + '.';
    const hashSeed = crypto
      .createHash('sha1')
      .update(`${stamp}:${area}:${rawDesc}`)
      .digest('hex')
      .slice(0, 6);

    addedEntries.push({
      id: `auto-${stamp}-${idx++}-${hashSeed}`,
      area,
      summary,
      date: dateLabel,
      version: nextVersion,
    });
  }

  const updatedState: ReleaseHashState = {
    lastUpdatedAt: now.toISOString(),
    autoChanges: [...state.autoChanges, ...addedEntries],
    fileHashes: currentHashes,
  };

  fs.writeFileSync(statePath, `${JSON.stringify(updatedState, null, 2)}\n`, 'utf-8');
  writeSnapshotTsModule(rootDir, updatedState);

  try {
    const pkgPath = path.resolve(rootDir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkgRaw = fs.readFileSync(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgRaw) as { version?: string };
      if (pkg.version !== nextVersion) {
        pkg.version = nextVersion;
        fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf-8');
      }
    }
  } catch {
    // Non-critical if package.json cannot be updated
  }

  return {
    changed: true,
    latestVersion: nextVersion,
    lastUpdatedAt: updatedState.lastUpdatedAt,
    addedEntries,
  };
}
