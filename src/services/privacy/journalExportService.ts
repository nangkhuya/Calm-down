import {
  formatJournalLinkDisplay,
  formatJournalTime,
  groupJournalEntriesByDay,
  type JournalDayGroup,
  type JournalTimeFilter,
  type MindfulnessJournalEntry,
} from '../storage/mindfulnessJournalStorage.ts';

export interface JournalExportMeta {
  filter: JournalTimeFilter;
  exportedAt?: Date;
}

const FILTER_RANGE_LABELS: Record<JournalTimeFilter, string> = {
  day: 'Hôm nay',
  week: '7 ngày qua',
  month: '30 ngày qua',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateStamp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDateTime(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${d}/${m}/${y} · ${hh}:${mm}`;
}

function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function renderEntryMetaLine(entry: MindfulnessJournalEntry): string {
  const parts = [formatJournalTime(entry.createdAt), entry.emotionLabel];
  if (entry.exerciseTitle) {
    parts.push(
      entry.durationLabel
        ? `${entry.exerciseTitle} (${entry.durationLabel})`
        : entry.exerciseTitle
    );
  }
  return parts.filter(Boolean).join(' · ');
}

function buildGroupsMarkup(groups: readonly JournalDayGroup[]): string {
  return groups
    .map((group) => {
      const itemsHtml = group.entries
        .map((entry) => {
          const metaLine = renderEntryMetaLine(entry);
          const noteHtml = entry.note
            ? `<p class="entry-note">${escapeHtml(entry.note).replace(/\n/g, '<br/>')}</p>`
            : '';
          const linksHtml =
            entry.links && entry.links.length > 0
              ? `<ul class="entry-links">${entry.links
                  .map(
                    (link) =>
                      `<li><a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                        formatJournalLinkDisplay(link)
                      )}</a> <span class="link-url">(${escapeHtml(link.url)})</span></li>`
                  )
                  .join('')}</ul>`
              : '';
          return `
            <div class="entry">
              <div class="entry-meta">${escapeHtml(metaLine)}</div>
              ${noteHtml}
              ${linksHtml}
            </div>
          `;
        })
        .join('');

      return `
        <section class="day-group">
          <h2 class="day-title">${escapeHtml(group.label)} <span>(${group.entries.length} ghi chép)</span></h2>
          ${itemsHtml}
        </section>
      `;
    })
    .join('');
}

export function buildJournalWordHtml(
  entries: readonly MindfulnessJournalEntry[],
  meta: JournalExportMeta
): string {
  const exportedAt = meta.exportedAt ?? new Date();
  const groups = groupJournalEntriesByDay(entries, exportedAt);
  const rangeLabel = FILTER_RANGE_LABELS[meta.filter];

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40"
      lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Nhật ký chánh niệm — AN TÂM</title>
  <style>
    body {
      font-family: "Be Vietnam Pro", "Segoe UI", Arial, sans-serif;
      color: #2B2A26;
      line-height: 1.6;
      margin: 28px 34px;
      font-size: 11pt;
    }
    .doc-header {
      border-bottom: 1px solid #D8D1C2;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .doc-kicker {
      font-size: 9.5pt;
      color: #6B675E;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin: 0 0 4px 0;
    }
    h1 {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 20pt;
      font-weight: 600;
      margin: 0 0 6px 0;
      color: #2B2A26;
    }
    .doc-sub {
      font-size: 9.5pt;
      color: #6B675E;
      margin: 0;
    }
    .day-group {
      margin-bottom: 20px;
    }
    .day-title {
      font-size: 12pt;
      font-weight: 600;
      color: #3A5A46;
      border-bottom: 1px dashed #DFD8C8;
      padding-bottom: 4px;
      margin: 0 0 10px 0;
    }
    .day-title span {
      font-weight: 400;
      font-size: 10pt;
      color: #6B675E;
    }
    .entry {
      margin-bottom: 12px;
      padding: 8px 12px;
      background-color: #FAF7F0;
      border-left: 3px solid #7C9482;
    }
    .entry-meta {
      font-size: 10pt;
      font-weight: 600;
      color: #423F38;
      margin-bottom: 4px;
    }
    .entry-note {
      margin: 4px 0 0 0;
      font-size: 10.5pt;
      color: #2B2A26;
    }
    .entry-links {
      margin: 6px 0 0 16px;
      padding: 0;
      font-size: 9.5pt;
      color: #3A5A46;
    }
    .entry-links li {
      margin-bottom: 2px;
    }
    .entry-links a {
      color: #2F6E49;
      text-decoration: underline;
    }
    .link-url {
      color: #6B675E;
      font-size: 8.5pt;
    }
  </style>
</head>
<body>
  <header class="doc-header">
    <p class="doc-kicker">AN TÂM · Nhật ký thực tập cá nhân</p>
    <h1>Nhật ký chánh niệm</h1>
    <p class="doc-sub">Phạm vi: ${escapeHtml(rangeLabel)} · Tổng cộng ${entries.length} ghi chép · Xuất lúc ${escapeHtml(
    formatDisplayDateTime(exportedAt)
  )}</p>
  </header>
  ${
    groups.length > 0
      ? buildGroupsMarkup(groups)
      : '<p>Chưa có ghi chép nào trong khoảng thời gian này.</p>'
  }
</body>
</html>`;
}

export function exportJournalAsDoc(
  entries: readonly MindfulnessJournalEntry[],
  meta: JournalExportMeta
): string {
  const exportedAt = meta.exportedAt ?? new Date();
  const html = buildJournalWordHtml(entries, { ...meta, exportedAt });
  const filename = `nhat-ky-chanh-niem-${formatDateStamp(exportedAt)}.doc`;
  const blob = new Blob(['\uFEFF', html], {
    type: 'application/msword;charset=utf-8',
  });
  triggerBlobDownload(filename, blob);
  return filename;
}

const PRINT_ROOT_ID = 'antam-journal-print-root';

export function printJournalDocument(
  entries: readonly MindfulnessJournalEntry[],
  meta: JournalExportMeta
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const exportedAt = meta.exportedAt ?? new Date();
  const groups = groupJournalEntriesByDay(entries, exportedAt);
  const rangeLabel = FILTER_RANGE_LABELS[meta.filter];

  const existing = document.getElementById(PRINT_ROOT_ID);
  if (existing) {
    existing.remove();
  }

  const container = document.createElement('div');
  container.id = PRINT_ROOT_ID;
  container.innerHTML = `
    <div class="antam-print-sheet">
      <header class="antam-print-header">
        <p class="antam-print-kicker">AN TÂM · Lưu giữ riêng tư trên thiết bị</p>
        <h1 class="antam-print-title">Nhật ký chánh niệm</h1>
        <p class="antam-print-sub">
          Phạm vi: ${escapeHtml(rangeLabel)} · ${entries.length} ghi chép · In lúc ${escapeHtml(
            formatDisplayDateTime(exportedAt)
          )}
        </p>
      </header>
      <div class="antam-print-body">
        ${
          groups.length > 0
            ? buildGroupsMarkup(groups)
            : '<p class="antam-print-empty">Chưa có ghi chép nào.</p>'
        }
      </div>
    </div>
  `;

  document.body.appendChild(container);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener('afterprint', cleanup);
    const node = document.getElementById(PRINT_ROOT_ID);
    if (node) node.remove();
  };

  window.addEventListener('afterprint', cleanup);
  window.setTimeout(cleanup, 60_000);

  window.requestAnimationFrame(() => {
    window.print();
  });
}

