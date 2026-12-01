import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pruneUnusedReferenceAssets } from './referenceMediaCleanup.ts';

function setupTempProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'antam-ref-cleanup-'));
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'public/assets/aistudio'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'public/assets/monks'), { recursive: true });
  return dir;
}

test('pruneUnusedReferenceAssets deletes unreferenced reference media and preserves active & edited monk assets', () => {
  const root = setupTempProject();
  try {
    // Active asset referenced inside src/
    fs.writeFileSync(
      path.join(root, 'src/App.tsx'),
      `export const hero = '/assets/aistudio/image_active01.png';\n` +
        `export const monk = '/assets/monks/monk-morning.png';\n`,
      'utf-8'
    );

    fs.writeFileSync(path.join(root, 'public/assets/aistudio/image_active01.png'), 'keep-me');
    fs.writeFileSync(path.join(root, 'public/assets/aistudio/image_ref_monk_trash.png'), 'ref-trash-1');
    fs.writeFileSync(path.join(root, 'public/assets/aistudio/demo_video_trash.mp4'), 'video-trash');
    fs.writeFileSync(path.join(root, 'public/assets/monks/monk-morning.png'), 'edited-monk-keep');
    fs.writeFileSync(path.join(root, 'public/assets/monks/monk-custom.png'), 'edited-monk-protected');

    const res = pruneUnusedReferenceAssets(root, { minAgeMs: 0 });

    assert.equal(res.kept.length, 1);
    assert.equal(res.kept[0]?.fileName, 'image_active01.png');
    assert.equal(res.removed.length, 2);
    assert.deepEqual(
      res.removed.map((r) => r.fileName),
      ['demo_video_trash.mp4', 'image_ref_monk_trash.png']
    );

    // Verify filesystem state
    assert.equal(fs.existsSync(path.join(root, 'public/assets/aistudio/image_active01.png')), true);
    assert.equal(fs.existsSync(path.join(root, 'public/assets/aistudio/image_ref_monk_trash.png')), false);
    assert.equal(fs.existsSync(path.join(root, 'public/assets/aistudio/demo_video_trash.mp4')), false);
    // Edited monk directory must never be touched
    assert.equal(fs.existsSync(path.join(root, 'public/assets/monks/monk-morning.png')), true);
    assert.equal(fs.existsSync(path.join(root, 'public/assets/monks/monk-custom.png')), true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('pruneUnusedReferenceAssets respects minAgeMs grace period in dev mode and deletes immediately when minAgeMs=0', () => {
  const root = setupTempProject();
  try {
    const freshFile = path.join(root, 'public/assets/aistudio/image_fresh_ref.png');
    const staleFile = path.join(root, 'public/assets/aistudio/image_stale_ref.png');
    fs.writeFileSync(freshFile, 'fresh');
    fs.writeFileSync(staleFile, 'stale');

    const now = Date.now();
    const tenMinutesAgo = new Date(now - 10 * 60 * 1000);
    fs.utimesSync(staleFile, tenMinutesAgo, tenMinutesAgo);

    const devSweep = pruneUnusedReferenceAssets(root, {
      minAgeMs: 5 * 60 * 1000,
      nowMs: now,
    });

    assert.equal(devSweep.removed.map((r) => r.fileName).join(','), 'image_stale_ref.png');
    assert.equal(devSweep.skippedRecent.map((r) => r.fileName).join(','), 'image_fresh_ref.png');
    assert.equal(fs.existsSync(freshFile), true);
    assert.equal(fs.existsSync(staleFile), false);

    const buildSweep = pruneUnusedReferenceAssets(root, { minAgeMs: 0, nowMs: now });
    assert.equal(buildSweep.removed.map((r) => r.fileName).join(','), 'image_fresh_ref.png');
    assert.equal(fs.existsSync(freshFile), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
