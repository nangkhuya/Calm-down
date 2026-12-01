import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pruneUnusedReferenceAssets } from './referenceMediaCleanup.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const quiet = args.has('--quiet');

const result = pruneUnusedReferenceAssets(ROOT_DIR, {
  dryRun,
  minAgeMs: 0,
});

if (!quiet) {
  const freedMb = (result.freedBytes / (1024 * 1024)).toFixed(2);
  if (dryRun) {
    console.info(
      `[cleanup:refs] Dry run: ${result.kept.length} tệp đang dùng được giữ lại, ${result.removed.length} tệp tham chiếu dư thừa (${freedMb} MB) sẽ bị xóa.`
    );
    for (const item of result.removed) {
      console.info(`  - ${item.relPath} (${(item.sizeBytes / 1024).toFixed(1)} KB)`);
    }
  } else {
    console.info(
      `[cleanup:refs] Đã giữ lại ${result.kept.length} tệp đang dùng; đã xóa ${result.removed.length} tệp tham chiếu dư thừa (${freedMb} MB).`
    );
  }
}
