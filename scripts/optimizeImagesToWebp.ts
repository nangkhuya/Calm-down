import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimizeStaticImagesToWebp } from './imageWebpOptimizer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const stats = optimizeStaticImagesToWebp(ROOT_DIR, {
  removeSource: true,
  rewriteRefs: true,
  logger: (msg) => console.info(msg),
});

if (stats.converted.length === 0) {
  console.info('[antam-webp] Tất cả ảnh tĩnh ứng dụng đều đã ở định dạng WebP tối ưu.');
} else {
  for (const item of stats.converted) {
    const pct = (((item.oldBytes - item.newBytes) / item.oldBytes) * 100).toFixed(1);
    console.info(
      `  ${item.fromRel} -> ${item.toRel} (${item.oldBytes}B -> ${item.newBytes}B, -${pct}%)`
    );
  }
}
