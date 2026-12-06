import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const MANAGED_STATIC_IMAGE_DIRS = [
  'src/assets/images',
  'public/assets/icons',
  'public/assets/monks',
  'public/assets/calligraphy',
  'public/assets/dhammapada',
] as const;

export const MANAGED_STATIC_IMAGE_FILES = [
  'public/customer.png',
  'public/assets/bookshelf-plant.png',
] as const;

export const PWA_PROTECTED_PNG_BASENAMES = new Set([
  'apple-touch-icon.png',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
]);

const RASTER_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg']);

const CODE_SCAN_ROOTS = ['src', 'public/sw-widgets.js', 'index.html', 'vite.config.ts'] as const;

const HIGH_DETAIL_BASENAMES = new Set([
  'image_d27e3c37.png',
  'dhammapada_sheet_bg_1796062751009.jpg',
]);

export interface WebpConvertStats {
  converted: Array<{
    fromRel: string;
    toRel: string;
    oldBytes: number;
    newBytes: number;
  }>;
  skipped: string[];
  totalOldBytes: number;
  totalNewBytes: number;
}

export function normalizePosix(relPath: string): string {
  return relPath.split(path.sep).join('/');
}

export function shouldKeepPngAsset(relPath: string): boolean {
  const norm = normalizePosix(relPath);
  const base = path.posix.basename(norm).toLowerCase();
  return PWA_PROTECTED_PNG_BASENAMES.has(base);
}

export function isRasterImageFile(filePath: string): boolean {
  return RASTER_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

export function resolveWebpTargetPath(filePath: string): string {
  const parsed = path.parse(filePath);
  return path.join(parsed.dir, `${parsed.name}.webp`);
}

export function getWebpUrlPair(rootDir: string, fromAbs: string, toAbs: string): [string, string] | null {
  const fromRel = normalizePosix(path.relative(rootDir, fromAbs));
  const toRel = normalizePosix(path.relative(rootDir, toAbs));
  if (fromRel.startsWith('public/') && toRel.startsWith('public/')) {
    return [`/${fromRel.slice('public/'.length)}`, `/${toRel.slice('public/'.length)}`];
  }
  if (fromRel.startsWith('src/') && toRel.startsWith('src/')) {
    return [`/${fromRel}`, `/${toRel}`];
  }
  return null;
}

function resolveEncodingProfile(relPath: string): { lossless: boolean; quality: number } {
  const norm = normalizePosix(relPath);
  const base = path.posix.basename(norm).toLowerCase();
  if (norm.startsWith('public/assets/icons/')) {
    return { lossless: true, quality: 92 };
  }
  if (HIGH_DETAIL_BASENAMES.has(base)) {
    return { lossless: false, quality: 90 };
  }
  return { lossless: false, quality: 86 };
}

function hasBinary(cmd: string): boolean {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function encodeImageToWebpFile(
  inputAbs: string,
  outputAbs: string,
  relPathForProfile: string
): void {
  const profile = resolveEncodingProfile(relPathForProfile);
  const tempAbs = `${outputAbs}.tmp-${process.pid}.webp`;
  fs.rmSync(tempAbs, { force: true });

  try {
    if (hasBinary('ffmpeg')) {
      const args = [
        '-y',
        '-v',
        'error',
        '-i',
        inputAbs,
        '-c:v',
        'libwebp',
        '-compression_level',
        '6',
      ];
      if (profile.lossless) {
        args.push('-lossless', '1', '-quality', String(profile.quality));
      } else {
        args.push('-quality', String(profile.quality));
      }
      args.push(tempAbs);
      execFileSync('ffmpeg', args, { stdio: 'pipe' });
    } else if (hasBinary('convert')) {
      const args = [
        inputAbs,
        '-colorspace',
        'sRGB',
        '-alpha',
        'set',
        '-define',
        'webp:method=6',
        '-define',
        'webp:alpha-quality=95',
      ];
      if (profile.lossless) {
        args.push('-define', 'webp:lossless=true');
      } else {
        args.push('-quality', String(profile.quality));
      }
      args.push(tempAbs);
      execFileSync('convert', args, { stdio: 'pipe' });
    } else {
      throw new Error('No WebP encoder available (requires ffmpeg or ImageMagick convert).');
    }

    if (!fs.existsSync(tempAbs) || fs.statSync(tempAbs).size <= 0) {
      throw new Error(`Failed to generate valid WebP output for ${relPathForProfile}`);
    }

    fs.renameSync(tempAbs, outputAbs);
  } finally {
    fs.rmSync(tempAbs, { force: true });
  }
}

function collectReferencedAistudioImages(rootDir: string): string[] {
  const corpusParts: string[] = [];
  const walk = (abs: string) => {
    if (!fs.existsSync(abs)) return;
    const stat = fs.statSync(abs);
    if (stat.isFile()) {
      if (/\.(ts|tsx|js|jsx|html|css|json)$/i.test(abs) && !abs.endsWith('.test.ts')) {
        corpusParts.push(fs.readFileSync(abs, 'utf-8'));
      }
      return;
    }
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        walk(path.join(abs, entry.name));
      }
    }
  };

  for (const target of CODE_SCAN_ROOTS) {
    walk(path.resolve(rootDir, target));
  }

  const corpus = corpusParts.join('\n');
  const aiDir = path.resolve(rootDir, 'public/assets/aistudio');
  if (!fs.existsSync(aiDir)) return [];

  const matches: string[] = [];
  for (const entry of fs.readdirSync(aiDir, { withFileTypes: true })) {
    if (!entry.isFile() || !isRasterImageFile(entry.name)) continue;
    if (
      corpus.includes(`/assets/aistudio/${entry.name}`) ||
      corpus.includes(`assets/aistudio/${entry.name}`)
    ) {
      matches.push(path.join(aiDir, entry.name));
    }
  }
  return matches;
}

