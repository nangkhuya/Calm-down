import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildJournalWordHtml,
  buildPdfFromJpegPages,
} from './journalExportService.ts';
import type { MindfulnessJournalEntry } from '../storage/mindfulnessJournalStorage.ts';

test('buildJournalWordHtml produces Word-compatible HTML with escaped notes and links', () => {
  const entries: MindfulnessJournalEntry[] = [
    {
      id: '1',
      createdAt: '2026-11-30T09:15:00.000Z',
      emotionId: 'binh_yen',
      emotionLabel: 'Bình yên',
      emotionTone: 'positive',
      note: 'Hơi thở nhẹ & <lắng dịu>',
      links: [{ url: 'https://suttacentral.net/mn10', label: 'Kinh Tứ Niệm Xứ' }],
      exerciseTitle: 'Khoảng thở',
      durationLabel: '1 phút',
    },
  ];

  const html = buildJournalWordHtml(entries, {
    filter: 'week',
    exportedAt: new Date('2026-11-30T10:00:00.000Z'),
  });

  assert.match(html, /urn:schemas-microsoft-com:office:word/);
  assert.match(html, /Nhật ký chánh niệm/);
  assert.match(html, /Bình yên/);
  assert.match(html, /Khoảng thở \(1 phút\)/);
  assert.match(html, /Hơi thở nhẹ &amp; &lt;lắng dịu&gt;/);
  assert.match(html, /href="https:\/\/suttacentral\.net\/mn10"/);
  assert.match(html, /Kinh Tứ Niệm Xứ/);
});

test('buildPdfFromJpegPages builds a valid PDF 1.4 binary structure', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdfBytes = buildPdfFromJpegPages([
    { jpegBytes: fakeJpeg, pixelWidth: 1240, pixelHeight: 1754 },
    { jpegBytes: fakeJpeg, pixelWidth: 1240, pixelHeight: 1754 },
  ]);

  const text = new TextDecoder('latin1').decode(pdfBytes);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.match(text, /\/Type \/Catalog/);
  assert.match(text, /\/Count 2/);
  assert.match(text, /\/Filter \/DCTDecode/);
  assert.match(text, /xref\n0 9\n/);
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});
