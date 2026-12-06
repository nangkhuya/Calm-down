import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';
import {
  readReleaseHashState,
  syncReleaseSnapshots,
} from './scripts/releaseSnapshotSync.ts';
import { pruneUnusedReferenceAssets } from './scripts/referenceMediaCleanup.ts';
import { optimizeStaticImagesToWebp } from './scripts/imageWebpOptimizer.ts';
import {
  calculateVersionSummary,
  compareSemverVersions,
  RELEASE_CHANGES,
} from './src/services/app/appReleaseNotes.ts';

function readPackageVersion(): string {
  try {
    const pkgPath = path.resolve(__dirname, 'package.json');
    const raw = fs.readFileSync(pkgPath, 'utf-8');
    const parsed = JSON.parse(raw) as {version?: string};
    if (typeof parsed.version === 'string' && parsed.version.trim()) {
      return parsed.version.trim();
    }
  } catch {
    // Fallback below
  }
  return '1.2.4';
}

function getBuildVersionSummary(syncVersion?: string) {
  const pkgVersion = readPackageVersion();
  const hashState = readReleaseHashState(__dirname);
  const combinedEntries = [
    ...RELEASE_CHANGES,
    ...hashState.autoChanges,
  ];
  const computed = calculateVersionSummary(combinedEntries);
  let version = computed.version || pkgVersion;
  if (syncVersion && compareSemverVersions(syncVersion, version) > 0) {
    version = syncVersion;
  }
  return {
    ...computed,
    version,
    lastUpdatedAt: hashState.lastUpdatedAt,
  };
}

function appVersionManifestPlugin(initialBuildTime: string): Plugin {
  let lastSyncAt = 0;

  return {
    name: 'antam-app-version-manifest',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        const nowMs = Date.now();
        let syncVersion: string | undefined;
        let syncedBuildTime: string | undefined;
        if (nowMs - lastSyncAt > 3000) {
          lastSyncAt = nowMs;
          try {
            const syncRes = syncReleaseSnapshots(__dirname);
            syncVersion = syncRes.latestVersion;
            syncedBuildTime = syncRes.lastUpdatedAt;
            if (syncRes.changed) {
              const snapFile = path.resolve(__dirname, 'src/services/app/releaseSnapshots.ts');
              const notesFile = path.resolve(__dirname, 'src/services/app/appReleaseNotes.ts');
              const modSnap = server.moduleGraph.getModuleById(snapFile);
              if (modSnap) server.moduleGraph.invalidateModule(modSnap);
              const modNotes = server.moduleGraph.getModuleById(notesFile);
              if (modNotes) server.moduleGraph.invalidateModule(modNotes);
            }
          } catch {
            // Keep existing version summary on transient read error
          }
        }
        const summary = getBuildVersionSummary(syncVersion);
        const payload = JSON.stringify(
          {
            version: summary.version,
            buildTime: syncedBuildTime || summary.lastUpdatedAt || initialBuildTime,
            totalChanges: summary.totalChanges,
            pendingChanges: summary.pendingChanges,
            changesPerBump: summary.changesPerBump,
            nextVersion: summary.nextVersion,
          },
          null,
          2
        );
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.end(payload);
      });
    },
    generateBundle() {
      const summary = getBuildVersionSummary();
      const payload = JSON.stringify(
        {
          version: summary.version,
          buildTime: summary.lastUpdatedAt || initialBuildTime,
          totalChanges: summary.totalChanges,
          pendingChanges: summary.pendingChanges,
          changesPerBump: summary.changesPerBump,
          nextVersion: summary.nextVersion,
        },
        null,
        2
      );
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: payload,
      });
    },
  };
}

const DEV_REFERENCE_MEDIA_GRACE_MS = 5 * 60 * 1000;
const DEV_REFERENCE_SWEEP_INTERVAL_MS = 3 * 60 * 1000;

function referenceMediaCleanupPlugin(rootDir: string): Plugin {
  let isBuild = false;

  return {
    name: 'antam-reference-media-cleanup',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    buildStart() {
      if (!isBuild) return;
      pruneUnusedReferenceAssets(rootDir, {
        minAgeMs: 0,
        logger: (msg) => console.info(msg),
      });
    },
    configureServer(server) {
      const runSweep = () => {
        try {
          pruneUnusedReferenceAssets(rootDir, {
            minAgeMs: DEV_REFERENCE_MEDIA_GRACE_MS,
            logger: (msg) => console.info(msg),
          });
        } catch {
          // Non-fatal during background dev sweep
        }
      };

      runSweep();
      const timer = setInterval(runSweep, DEV_REFERENCE_SWEEP_INTERVAL_MS);
      timer.unref();
      server.httpServer?.once('close', () => clearInterval(timer));
    },
  };
}