export function collectStaticAppImageCandidates(rootDir: string): string[] {
  const candidates = new Set<string>();

  for (const relDir of MANAGED_STATIC_IMAGE_DIRS) {
    const absDir = path.resolve(rootDir, relDir);
    if (!fs.existsSync(absDir)) continue;
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      if (!entry.isFile() || !isRasterImageFile(entry.name)) continue;
      candidates.add(path.join(absDir, entry.name));
    }
  }

  for (const relFile of MANAGED_STATIC_IMAGE_FILES) {
    const absFile = path.resolve(rootDir, relFile);
    if (fs.existsSync(absFile) && fs.statSync(absFile).isFile() && isRasterImageFile(absFile)) {
      candidates.add(absFile);
    }
  }

  for (const absAi of collectReferencedAistudioImages(rootDir)) {
    candidates.add(absAi);
  }

  return Array.from(candidates)
    .filter((abs) => !shouldKeepPngAsset(path.relative(rootDir, abs)))
    .sort();
}

export function rewriteCodeImageRefsToWebp(
  content: string,
  urlPairs: ReadonlyArray<readonly [string, string]>
): { nextContent: string; changed: boolean } {
  let nextContent = content;
  for (const [fromUrl, toUrl] of urlPairs) {
    if (fromUrl === toUrl) continue;
    if (nextContent.includes(fromUrl)) {
      nextContent = nextContent.split(fromUrl).join(toUrl);
    }
    const bareFrom = fromUrl.startsWith('/') ? fromUrl.slice(1) : fromUrl;
    const bareTo = toUrl.startsWith('/') ? toUrl.slice(1) : toUrl;
    if (bareFrom && nextContent.includes(bareFrom)) {
      nextContent = nextContent.split(bareFrom).join(bareTo);
    }
  }
  return { nextContent, changed: nextContent !== content };
}

export function optimizeStaticImagesToWebp(
  rootDir: string,
  options: { removeSource?: boolean; rewriteRefs?: boolean; logger?: (msg: string) => void } = {}
): WebpConvertStats {
  const { removeSource = true, rewriteRefs = true, logger } = options;
  const candidates = collectStaticAppImageCandidates(rootDir);

  const stats: WebpConvertStats = {
    converted: [],
    skipped: [],
    totalOldBytes: 0,
    totalNewBytes: 0,
  };

  if (candidates.length === 0) {
    return stats;
  }

  const urlPairs: Array<[string, string]> = [];

  for (const absInput of candidates) {
    const fromRel = normalizePosix(path.relative(rootDir, absInput));
    const absOutput = resolveWebpTargetPath(absInput);
    const toRel = normalizePosix(path.relative(rootDir, absOutput));
    const oldBytes = fs.statSync(absInput).size;

    try {
      encodeImageToWebpFile(absInput, absOutput, fromRel);
      const newBytes = fs.statSync(absOutput).size;

      if (newBytes >= oldBytes && removeSource) {
        // Keep original only if WebP somehow exceeded original size
        fs.rmSync(absOutput, { force: true });
        stats.skipped.push(fromRel);
        continue;
      }

      if (removeSource && absInput !== absOutput) {
        fs.unlinkSync(absInput);
      }

      stats.converted.push({ fromRel, toRel, oldBytes, newBytes });
      stats.totalOldBytes += oldBytes;
      stats.totalNewBytes += newBytes;

      const pair = getWebpUrlPair(rootDir, absInput, absOutput);
      if (pair) urlPairs.push(pair);
    } catch (err) {
      stats.skipped.push(fromRel);
      if (logger) {
        logger(`[antam-webp] Bỏ qua ${fromRel}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  if (rewriteRefs && urlPairs.length > 0) {
    const rewriteInFile = (fileAbs: string) => {
      if (!fs.existsSync(fileAbs)) return;
      const raw = fs.readFileSync(fileAbs, 'utf-8');
      const { nextContent, changed } = rewriteCodeImageRefsToWebp(raw, urlPairs);
      if (changed) {
        fs.writeFileSync(fileAbs, nextContent, 'utf-8');
      }
    };

    const walk = (abs: string) => {
      if (!fs.existsSync(abs)) return;
      const stat = fs.statSync(abs);
      if (stat.isFile()) {
        if (/\.(ts|tsx|js|jsx|html|css|json)$/i.test(abs)) {
          rewriteInFile(abs);
        }
        return;
      }
      if (stat.isDirectory()) {
        for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
          if (entry.name === 'node_modules' || entry.name === 'dist') continue;
          walk(path.join(abs, entry.name));
        }
      }
    };

    for (const target of CODE_SCAN_ROOTS) {
      walk(path.resolve(rootDir, target));
    }
  }

  if (logger && stats.converted.length > 0) {
    const savedMb = ((stats.totalOldBytes - stats.totalNewBytes) / (1024 * 1024)).toFixed(2);
    logger(
      `[antam-webp] Đã nén & chuyển ${stats.converted.length} ảnh sang WebP (giảm ${savedMb} MB).`
    );
  }

  return stats;
}