export interface PdfImagePageInput {
  jpegBytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
}

function concatUint8Arrays(chunks: readonly Uint8Array[]): Uint8Array {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

/**
 * Đóng gói danh sách trang ảnh JPEG thành tệp PDF 1.4 chuẩn (không cần thư viện ngoài).
 */
export function buildPdfFromJpegPages(pages: readonly PdfImagePageInput[]): Uint8Array {
  if (pages.length === 0) {
    throw new Error('Cannot build PDF with zero pages.');
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0 is free
  let currentOffset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    currentOffset += bytes.length;
  };
  const pushStr = (str: string) => {
    pushBytes(encoder.encode(str));
  };

  // Header
  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object numbering:
  // 1 = Catalog
  // 2 = Pages
  // For each page i (0..N-1):
  //   pageObjId = 3 + i * 3
  //   contentObjId = 3 + i * 3 + 1
  //   imageObjId = 3 + i * 3 + 2
  const pageIds: number[] = [];
  for (let i = 0; i < pages.length; i += 1) {
    pageIds.push(3 + i * 3);
  }

  const startObject = (objNum: number) => {
    offsets[objNum] = currentOffset;
    pushStr(`${objNum} 0 obj\n`);
  };
  const endObject = () => {
    pushStr('\nendobj\n');
  };

  startObject(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObject();

  startObject(2);
  pushStr(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  endObject();

  const a4WidthPt = 595.28;
  const a4HeightPt = 841.89;

  pages.forEach((page, i) => {
    const pageObjId = 3 + i * 3;
    const contentObjId = pageObjId + 1;
    const imageObjId = pageObjId + 2;

    const contentStream = `q\n${a4WidthPt.toFixed(2)} 0 0 ${a4HeightPt.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);

    startObject(pageObjId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${a4WidthPt.toFixed(2)} ${a4HeightPt.toFixed(
        2
      )}] /Resources << /XObject << /Im0 ${imageObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );
    endObject();

    startObject(contentObjId);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream');
    endObject();

    startObject(imageObjId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr('\nendstream');
    endObject();
  });

  const totalObjects = 2 + pages.length * 3 + 1;
  const xrefOffset = currentOffset;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr('0000000000 65535 f \n');
  for (let objId = 1; objId < totalObjects; objId += 1) {
    const off = offsets[objId] ?? 0;
    pushStr(`${String(off).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);
  return concatUint8Arrays(chunks);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          currentLine = '';
        }
        // Handle single long token (e.g. URL) cleanly
        if (ctx.measureText(word).width <= maxWidth) {
          currentLine = word;
        } else {
          let slice = '';
          for (const ch of word) {
            if (ctx.measureText(slice + ch).width > maxWidth && slice) {
              lines.push(slice);
              slice = ch;
            } else {
              slice += ch;
            }
          }
          currentLine = slice;
        }
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines;
}

export async function exportJournalAsPdf(
  entries: readonly MindfulnessJournalEntry[],
  meta: JournalExportMeta
): Promise<string> {
  const exportedAt = meta.exportedAt ?? new Date();
  const groups = groupJournalEntriesByDay(entries, exportedAt);
  const rangeLabel = FILTER_RANGE_LABELS[meta.filter];
  const filename = `nhat-ky-chanh-niem-${formatDateStamp(exportedAt)}.pdf`;

  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN_X = 96;
  const MARGIN_TOP = 96;
  const MARGIN_BOTTOM = 88;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;

  const canvases: HTMLCanvasElement[] = [];

  const createPageCanvas = (pageNumber: number): {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    startY: number;
  } => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('CANVAS_UNAVAILABLE');
    }

    // Warm ivory paper background
    ctx.fillStyle = '#FCF9F2';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Subtle page border
    ctx.strokeStyle = '#E6DEC9';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, PAGE_W - 72, PAGE_H - 72);

    // Footer page number
    ctx.fillStyle = '#8C867A';
    ctx.font = '500 20px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('AN TÂM · Nhật ký chánh niệm', MARGIN_X, PAGE_H - 46);
    const pageLabel = `Trang ${pageNumber}`;
    const labelWidth = ctx.measureText(pageLabel).width;
    ctx.fillText(pageLabel, PAGE_W - MARGIN_X - labelWidth, PAGE_H - 46);

    canvases.push(canvas);
    return { canvas, ctx, startY: MARGIN_TOP };
  };

  let pageNumber = 1;
  let { ctx, startY: y } = createPageCanvas(pageNumber);

  // Header on page 1
  ctx.fillStyle = '#736E63';
  ctx.font = '500 20px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('AN TÂM · LƯU GIỮ RIÊNG TƯ', MARGIN_X, y);
  y += 44;

  ctx.fillStyle = '#2B2A26';
  ctx.font = '600 46px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Nhật ký chánh niệm', MARGIN_X, y);
  y += 38;

  ctx.fillStyle = '#6B675E';
  ctx.font = '400 22px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(
    `Phạm vi: ${rangeLabel} · ${entries.length} ghi chép · Xuất lúc ${formatDisplayDateTime(exportedAt)}`,
    MARGIN_X,
    y
  );
  y += 24;

  ctx.strokeStyle = '#DED6C4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();
  y += 44;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight <= PAGE_H - MARGIN_BOTTOM) return;
    pageNumber += 1;
    const next = createPageCanvas(pageNumber);
    ctx = next.ctx;
    y = next.startY;
  };

  if (groups.length === 0) {
    ctx.fillStyle = '#6B675E';
    ctx.font = '400 24px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Chưa có ghi chép nào trong khoảng thời gian này.', MARGIN_X, y);
  } else {
    for (const group of groups) {
      ensureSpace(64);
      ctx.fillStyle = '#2F6E49';
      ctx.font = '600 26px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`${group.label} · ${group.entries.length} ghi chép`, MARGIN_X, y);
      y += 14;

      ctx.strokeStyle = '#E5DEC9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y);
      ctx.lineTo(PAGE_W - MARGIN_X, y);
      ctx.stroke();
      y += 30;

      for (const entry of group.entries) {
        ctx.font = '400 23px "Be Vietnam Pro", system-ui, sans-serif';
        const noteLines = entry.note ? wrapCanvasText(ctx, entry.note, CONTENT_W - 28) : [];
        const linkLines: string[] = [];
        if (entry.links && entry.links.length > 0) {
          ctx.font = '400 20px "Be Vietnam Pro", system-ui, sans-serif';
          for (const link of entry.links) {
            const label = formatJournalLinkDisplay(link);
            const display = label !== link.url ? `• ${label}: ${link.url}` : `• ${link.url}`;
            linkLines.push(...wrapCanvasText(ctx, display, CONTENT_W - 28));
          }
        }

        const blockHeight =
          36 +
          noteLines.length * 32 +
          (linkLines.length > 0 ? 10 + linkLines.length * 28 : 0) +
          24;

        ensureSpace(Math.min(blockHeight, 320));

        // Left accent bar
        const accentColor =
          entry.emotionTone === 'positive'
            ? '#2F6E49'
            : entry.emotionTone === 'challenging'
            ? '#C85A3F'
            : '#8C867A';

        ctx.fillStyle = accentColor;
        ctx.fillRect(MARGIN_X, y - 20, 5, 26);

        ctx.fillStyle = '#4A473F';
        ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillText(renderEntryMetaLine(entry), MARGIN_X + 18, y);
        y += 34;

        if (noteLines.length > 0) {
          ctx.fillStyle = '#2B2A26';
          ctx.font = '400 23px "Be Vietnam Pro", system-ui, sans-serif';
          for (const line of noteLines) {
            ensureSpace(34);
            if (line) {
              ctx.fillText(line, MARGIN_X + 18, y);
            }
            y += 32;
          }
        }

        if (linkLines.length > 0) {
          y += 4;
          ctx.fillStyle = '#2F6E49';
          ctx.font = '400 20px "Be Vietnam Pro", system-ui, sans-serif';
          for (const line of linkLines) {
            ensureSpace(30);
            ctx.fillText(line, MARGIN_X + 18, y);
            y += 28;
          }
        }

        y += 18;
      }

      y += 14;
    }
  }

  const pdfPages: PdfImagePageInput[] = canvases.map((canvas) => {
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.92);
    return {
      jpegBytes: dataUrlToUint8Array(jpegUrl),
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
    };
  });

  const pdfBytes = buildPdfFromJpegPages(pdfPages);
  const pdfBuffer = pdfBytes.buffer.slice(
    pdfBytes.byteOffset,
    pdfBytes.byteOffset + pdfBytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([pdfBuffer], { type: 'application/pdf' });
  triggerBlobDownload(filename, blob);
  return filename;
}