function autoWebpAssetPlugin(rootDir: string): Plugin {
  const runOptimize = () => {
    try {
      optimizeStaticImagesToWebp(rootDir, {
        removeSource: true,
        rewriteRefs: true,
        logger: (msg) => console.info(msg),
      });
    } catch (err) {
      console.warn(
        '[antam-webp] Không thể tự động chuyển WebP:',
        err instanceof Error ? err.message : err
      );
    }
  };

  return {
    name: 'antam-auto-webp-assets',
    buildStart() {
      runOptimize();
    },
    configureServer() {
      runOptimize();
    },
  };
}

export default defineConfig(() => {
  const syncRes = syncReleaseSnapshots(__dirname);
  const summary = getBuildVersionSummary(syncRes.latestVersion);
  const appVersion = summary.version;
  const appBuildTime = syncRes.lastUpdatedAt || new Date().toISOString();

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __APP_BUILD_TIME__: JSON.stringify(appBuildTime),
    },
    plugins: [
      referenceMediaCleanupPlugin(__dirname),
      autoWebpAssetPlugin(__dirname),
      react(),
      tailwindcss(),
      appVersionManifestPlugin(appBuildTime),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'assets/icons/koi.webp',
          'assets/icons/meditation.webp',
          'assets/icons/tea.webp',
          'assets/icons/garden.webp',
          'assets/icons/meal.webp',
          'assets/icons/home.webp',
          'assets/icons/companion.webp',
          'assets/icons/menu.webp',
          'sw-widgets.js',
          'widgets/mindful-today-template.json',
          'widgets/mindful-today-data.json',
          'widgets/widget-1-preview.svg',
          'audio/rain.mp3',
          'audio/bamboo-night.mp3',
          'audio/forest-stream.mp3',
          'audio/tea-room.mp3',
          'audio/tea-room-ambience.mp3',
          'audio/tea-kettle.mp3',
          'audio/tea-fire.mp3',
          'audio/tea-scoop.mp3',
          'audio/tea-pour.mp3',
          'audio/tea-cup.mp3',
          'audio/rain-passing.mp3',
          'audio/rain-yurt.mp3',
          'audio/rain-windchimes.mp3',
          'audio/koi-pond.mp3',
          'audio/bamboo-walking.mp3',
        ],
        manifest: {
          id: '/',
          name: 'AN TÂM — Một khoảng lặng dành cho tâm trí',
          short_name: 'AN TÂM',
          description: 'Không gian số tĩnh lặng, ưu tiên quyền riêng tư giúp bạn lắng nghe cảm xúc và thực hành chánh niệm.',
          theme_color: '#22221E',
          background_color: '#22221E',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          lang: 'vi',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Widget 1 · Ngày giờ & Kinh',
              short_name: 'Widget 1',
              description: 'Xem nhanh ngày dương – âm lịch, lời chào và câu quán niệm MN 10',
              url: '/widget/1',
              icons: [
                {
                  src: '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
            {
              name: 'Nhắc lịch chánh niệm',
              short_name: 'Nhắc lịch',
              description: 'Mở lịch nhắc chánh niệm hằng ngày',
              url: '/reminders',
              icons: [
                {
                  src: '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
          ],
          // W3C / Chromium PWA Widgets specification (Widget 1: Khu ngày giờ & Kinh)
          ...({
            widgets: [
              {
                name: 'AN TÂM · Ngày giờ & Kinh',
                short_name: 'Hôm nay',
                description:
                  'Hiển thị ngày dương – âm lịch, lời chào an lành theo giờ và câu quán niệm Kinh Niệm Xứ (MN 10).',
                tag: 'antam-widget-1-today',
                template: 'antam-widget-today-template',
                ms_ac_template: '/widgets/mindful-today-template.json',
                data: '/widgets/mindful-today-data.json',
                type: 'application/json',
                screenshots: [
                  {
                    src: '/widgets/widget-1-preview.svg',
                    sizes: '800x260',
                    label: 'Widget 1 · Khu ngày giờ, lời chào và câu quán niệm MN 10',
                  },
                ],
                icons: [
                  {
                    src: '/pwa-192x192.png',
                    sizes: '192x192',
                  },
                ],
                auth: false,
                update: 1800,
              },
            ],
          } as Record<string, unknown>),
        },
        workbox: {
          importScripts: ['/sw-widgets.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webp,json,mp3,woff,woff2}'],
          globIgnores: ['assets/aistudio/**/*.mp3', 'version.json', 'widgets/mindful-today-data.json'],
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/version\.json$/,
            /^\/widgets\//,
            /^\/assets\//,
            /^\/audio\//,
            /^\/sw.*\.js$/,
            /^\/workbox-.*\.js$/,
          ],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: ({url}) => url.pathname === '/version.json',
              handler: 'NetworkOnly',
            },
            {
              urlPattern: ({url}) => url.pathname.startsWith('/api/'),
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: [
                '**/.antam-release-hashes.json',
                '**/src/services/app/releaseSnapshots.ts',
              ],
            },
    },
  };
});
