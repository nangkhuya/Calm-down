import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import {
  calculateVersionSummary,
  getAllReleaseChanges,
} from '../src/services/app/appReleaseNotes.ts';
import { pruneUnusedReferenceAssets } from './referenceMediaCleanup.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const TEMP_OUT_DIR = path.join(ROOT_DIR, '.tmp-html-export');
const DIST_HTML_DIR = path.join(ROOT_DIR, 'dist-html');
const OUTPUT_HTML_PATH = path.join(DIST_HTML_DIR, 'an-tam-standalone.html');

function toDataUri(filePath: string, mimeType: string): string {
  const bytes = fs.readFileSync(filePath);
  return `data:${mimeType};base64,${bytes.toString('base64')}`;
}

function getImageMimeType(fileName: string): string | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  return null;
}

function collectEmbeddedAssets(): Record<string, string> {
  const assets: Record<string, string> = {};

  // Embed sanctuary & modal background images
  const imagesDir = path.join(ROOT_DIR, 'src/assets/images');
  if (fs.existsSync(imagesDir)) {
    for (const file of fs.readdirSync(imagesDir)) {
      const mime = getImageMimeType(file);
      if (mime) {
        assets[`/src/assets/images/${file}`] = toDataUri(path.join(imagesDir, file), mime);
      }
    }
  }

  // Embed sanctuary audio files
  const audioDir = path.join(ROOT_DIR, 'public/audio');
  if (fs.existsSync(audioDir)) {
    for (const file of fs.readdirSync(audioDir)) {
      if (file.endsWith('.mp3')) {
        assets[`/audio/${file}`] = toDataUri(path.join(audioDir, file), 'audio/mpeg');
      }
    }
  }

  // Embed system icons
  const iconsDir = path.join(ROOT_DIR, 'public/assets/icons');
  if (fs.existsSync(iconsDir)) {
    for (const file of fs.readdirSync(iconsDir)) {
      const mime = getImageMimeType(file);
      if (mime) {
        assets[`/assets/icons/${file}`] = toDataUri(path.join(iconsDir, file), mime);
      }
    }
  }

  // Embed feedback & bookshelf decorative images
  for (const rel of ['customer.webp', 'customer.png', 'assets/bookshelf-plant.webp', 'assets/bookshelf-plant.png']) {
    const abs = path.join(ROOT_DIR, 'public', rel);
    const mime = getImageMimeType(rel);
    if (mime && fs.existsSync(abs)) {
      assets[`/${rel}`] = toDataUri(abs, mime);
    }
  }

  // Embed app icon
  const pwaIcon = path.join(ROOT_DIR, 'public/pwa-192x192.png');
  if (fs.existsSync(pwaIcon)) {
    assets['/pwa-192x192.png'] = toDataUri(pwaIcon, 'image/png');
  }

  return assets;
}

function escapeInlineScript(code: string): string {
  return code.replace(/<\/script>/gi, '<\\/script>');
}

function escapeInlineStyle(css: string): string {
  return css.replace(/<\/style>/gi, '<\\/style>');
}

async function exportStandaloneHtml(): Promise<void> {
  pruneUnusedReferenceAssets(ROOT_DIR, {
    minAgeMs: 0,
    logger: (msg) => console.info(msg),
  });
  fs.rmSync(TEMP_OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_HTML_DIR, { recursive: true });

  const appVersion = calculateVersionSummary(getAllReleaseChanges()).version;
  const appBuildTime = new Date().toISOString();

  await build({
    configFile: false,
    root: ROOT_DIR,
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
      __APP_VERSION__: JSON.stringify(appVersion),
      __APP_BUILD_TIME__: JSON.stringify(appBuildTime),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'standalone-pwa-stub',
        resolveId(id) {
          if (id === 'virtual:pwa-register') {
            return '\0virtual:pwa-register';
          }
          return null;
        },
        load(id) {
          if (id === '\0virtual:pwa-register') {
            return 'export function registerSW() { return async () => {}; }';
          }
          return null;
        },
      },
    ],
    resolve: {
      alias: {
        '@': ROOT_DIR,
      },
    },
    build: {
      outDir: TEMP_OUT_DIR,
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      rollupOptions: {
        input: path.join(ROOT_DIR, 'src/main.tsx'),
        output: {
          format: 'iife',
          name: 'AnTamStandaloneApp',
          inlineDynamicImports: true,
          entryFileNames: 'app.js',
          assetFileNames: 'assets/[name][extname]',
        },
      },
    },
  });

  const jsPath = path.join(TEMP_OUT_DIR, 'app.js');
  if (!fs.existsSync(jsPath)) {
    throw new Error('Standalone JS bundle was not generated.');
  }
  const jsBundle = fs.readFileSync(jsPath, 'utf-8');

  const assetsTempDir = path.join(TEMP_OUT_DIR, 'assets');
  let cssBundle = '';
  if (fs.existsSync(assetsTempDir)) {
    for (const file of fs.readdirSync(assetsTempDir)) {
      if (file.endsWith('.css')) {
        cssBundle += fs.readFileSync(path.join(assetsTempDir, file), 'utf-8') + '\n';
      }
    }
  }

  const iconSvgPath = path.join(ROOT_DIR, 'public/icon.svg');
  const iconDataUri = fs.existsSync(iconSvgPath)
    ? toDataUri(iconSvgPath, 'image/svg+xml')
    : '';
  const appleIconPath = path.join(ROOT_DIR, 'public/apple-touch-icon.png');
  const appleIconDataUri = fs.existsSync(appleIconPath)
    ? toDataUri(appleIconPath, 'image/png')
    : '';

  const embeddedAssets = collectEmbeddedAssets();

  const html = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>AN TÂM — Một khoảng lặng dành cho tâm trí</title>
    <meta name="description" content="Một khoảng lặng dành cho tâm trí. Không gian số tĩnh lặng, ưu tiên quyền riêng tư giúp bạn lắng nghe cảm xúc và thực hành chánh niệm." />
    <meta name="theme-color" content="#FDFBF7" />
    ${appleIconDataUri ? `<link rel="apple-touch-icon" href="${appleIconDataUri}" />` : ''}
    ${iconDataUri ? `<link rel="icon" type="image/svg+xml" href="${iconDataUri}" />` : ''}
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,400;0,500;0,600;1,400&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=JetBrains+Mono:wght@400;500&display=swap"
      rel="stylesheet"
    />
    <style>${escapeInlineStyle(cssBundle)}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>
      window.__AN_TAM_STANDALONE__ = true;
      window.__AN_TAM_ASSETS__ = ${escapeInlineScript(JSON.stringify(embeddedAssets))};
    </script>
    <script>${escapeInlineScript(jsBundle)}</script>
  </body>
</html>
`;

  fs.writeFileSync(OUTPUT_HTML_PATH, html, 'utf-8');
  fs.rmSync(TEMP_OUT_DIR, { recursive: true, force: true });

  const sizeMb = (Buffer.byteLength(html, 'utf-8') / (1024 * 1024)).toFixed(2);
  console.info(`Exported standalone HTML to ${OUTPUT_HTML_PATH} (${sizeMb} MB)`);
}

exportStandaloneHtml().catch((err) => {
  console.error('Failed to export standalone HTML:', err);
  fs.rmSync(TEMP_OUT_DIR, { recursive: true, force: true });
  process.exit(1);
});
