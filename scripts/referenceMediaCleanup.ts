import fs from 'node:fs';
import path from 'node:path';

export const REFERENCE_MEDIA_REL_DIR = 'public/assets/aistudio';

/**
 * Edited/curated asset directories that are explicitly managed by the app
 * (e.g. edited monk illustrations in public/assets/monks) and MUST NEVER
 * be pruned by the reference-media garbage collector.
 */
export const PROTECTED_ASSET_REL_DIRS = [
  'public/assets/icons',
  'public/assets/monks',
  'public/assets/calligraphy',
  'public/assets/dhammapada',
  'public/audio',
  'src/assets/images',
] as const;

const SCAN_ROOT_FILES = [
  'index.html',
  'package.json',
  'vite.config.ts',
  'metadata.json',
  'server.ts',
  'tsconfig.json',
  'vercel.json',
] as const;

const SCAN_SUBDIRS = ['src', 'server', 'scripts', 'public'] as const;

const SKIPPED_DIR_NAMES = new Set([
  'node_modules',
  'dist',
  'dist-html',
  'dev-dist',
  '.git',
  '.playwright-cli',
  '.tmp-html-export',
  '.aistudio',
]);

const SKIPPED_REL_DIRS = new Set<string>([
  REFERENCE_MEDIA_REL_DIR,
  ...PROTECTED_ASSET_REL_DIRS,
]);

const SKIPPED_SELF_FILES = new Set([
  'scripts/referenceMediaCleanup.ts',
  'scripts/referenceMediaCleanup.test.ts',
  'scripts/cleanupReferenceMedia.ts',
]);

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.mts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.html',
  '.css',
  '.json',
  '.svg',
  '.md',
]);

export interface ReferenceAssetAuditItem {
  fileName: string;
  relPath: string;
  absPath: string;
  sizeBytes: number;
  mtimeMs: number;
  referenced: boolean;
}

export interface PruneReferenceAssetsOptions {
  dryRun?: boolean;
  minAgeMs?: number;
  nowMs?: number;
  logger?: (message: string) => void;
}

export interface PruneReferenceAssetsResult {
  scannedDirExists: boolean;
  kept: ReferenceAssetAuditItem[];
  removed: ReferenceAssetAuditItem[];
  skippedRecent: ReferenceAssetAuditItem[];
  freedBytes: number;
}

function normalizePosixRel(rootDir: string, targetPath: string): string {
  return path.relative(rootDir, targetPath).split(path.sep).join('/');
}

function collectProjectCorpus(rootDir: string): string {
  const chunks: string[] = [];

  for (const relFile of SCAN_ROOT_FILES) {
    const abs = path.resolve(rootDir, relFile);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      chunks.push(fs.readFileSync(abs, 'utf-8'));
    }
  }

  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (SKIPPED_DIR_NAMES.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      const rel = normalizePosixRel(rootDir, fullPath);
      if (entry.isDirectory()) {
        if (SKIPPED_REL_DIRS.has(rel)) continue;
        walk(fullPath);
      } else if (entry.isFile()) {
        if (SKIPPED_SELF_FILES.has(rel)) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!TEXT_EXTENSIONS.has(ext)) continue;
        chunks.push(fs.readFileSync(fullPath, 'utf-8'));
      }
    }
  };

  for (const subdir of SCAN_SUBDIRS) {
    walk(path.resolve(rootDir, subdir));
  }

  return chunks.join('\n');
}

export function isReferenceAssetUsedInCorpus(fileName: string, corpus: string): boolean {
  if (!fileName) return false;
  return (
    corpus.includes(`/assets/aistudio/${fileName}`) ||
    corpus.includes(`assets/aistudio/${fileName}`) ||
    corpus.includes(fileName)
  );
}

export function auditReferenceAssets(rootDir: string): {
  scannedDirExists: boolean;
  items: ReferenceAssetAuditItem[];
} {
  const refDir = path.resolve(rootDir, REFERENCE_MEDIA_REL_DIR);
  if (!fs.existsSync(refDir) || !fs.statSync(refDir).isDirectory()) {
    return { scannedDirExists: false, items: [] };
  }

  const corpus = collectProjectCorpus(rootDir);
  const entries = fs.readdirSync(refDir, { withFileTypes: true });
  const items: ReferenceAssetAuditItem[] = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const absPath = path.join(refDir, entry.name);
    const stat = fs.statSync(absPath);
    items.push({
      fileName: entry.name,
      relPath: normalizePosixRel(rootDir, absPath),
      absPath,
      sizeBytes: stat.size,
      mtimeMs: stat.mtimeMs,
      referenced: isReferenceAssetUsedInCorpus(entry.name, corpus),
    });
  }

  items.sort((a, b) => a.fileName.localeCompare(b.fileName));
  return { scannedDirExists: true, items };
}

export function pruneUnusedReferenceAssets(
  rootDir: string,
  options: PruneReferenceAssetsOptions = {}
): PruneReferenceAssetsResult {
  const {
    dryRun = false,
    minAgeMs = 0,
    nowMs = Date.now(),
    logger,
  } = options;

  const audit = auditReferenceAssets(rootDir);
  const kept: ReferenceAssetAuditItem[] = [];
  const removed: ReferenceAssetAuditItem[] = [];
  const skippedRecent: ReferenceAssetAuditItem[] = [];
  let freedBytes = 0;

  if (!audit.scannedDirExists) {
    return {
      scannedDirExists: false,
      kept,
      removed,
      skippedRecent,
      freedBytes: 0,
    };
  }

  for (const item of audit.items) {
    if (item.referenced) {
      kept.push(item);
      continue;
    }

    const ageMs = Math.max(0, nowMs - item.mtimeMs);
    if (minAgeMs > 0 && ageMs < minAgeMs) {
      skippedRecent.push(item);
      continue;
    }

    if (!dryRun) {
      try {
        fs.unlinkSync(item.absPath);
      } catch {
        continue;
      }
    }

    removed.push(item);
    freedBytes += item.sizeBytes;
  }

  if (!dryRun && removed.length > 0 && logger) {
    const freedMb = (freedBytes / (1024 * 1024)).toFixed(2);
    logger(
      `[an-tam] Đã tự động dọn ${removed.length} tệp tham chiếu không còn sử dụng (${freedMb} MB) khỏi ${REFERENCE_MEDIA_REL_DIR}.`
    );
  }

  return {
    scannedDirExists: true,
    kept,
    removed,
    skippedRecent,
    freedBytes,
  };
}
